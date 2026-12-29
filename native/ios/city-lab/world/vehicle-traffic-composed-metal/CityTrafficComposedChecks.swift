import Foundation
private enum Failure:Error {case source, wrongFrameAccepted, badCamera}
private struct Tape:Decodable {
    struct Command:Decodable {let command:PassAssistCommand}
    struct State:Decodable {let ticks:Int,time,x,z:Double}
    struct Row:Decodable {
        let id:Int,truck:Bool,paint:Int,braking:Bool,words:[UInt32]?,frustum:Bool?,batchRow:Int?,centerY:Double?,heights:[Double]?
    }
    struct View:Decodable {let name:String,query:CityTrafficVisualQuery,rows:[Row]}
    struct Frame:Decodable {let phase:String,state:State,views:[View]}
    struct Recover:Decodable {let tick:Int}
    struct Trace:Decodable {let name:String,start:CitySessionStart,commands:[Command],frames:[Frame],recover:Recover?}
    let traces:[Trace]
}
private struct Cameras:Decodable {
    struct View:Decodable {
        let trace,phase,name:String,tick:Int,eye,vp:[Double]
    }
    let views:[View]
}
@main enum CityTrafficComposedChecks {
    @MainActor static func main()throws {
        let a=CommandLine.arguments,d=URL(fileURLWithPath:a[1],isDirectory:true)
        func data(_ f:String)throws->Data {try Data(contentsOf:d.appendingPathComponent(f))}
        let phys=try CityTileArchive(data:data("west.json"),scope:.qualifiedWest)
        let reg=try CityTrafficRegistry(data:data("registry.json")),source=try JSONDecoder().decode(Tape.self,from:data("visual.json"))
        let cameras=try JSONDecoder().decode(Cameras.self,from:Data(contentsOf:URL(fileURLWithPath:a[4])))
        let resource=try CityTerrainVisualResource.load(contextRoot:URL(fileURLWithPath:a[2]),cityAssetsRoot:URL(fileURLWithPath:a[3]))
        let archive=try CityTrafficMeshArchive(data:data("mesh/moving-mesh.bin"))
        var totalViews=0,totalRows=0,totalMatrices=0,totalHeights=0,ticks=0,warps=0,rejected=0,broad=0
        func require(_ yes:Bool,_ what:String)throws {if !yes{FileHandle.standardError.write(Data(("X30_TRAFFIC_FAIL "+what+"\n").utf8));throw Failure.source}}
        for trace in source.traces {
            let session=try CityVehicleSession(archive:phys,start:trace.start,referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,
               streetPolicy:.qualifiedLocalProps,trafficPolicy:.qualifiedLocal(reg),greenStartPolicy:.qualifiedLocalStock,
               checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock)
            let lease=session.lease,authority=try CityTrafficFullContextAuthority(session:session,registry:reg,resource:resource)
            var gen=try authority.begin(),index=0,didRecover=false,last:CityTrafficFullContextAuthority.Frame?
            func reject(_ action:()throws->Void)throws {
                do{try action()}catch{rejected+=1;return}
                FileHandle.standardError.write(Data("X30_TRAFFIC_FAIL invalid source authority accepted\n".utf8));throw Failure.wrongFrameAccepted
            }
            func sample(_ phase:String)throws {
                while index<trace.frames.count {
                    let f=trace.frames[index];if f.phase != phase || f.state.ticks != session.snapshot.ticks{break}
                    index+=1
                    for v in f.views{
                        let frozen=session.snapshot,prior=last
                        let live=try authority.capture(v.query,run:gen)
                        try require(authority.matchesCurrent(live,run:gen,query:v.query),"fresh receipt")
                        if let prior{try require(!authority.matchesCurrent(prior,run:gen,query:prior.query),"previous same-owner capture current")}
                        try require(live.stamp.ticks==f.state.ticks&&live.stamp.clock==f.state.time&&abs(live.stamp.x-f.state.x)<1e-10&&abs(live.stamp.z-f.state.z)<1e-10,"actual source clock/anchor")
                        try require(live.rows.map(\.id)==v.rows.map(\.id),"source stable candidate order")
                        for (row,w) in zip(live.rows,v.rows){
                            let label="\(trace.name)/\(f.state.ticks)/\(v.name)/\(w.id)"
                            try require(row.truck==w.truck&&row.paint==w.paint&&row.braking==w.braking&&row.words==w.words,"source matrix/metadata "+label)
                            if let words=w.words{
                                try require(row.disposition == .pose && words.count==16 && row.centerY==w.centerY && row.axles==w.heights,"source full height "+label)
                                totalMatrices+=1;totalHeights+=5
                            }else{
                                try require(row.disposition == (w.frustum==nil ? .hidden : w.frustum==false ? .culled:.capped),"source reject order "+label)
                            }
                        }
                        let sw=v.rows.filter{!$0.truck && $0.words != nil},tw=v.rows.filter{$0.truck && $0.words != nil}
                        func words(_ columns:[SIMD4<Float>])->[UInt32] {columns.flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}}
                        try require(sw.map(\.id)==live.sedanIDs && tw.map(\.id)==live.truckIDs && words(live.sedan)==sw.compactMap(\.words).flatMap{$0} && words(live.truck)==tw.compactMap(\.words).flatMap{$0},"source ordered separate batches")
                        let c=cameras.views[totalViews]
                        try require(c.trace==trace.name&&c.phase==phase&&c.tick==f.state.ticks&&c.name==v.name,"same real Three camera")
                        let vp=c.vp,clip=stride(from:0,to:16,by:4).map{SIMD4<Double>(vp[$0],vp[$0+1],vp[$0+2],vp[$0+3])}
                        var lanes=[[Float]](repeating:[0,0,0,0],count:16)
                        lanes[0]=[Float(c.eye[0]),Float(c.eye[1]),Float(c.eye[2]),0]
                        lanes[1]=[0.15,0.22,0.46,0];lanes[2]=[0.71,0.25,0.49,0];lanes[3]=[0.16,0.90,0.86,0]
                        lanes[13]=[Float(v.query.reach),800,0,0]
                        let u=try CityStockTerrainUniforms(lanes)
                        let p=try CityTrafficComposedPlan(authority:authority,run:gen,query:v.query,frame:live,glClipColumns:clip,material:u,width:512,height:512,archive:archive)
                        try require(p.isCurrent()&&p.uniforms.vectors[4].w==Float(v.query.reach),"current camera/material plan")
                        if totalViews==0 {
                            var bad=clip;bad[3].x+=0.1
                            try reject{_=try CityTrafficComposedPlan(authority:authority,run:gen,query:v.query,frame:live,glClipColumns:bad,material:u,width:512,height:512,archive:archive)}
                            let foreign=try CityTrafficFullContextAuthority(session:session,registry:reg,resource:resource),fgen=try foreign.begin()
                            try require(!foreign.matchesCurrent(live,run:fgen,query:v.query),"foreign current acceptance")
                            try reject{_=try CityTrafficComposedPlan(authority:foreign,run:fgen,query:v.query,frame:live,glClipColumns:clip,material:u,width:512,height:512,archive:archive)}
                            foreign.retire()
                            let wrong=CityTrafficVisualQuery(reach:v.query.reach+1,eco:v.query.eco,quiet:v.query.quiet,planes:v.query.planes)
                            try reject{_=try CityTrafficComposedPlan(authority:authority,run:gen,query:wrong,frame:live,glClipColumns:clip,material:u,width:512,height:512,archive:archive)}
                        }
                        if v.query.reach>=292 && !live.sedanIDs.isEmpty && !live.truckIDs.isEmpty{broad+=1}
                        totalRows+=live.rows.count;totalViews+=1;last=live
                        try require(session.snapshot==frozen,"presentation changed physical owner")
                    }
                }
            }
            try sample("initial")
            for c in trace.commands {
                if trace.recover?.tick==session.snapshot.ticks && !didRecover {
                    try sample("beforeRecover")
                    guard let point=try session.recoveryPoint(lease:lease),let old=last else{throw Failure.source}
                    _=try session.recover(point,lease:lease)
                    try require(!authority.matchesCurrent(old,run:gen,query:old.query),"real same-clock Recover accepted old traffic")
                    authority.invalidate();gen=try authority.begin();warps+=1;didRecover=true
                    try sample("afterRecover")
                }
                let x=session.snapshot.pose.body.x,ids=x < -105 ? [169,170,187,188]:x > -95 ? CityTileGrid.scopeIDs:session.tileIDs
                if ids != session.tileIDs{_=try session.admit(ids,lease:lease)}
                _=try session.step(c.command,lease:lease);ticks+=1
                if let old=last{
                    try require(!authority.matchesCurrent(old,run:gen,query:old.query),"previous physical tick current");last=nil
                }
                try sample("tick")
            }
            try require(index==trace.frames.count,"source complete trace")
            if let last{
                let invalid=CityTrafficVisualQuery(reach:.nan,eco:false,quiet:false,planes:[])
                try reject{_=try authority.capture(invalid,run:gen)}
                try require(!authority.matchesCurrent(last,run:gen,query:last.query),"failed new capture resurrected old")
            }
            authority.retire();_=try session.retire(lease:lease)
        }
        try require(ticks==2315 && warps==3 && totalViews==177 && totalRows==3757 && totalMatrices==2678&&totalHeights==13390&&broad>0,"all actual source rows")
        print("X30_TRAFFIC_FULL_SOURCE_PASS ticks=\(ticks) Recover=\(warps) views=\(totalViews) candidates=\(totalRows) exactMatrices=\(totalMatrices) exactHeights=\(totalHeights) broadBothModels=\(broad) explicitRefusals=\(rejected)")
    }
}
