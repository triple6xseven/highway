import Foundation
#if canImport(Metal) && HIGHWAY_CITY_TRAFFIC_MATERIAL_LAB
import Metal
#endif
struct TrafficSampleManifest:Decodable {
    struct Sample:Decodable {let model:[Float],vp:[Float],eye:[Float],reach,storm,abyss:Float,kind:Int}
    let samples:[Sample],palette:[[Float]]
}
private struct LiveTape:Decodable {
    struct Command:Decodable {let command:PassAssistCommand}
    struct State:Decodable {let ticks:Int}
    struct Row:Decodable {let truck:Bool,words:[UInt32]?}
    struct View:Decodable {let query:CityTrafficVisualQuery,rows:[Row]}
    struct Frame:Decodable {let phase:String,state:State,views:[View]}
    struct Recover:Decodable {let tick:Int}
    struct Trace:Decodable {let start:CitySessionStart,commands:[Command],frames:[Frame],recover:Recover?}
    let traces:[Trace]
}
@main enum MaterialHostChecks {
    @MainActor private static func checkLive(_ dir:URL)throws {
        func data(_ f:String)throws->Data {try Data(contentsOf:dir.appendingPathComponent(f))}
        let phys=try CityTileArchive(data:data("west.json"),scope:.qualifiedWest),vis=try CityTileArchive(data:data("east.json"))
        let reg=try CityTrafficRegistry(data:data("registry.json")),tape=try JSONDecoder().decode(LiveTape.self,from:data("visual.json"))
        var complete=0,nonempty=0,incomplete=0,matrices=0,ticks=0,warps=0,rejected=0
        for trace in tape.traces {
            let session=try CityVehicleSession(archive:phys,start:trace.start,referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,
                streetPolicy:.qualifiedLocalProps,trafficPolicy:.qualifiedLocal(reg),greenStartPolicy:.qualifiedLocalStock,
                checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock)
            let lease=session.lease,cache=try CityTileCache(archive:vis,capacity:4),vl=cache.begin(),east=CityTileGrid.scopeIDs
            _=try cache.admit(east,lease:vl)
            let authority=try CityTrafficVisualAuthority(session:session,registry:reg,visualCache:cache,visualLease:vl)
            var gen=try authority.begin(),index=0,didRecover=false,lastComplete:CityTrafficVisualFrame?
            func reject(_ action:()throws->Void)throws {
                do{try action();fatalError("unqualified moving material rows accepted")}catch TrafficMaterialError.frame{rejected+=1}
            }
            func sample(_ phase:String)throws {
                while index<trace.frames.count {
                    let f=trace.frames[index];if f.phase != phase || f.state.ticks != session.snapshot.ticks{break}
                    index+=1
                    for v in f.views{
                        let frozen=session.snapshot,live=try authority.capture(v.query,generation:gen)
                        if !live.completeSourceCandidates {
                            try reject{_=try CityTrafficMaterialRows(authority:authority,run:gen,query:v.query,frame:live)}
                            incomplete+=1;continue
                        }
                        let r=try CityTrafficMaterialRows(authority:authority,run:gen,query:v.query,frame:live);complete+=1
                        func words(_ columns:[SIMD4<Float>])->[UInt32] {columns.flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}}
                        let sw=v.rows.filter{!$0.truck}.compactMap(\.words).flatMap{$0},tw=v.rows.filter{$0.truck}.compactMap(\.words).flatMap{$0}
                        precondition(words(r.sedan)==sw && words(r.truck)==tw && session.snapshot==frozen)
                        if !sw.isEmpty || !tw.isEmpty{nonempty+=1}
                        matrices+=(sw.count+tw.count)/16;lastComplete=live
                        let wrong=CityTrafficVisualQuery(reach:v.query.reach+1,eco:v.query.eco,quiet:v.query.quiet,planes:v.query.planes)
                        try reject{_=try CityTrafficMaterialRows(authority:authority,run:gen,query:wrong,frame:live)}
                    }
                }
            }
            try sample("initial")
            for c in trace.commands {
                if trace.recover?.tick==session.snapshot.ticks && !didRecover {
                    try sample("beforeRecover")
                    guard let point=try session.recoveryPoint(lease:lease)else{throw TrafficMaterialError.source}
                    _=try session.recover(point,lease:lease);authority.invalidate();gen=try authority.begin();warps+=1;didRecover=true
                    try sample("afterRecover")
                }
                let x=session.snapshot.pose.body.x,ids=x < -105 ? [169,170,187,188]:x > -95 ? east:session.tileIDs
                if ids != session.tileIDs{_=try session.admit(ids,lease:lease)}
                _=try session.step(c.command,lease:lease);ticks+=1
                if let old=lastComplete {
                    try reject{_=try CityTrafficMaterialRows(authority:authority,run:gen,query:old.query,frame:old)}
                    lastComplete=nil
                }
                try sample("tick")
            }
            precondition(index==trace.frames.count)
            authority.retire();_=cache.retire(vl);_=try session.retire(lease:lease)
        }
        precondition(ticks==2315 && warps==3 && complete+incomplete==177 && nonempty>0 && matrices>0 && rejected>incomplete)
        print("X29 live source: ticks",ticks,"Recover",warps,"complete",complete,"nonempty",nonempty,"exact instance matrices",matrices,"incomplete refused",incomplete,"all refusals",rejected)
    }
    @MainActor static func main()throws {
        let args=CommandLine.arguments,base=URL(fileURLWithPath:args[1],isDirectory:true)
        try checkLive(base.deletingLastPathComponent())
        let archive=try CityTrafficMeshArchive(data:Data(contentsOf:URL(fileURLWithPath:args[2])))
        let source=try JSONDecoder().decode(TrafficSampleManifest.self,from:Data(contentsOf:base.appendingPathComponent("fixture.json")))
        precondition(source.samples.count==144&&source.palette.count==6)
        for kind in CityTrafficMeshKind.allCases {
            let s=CityTrafficMaterialModel(archive.asset(kind)),k=Int(kind.rawValue)
            let v=try Data(contentsOf:base.appendingPathComponent("model\(k).vb")),i=try Data(contentsOf:base.appendingPathComponent("model\(k).ib"))
            precondition(s.vb==v && s.ib==i && s.indexCount*2==i.count)
        }
        #if canImport(Metal) && HIGHWAY_CITY_TRAFFIC_MATERIAL_LAB
        guard args.count==5,let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue() else{throw TrafficMaterialError.allocation}
        let gpu=try CityTrafficMaterialLabGPU(device:device,library:try device.makeLibrary(URL:URL(fileURLWithPath:args[3])),archive:archive)
        let refs=URL(fileURLWithPath:args[4],isDirectory:true)
        var covered=0,exact=0,edge=0,bad=0
        #endif
        for (index,row) in source.samples.enumerated() {
            let words=row.model.map(\.bitPattern),paint=Int(row.model[3]),brake=row.model[7]==1
            let columns=try CityTrafficMaterialRows.columns(words,paint:paint,brake:brake)
            precondition(columns.count==4 && columns[0].w==Float(paint) && columns[1].w==row.model[7])
            let clip=stride(from:0,to:16,by:4).map{SIMD4<Float>(row.vp[$0],row.vp[$0+1],row.vp[$0+2],row.vp[$0+3])}
            let u=try CityTrafficMaterialUniforms(clip:clip,eyeReach:.init(row.eye[0],row.eye[1],row.eye[2],row.reach),zenithStorm:.init(0.15,0.22,0.46,row.storm),hazeAbyss:.init(0.71,0.25,0.49,row.abyss),accent:.init(0.16,0.90,0.86,0),archive:archive)
            for i in 0..<6 {let expected=source.palette[i];precondition(u.vectors[8+i] == SIMD4(expected[0],expected[1],expected[2],0))}
            #if canImport(Metal) && HIGHWAY_CITY_TRAFFIC_MATERIAL_LAB
            // OpenGL NDC depth is [-w,+w]; native Metal camera ABI is [0,w].
            let metalClip=clip.map{SIMD4<Float>($0.x,$0.y,($0.z+$0.w)*0.5,$0.w)}
            let mu=try CityTrafficMaterialUniforms(clip:metalClip,eyeReach:u.vectors[4],zenithStorm:u.vectors[5],hazeAbyss:u.vectors[6],accent:u.vectors[7],archive:archive)
            func texture(_ fmt:MTLPixelFormat)throws->MTLTexture {
                let t=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:fmt,width:96,height:96,mipmapped:false)
                t.storageMode = .private;t.usage = .renderTarget
                guard let tex=device.makeTexture(descriptor:t)else{throw TrafficMaterialError.allocation};return tex
            }
            let color=try texture(.rgba8Unorm),depth=try texture(.depth32Float)
            let rp=MTLRenderPassDescriptor();rp.colorAttachments[0].texture=color
            rp.colorAttachments[0].loadAction = .clear;rp.colorAttachments[0].storeAction = .store
            rp.colorAttachments[0].clearColor=MTLClearColor(red:0,green:0,blue:0,alpha:0)
            rp.depthAttachment.texture=depth;rp.depthAttachment.loadAction = .clear;rp.depthAttachment.clearDepth=1
            rp.depthAttachment.storeAction = .dontCare
            let pitch=512
            guard let cb=queue.makeCommandBuffer(),let e=cb.makeRenderCommandEncoder(descriptor:rp),
                  let dest=device.makeBuffer(length:96*pitch,options:.storageModeShared)else{throw TrafficMaterialError.allocation}
            try gpu.encodeSample(e,kind:row.kind==0 ? .sedan:.truck,columns:columns,uniform:mu)
            e.endEncoding()
            guard let blit=cb.makeBlitCommandEncoder()else{throw TrafficMaterialError.allocation}
            blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:96,height:96,depth:1),
                      to:dest,destinationOffset:0,destinationBytesPerRow:pitch,destinationBytesPerImage:pitch*96)
            blit.endEncoding();cb.commit();cb.waitUntilCompleted()
            guard cb.status == .completed,cb.error==nil else{throw TrafficMaterialError.source}
            let pixels=dest.contents().assumingMemoryBound(to:UInt8.self)
            let ref=try Data(contentsOf:refs.appendingPathComponent("\(index).rgba"))
            precondition(ref.count==96*96*4)
            var found=0
            for y in 0..<96 {for x in 0..<96 {
                let a=4*(y*96+x),b=(95-y)*pitch+4*x
                if ref[a+3] != pixels[b+3]{edge+=1;continue}
                if ref[a+3]==0{continue};found+=1
                let d=(0..<3).map{abs(Int(ref[a+$0])-Int(pixels[b+$0]))}.max()!
                if d==0{exact+=1};if d>1{bad+=1}
            }}
            precondition(found>55,"original silhouette unavailable in Metal draw")
            covered+=found
            #else
            _=index
            #endif
            var broken=words;broken[12]=Float.nan.bitPattern
            for (w,p,b) in [(words,-1,brake),(words,paint,!brake),(Array(words.dropLast()),paint,brake),(broken,paint,brake)] {
                do{_=try CityTrafficMaterialRows.columns(w,paint:p,brake:b);fatalError("invalid instance accepted")}catch TrafficMaterialError.instance{}
            }
        }
        #if canImport(Metal) && HIGHWAY_CITY_TRAFFIC_MATERIAL_LAB
        print("X29 actual Metal", device.name, "covered",covered,"exact",exact,"coverage differences",edge,"delta > 1",bad)
        guard edge==0 && bad<=16 && Double(exact)>=0.995*Double(covered) else{throw TrafficMaterialError.source}
        #endif
        print("X29 Swift X28 archive -> native V/I bytes (20,368) exact; 144 matrices/uniforms, 576 invalid metadata cases rejected")
    }
}
