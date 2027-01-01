"""Generate one *actual* City Expanded offscreen probe, from exact prior route.
Nine independent lanes in one process, one live Stage and scene owner at a time."""
from pathlib import Path
import hashlib,sys
def pinned(p,sha):
    b=p.read_bytes()
    if hashlib.sha256(b).hexdigest()!=sha:raise ValueError(f'pinned source drift: {p}')
    return b.decode()
def edit(s,a,b):
    if s.count(a)!=1:raise ValueError(f'probe hook drift {a[:90]}')
    return s.replace(a,b,1)
def source(repo):
    solo=Path(repo)/'native/ios/solo'
    prefix=pinned(solo/'city-asterion-product-drawable/AppleProductSmoke.swift','e00d1ea53aff927acdc7ae7526bcdbec5416ab45290064322d799be64bb7ad79')
    prefix=prefix.split("        // Actual product (not the qualificationForMetalTest constructor).")[0]
    prefix="import CoreGraphics\nimport ImageIO\n"+prefix
    prefix=edit(prefix,'a.count==7','a.count==9')
    prefix=edit(prefix,'CityHeliosPhysicalResourcesX44.load(root:physicalRoot)','CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:.extended38,heightRoot:physicalRoot.deletingLastPathComponent().appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true))')
    prefix=edit(prefix,'CityTileArchive(data:physical.terrain,scope:.qualifiedAsterionX44)','CityTileArchive(data:physical.terrain,scope:physical.scope)')
    prefix=edit(prefix,'terrainLibrary:library("Terrain")','terrainLibrary:library(CityContactSceneSwitch.candidate ? "TerrainContactCandidate":"Terrain")')
    relic=pinned(solo/'city-expanded-relic-gpu/AppleRelicTail.swift.txt','08213cfe122ddf7f8046854e71bae2d7f949710d8de85bd3a9bdd0e0ceed2261')
    copied=relic[relic.index('        func copied('):relic.index('        func draw(')]
    src=pinned(solo/'city-expanded-admission/AppleContinuousTail.swift.txt','841d085b1f991090b0b54faad9588b1b0073725e804f5eeee02011d51a2cb8dc')
    src=edit(src,'a[8]','a[7]')
    head=src[:src.index('        for t in 0...journey.rows.count {')]
    loop=src[src.index('        for t in 0...journey.rows.count {'):src.index('            if t==0 || changed || windowChanged || t%240==0 || t==journey.rows.count {')]
    # Use original route compare and touches without changing physical inputs.
    return prefix+copied+r'''
        try need(w==986&&h==455,"exact original City Expanded landscape")
        let output=URL(fileURLWithPath:a[8],isDirectory:true)
        let lanes=["A1","O1","E1","O2","E2","A2","E3","A3","O3"]
        let pngTicks:Set<Int>=[0,720,1908,1909,3960,3961,5873,5874,8880,8937,8938,10252,10253,11262]
        func png(_ rgba:[UInt32],out:URL)throws {
            let data=rgba.withUnsafeBytes{Data($0)}
            guard let provider=CGDataProvider(data:data as CFData),let space=CGColorSpace(name:CGColorSpace.sRGB),
                  let image=CGImage(width:w,height:h,bitsPerComponent:8,bitsPerPixel:32,bytesPerRow:w*4,space:space,
                    bitmapInfo:[.byteOrder32Little,CGBitmapInfo(rawValue:CGImageAlphaInfo.noneSkipFirst.rawValue)],provider:provider,decode:nil,shouldInterpolate:false,intent:.defaultIntent),
                  let destination=CGImageDestinationCreateWithURL(out as CFURL,"public.png" as CFString,1,nil)else{throw Fail.message("actual readback PNG")}
            CGImageDestinationAddImage(destination,image,nil)
            try need(CGImageDestinationFinalize(destination),"PNG finalized")
        }
        func wordHash<T>(_ words:[T])->String {words.withUnsafeBytes{CityArchiveDigest.hex(Data($0))}}
        func vecHash(_ words:[SIMD4<Float>])->String {
            wordHash(words.flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]})
        }
        func runLane(_ mode:String)throws {
        CityContactSceneSwitch.candidate = !mode.hasPrefix("A")
        CityContactSceneSwitch.enabled = mode.hasPrefix("E")
        let dest=output.appendingPathComponent(mode,isDirectory:true)
        try FileManager.default.createDirectory(at:dest,withIntermediateDirectories:false)
        let allocationBefore=device.currentAllocatedSize
''' + head+r'''
        var steps=Data(),records=[[String:Any]]()
        var allDrawn=Set<Int>()
        steps.reserveCapacity(11263*320)
        func word(_ x:UInt64){var v=x.littleEndian;withUnsafeBytes(of:&v){steps.append(contentsOf:$0)}}
        var captured=0
''' + loop+r'''
            let snapshot=step.readout.snapshot,p=snapshot.pose,g=snapshot.ground
            let bodyD=[b.x,b.z,b.altitude,b.mx,b.mz,b.v,b.vx,b.azimuth,b.loose,b.kerbLift,b.heaveRate,b.deflection,b.strut,b.strutRate,b.pitchRate,b.rollRate,b.roadKick,b.roadSide]
            let poseD=[p.time,p.s,p.heading,p.yaw,p.slip,p.grade,p.bank,p.airPitch,p.landAt,p.rearWheel,p.frontWheel,p.longitudinal,p.lateral,p.yawRate,p.backTimer,p.tumbleRoll,p.tumblePitch,p.bankRate,p.endRate]
            for v in bodyD+poseD+[g.y,g.gx,g.gz,snapshot.ax,snapshot.ay]{word(v.bitPattern)}
            let kind:Int
            switch g.kind{
                case .terrain:kind=0
                case .solid(let v):kind=1000+v
                case .mouthRail(let v):kind=3000+v
                case .pool(let v):kind=5000+v
            }
            for v in [t,kind,p.gear,p.recovering ? 1:0,p.reverse ? 1:0,b.airborne ? 1:0,b.roadSound ? 1:0,b.roadPulse,snapshot.wallHistory.gameHits,snapshot.streetHistory.total,snapshot.trafficHistory?.destroyed ?? -1,ids.count]+ids {word(UInt64(bitPattern:Int64(v)))}
            if t==0 || changed || windowChanged || t%90==0 || pngTicks.contains(t) || t==journey.rows.count {
                // Capture actual current immutable source. Do not replay a
                // source packet into two encoders or manufacture a run.
                let start=DispatchTime.now().uptimeNanoseconds
                let f=try nonnil(routeStage.prepareAsterionSource(run:routeRun,width:w,height:h),"real original route source")
                let cmd=try nonnil(queue.makeCommandBuffer(),"one real queue")
                let counts=try nonnil(routeStage.withAsterionScene(f){p,auth,run,current in
                    let n=try routeGPU.encode(p,authority:auth,run:run,command:cmd,color:color,depth:depth,current:current)
                    try need(current()&&n.terrain>0&&n.facade>0&&n.player>0,"same actual populated original scene")
                    return n
                },"actual one shot packet")
                let cpuMS=Double(DispatchTime.now().uptimeNanoseconds-start)/1e6
                try need(try routeStage.withAsterionScene(f){_,_,_,_ in true}==nil,"duplicate source refused")
                cmd.commit();cmd.waitUntilCompleted()
                try need(cmd.status == .completed,"real scene completion")
                let gpuMS=(cmd.gpuEndTime-cmd.gpuStartTime)*1000
                try need(gpuMS.isFinite&&gpuMS>0&&cpuMS.isFinite&&cpuMS>0,"actual GPU/CPU timing samples")
                routeRenders+=1;peakAllocated=max(peakAllocated,device.currentAllocatedSize)
                allDrawn.insert(at)
                // Outside measured encode/GPU command; capture ALL sampled
                // frames for exact locality, not only chosen screenshots.
                let (rgba,z)=try copied(color,depth)
                let occupied=z.filter{Float(bitPattern:$0)<1}.count,nonblack=rgba.filter{($0&0x00ffffff) != 0}.count
                try need(nonblack>w*h/2&&occupied>0,"actual nonblack scene and occupied depth")
                let packedRGBA=rgba.withUnsafeBytes{Data($0)},packedDepth=z.withUnsafeBytes{Data($0)}
                let tag=String(format:"%05d",t)
                try packedRGBA.write(to:dest.appendingPathComponent(tag+".bgra"))
                if mode=="A1"{try packedDepth.write(to:dest.appendingPathComponent(tag+".depth"))}
                if pngTicks.contains(t){try png(rgba,out:dest.appendingPathComponent(tag+".png"));captured+=1}
                let pop=try nonnil(f.population,"actual population")
                let words=f.materialWords.flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}
                let clip=try CityTerrainContextClip.pack(f.camera.view.glClip,planes:f.camera.terrainInput.planes)
                let camera=clip.flatMap{[$0.x,$0.y,$0.z,$0.w]}
                let traffic=(pop.traffic.sedan+pop.traffic.truck)
                let parkedWords=(pop.parked?.selection.batches.flatMap{$0.columns} ?? [])
                let dynWords=(pop.decoration?.matrices ?? [])
                let glowIDs=pop.decoration?.glow.ids ?? []
                var facadeWords=[UInt64](),terrainWords=[UInt32]()
                for r in pop.facades.rows{
                    facadeWords += [UInt64(r.mesh.id),UInt64(r.start),UInt64(r.count),r.inner ? 1:0,r.offsetX.bitPattern,r.offsetZ.bitPattern,r.clipZ.bitPattern,UInt64(r.runs.count)]
                    for run in r.runs {facadeWords += [UInt64(run.lowerBound),UInt64(run.upperBound)]}
                }
                for bin in f.terrain {
                    terrainWords += [UInt32(bin.index),UInt32(bin.rows.count)]
                    for r in bin.rows{terrainWords += [UInt32(r.patch),UInt32(r.owner),r.worldXWord,r.worldZWord,r.districtFinish ? 1:0]}
                }
                let sky=pop.skyline.flatMap{[UInt32($0.serial)]+$0.sourceWords}
                let draws=[counts.terrain,counts.facade,counts.street,counts.traffic,counts.skyline,counts.streetGlow,counts.omittedDynamicIndices,counts.player,counts.sky,counts.palms,counts.parked,counts.optics,counts.rail,counts.relic,counts.building,counts.air,counts.dynamicIndices]
                let local=CityGroundContact.make(x:b.x,z:b.z,altitude:b.altitude,azimuth:b.azimuth,floor:g.y,gx:g.gx,gz:g.gz,isTerrain:g.kind == .terrain)
                let receiver=[local.origin.x,local.origin.y,local.origin.z,local.origin.w,local.basis.x,local.basis.y,local.basis.z,local.basis.w]
                let order=pop.decoration?.order.map{$0.rawValue}.joined(separator:",") ?? ""
                let alpha=rgba.map{UInt8($0>>24)}
                let record:[String:Any]=["tick":t,"owner":at,"window":ids,"colorSHA":CityArchiveDigest.hex(packedRGBA),"depthSHA":CityArchiveDigest.hex(packedDepth),"alphaSHA":wordHash(alpha),"materialSHA":wordHash(words),"cameraSHA":wordHash(camera),"clip":camera,"contact":receiver,"trafficSHA":vecHash(traffic),"trafficIDs":pop.traffic.sedanIDs+pop.traffic.truckIDs,"parkedSHA":vecHash(parkedWords),"dynamicSHA":vecHash(dynWords),"glowSHA":wordHash(glowIDs),"facadeSHA":wordHash(facadeWords),"terrainSHA":wordHash(terrainWords),"skylineSHA":wordHash(sky),"airSHA":wordHash(f.biomeAir?.words ?? []),"order":order,"draws":draws,"occupiedDepth":occupied,"cpuMS":cpuMS,"gpuMS":gpuMS]
                records.append(record)
            }else{
                try need(try routeStage.observeExpandedQualificationForMetalTest(run:routeRun,width:w,height:h),"same skipped source interval")
                routeSkipped+=1
            }
        }
        try need(routeOwners==[189,188,170,169,168,167,149,148]&&allDrawn==Set(routeOwners)&&routeRenders+routeSkipped==11263&&records.count>130&&captured==pngTicks.count,"complete original route, matched sampling")
        try need(routeStage.pause(run:routeRun)&&routeHandlers.currentLease()==nil && !routeStage.presentationAvailable,"no onscreen permission")
        try routeStage.retire();try need(routeStage.readout.physicsHeightBytes==0,"physical cache released")
        let receipt:[String:Any]=["mode":mode,"width":w,"height":h,"ticks":11262,"frames":routeRenders,"skipped":routeSkipped,"owners":routeOwners,"peakTiles":peakWindow,"stateSHA":CityArchiveDigest.hex(steps),"peakMetalBytes":peakAllocated,"beforeMetalBytes":allocationBefore,"records":records,"actualOffscreen":true,"actualPresented":false,"physicalDevice":false]
        try JSONSerialization.data(withJSONObject:receipt,options:[.sortedKeys]).write(to:dest.appendingPathComponent("receipt.json"),options:.atomic)
        print("CONTACT_FULL_SCENE_RAW mode=\(mode) ticks=11262 frames=\(routeRenders) extent=\(w)x\(h) stateSHA=\(CityArchiveDigest.hex(steps)) captured=\(captured)",terminator:"\n")
        }
        for lane in lanes {
            try autoreleasepool{try runLane(lane)}
        }
        print("CONTACT_FULL_SCENE_CAPTURE_COMPLETE allModes=9 sameProcess=true actualOffscreen=true actualPresented=false physicalDevice=false")
    }
}
'''
if __name__=='__main__':Path(sys.argv[2]).write_text(source(Path(sys.argv[1])))
