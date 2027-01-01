import Foundation
@testable import City152
@main @MainActor enum CheckBoundary {
    enum Failure:Error,CustomStringConvertible {case check(String);var description:String{switch self{case .check(let s):return s}}}
    static func test(_ ok:Bool,_ reason:String)throws{if !ok{throw Failure.check(reason)}}
    static func need<T>(_ x:T?,_ reason:String)throws->T{guard let x else{throw Failure.check(reason)};return x}
    struct Tape:Decodable {
        struct Row:Decodable {let c:PassAssistCommand,pose:[Double],owner:Int}
        let rows:[Row],recover:[Double]
    }
    struct PoolQuad:Decodable {let points:[[Float]],mode:Int}
    struct WordSink {
        var data=Data()
        mutating func u(_ value:UInt64){var v=value.littleEndian;withUnsafeBytes(of:&v){data.append(contentsOf:$0)}}
        mutating func ints(_ values:[Int]){u(UInt64(values.count));for n in values{u(UInt64(bitPattern:Int64(n)))}}
        mutating func words(_ values:[Float]){u(UInt64(values.count));for n in values{u(UInt64(n.bitPattern))}}
        mutating func doubles(_ values:[Double]){u(UInt64(values.count));for n in values{u(n.bitPattern)}}
        mutating func vectors(_ values:[SIMD4<Float>]){words(values.flatMap{[$0.x,$0.y,$0.z,$0.w]})}
        mutating func columns(_ values:[SIMD4<Double>]){doubles(values.flatMap{[$0.x,$0.y,$0.z,$0.w]})}
    }
    static func main()throws{
        let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1],isDirectory:true)
        func pinned(_ path:String,_ sha:String)throws->Data{let d=try Data(contentsOf:URL(fileURLWithPath:path));try test(CityArchiveDigest.hex(d)==sha,"wrong input \(path)");return d}
        let w=try JSONDecoder().decode(Tape.self,from:pinned(args[2],"e9c4b1f12913041ad9ce8e158d58ad3f013a2c0d47f4b9be398b27bce80a95f1"))
        let original=try JSONDecoder().decode([[Float]].self,from:pinned(args[3],"ff3cb04146b7753440155699eb03ee35dde262a7ae067453bbf910098f2cdbf3"))
        let quads=try JSONDecoder().decode([PoolQuad].self,from:pinned(args[4],"b2de654fbe6556907fd60690eeb68c26299218f60a24bf23adf03e8d2dcf932a"))
        try test(w.rows.count==2522 && original.count==2524 && quads.count==36,"input counts")
        let ph=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),hRoot=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        let old=try CityHeliosPhysicalResourcesX44.load(root:ph,domain:.extended48,heightRoot:hRoot),next=try CityHeliosPhysicalResourcesX44.load(root:ph,domain:.source152,heightRoot:hRoot)
        let oldArchive=try CityTileArchive(data:old.terrain,scope:old.scope,heightRoot:hRoot),newArchive=try CityTileArchive(data:next.terrain,scope:next.scope,heightRoot:hRoot)
        let cr=root.appendingPathComponent("CityComposedVisualAssetsV1")
        let legacy=try CityPracticeResourceBundle.load(root:cr.appendingPathComponent("CityPracticeAssets"))
        let composed=try CityComposedVisualResources.load(root:cr)
        let base=try CityBuildingsVisualPack.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Buildings"))
        let facades=try CityHeliosFacadeSupplement.loadAsterion(base:base,priorRoot:root.appendingPathComponent("CityAsterionFacadePrior"),asterionRoot:root.appendingPathComponent("CityAsterionFacades"))
        let skyline=try CitySkylineVisualResources.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Skyline"))
        let placements=try CityX44StreetPlacements.load(root:root.appendingPathComponent("CityStreetPlacements"))
        let obstacles=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        let landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:root.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json")))
        let glow=try CityBuildingGlowPack.load(root:root.appendingPathComponent("CityAsterionGlow"))
        let palmData=try Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/PalmCityPlacements.json"))
        let oldPalms=try CityAdvancedPalmCatalogue.load(data:palmData,archive:oldArchive),newPalms=try CityAdvancedPalmCatalogue.load(data:palmData,archive:newArchive)
        let reg=try CityTrafficRegistry(data:next.registry),parked=try CityParkedTrafficArchive(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/ParkedTraffic.native.bin")),registry:reg)
        let decor=CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt())
        func population(_ palm:CityAdvancedPalmCatalogue)->CityAsterionPopulationAssets {.init(facades:facades,skyline:skyline,palms:palm,parked:parked,decoration:decor)}
        func dig(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try dig(d)}
        try test(CityExpandedWorldDomain.product == .extended48 && CityTileGrid.asterionSceneIDs.count==48 && !CityTileGrid.asterionSceneIDs.contains(152),"product domain changed")
        try test(oldPalms.physicalIDs.count==26 && newPalms.physicalIDs.count==31 && !oldPalms.matchesPhysicalArchive(newArchive) && !newPalms.matchesPhysicalArchive(oldArchive),"foreign palm scope")
        try contactChecks(newArchive) // Rerun the sealed fail-closed physics regressions on this linked graph.
        let poolOffsets=try poolTriangles(quads,facades)
        // The new scope can only be obtained from the exact selected archive.
        let newScope=try CityAsterionSceneScope(archive:newArchive),oldScope=try CityAsterionSceneScope(archive:oldArchive)
        try test(oldScope == .product && !oldScope.contains(152) && newScope.contains(152) && !newScope.contains(153),"source-only scope")
        for (x,z,scope) in [(-114.0,-0.5,oldScope),(1.0,-60,newScope)] {
            do{_=try CityAsterionSourcePalette.sample(x:x,z:z,scope:scope);throw Failure.check("invalid palette admitted")}catch CityAsterionSourcePalette.Failure.scope{}
        }
        // Verify actual opening refuses a valid but foreign decoded palm catalogue in both directions.
        for (physical,domain,palm) in [(old,CityExpandedWorldDomain.extended48,newPalms),(next,.source152,oldPalms)] {
            let session=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:dig)
            _=try need(session.handlers(),"foreign handler")
            try test(session.confirmAttachment(true),"foreign setup");session.setFocused(true);session.certifyLayout(true)
            let run=try session.resume(),before=session.readout.snapshot
            do{_=try session.openAsterionSource(run:run,terrain:composed.terrain,obstacles:obstacles,population:population(palm));throw Failure.check("foreign source accepted")}catch CityHeliosRenderFailureX43.scope{}
            try test(session.readout.snapshot==before && !session.presentationAvailable,"failed opening mutated state")
            try session.retire()
        }
        var previous=[Int:String](),oldLast:CityAsterionSourceFrame?,allPaletteWords=0,sourceResidual=0.0,maximumULP:UInt32=0,oldMatches=0
        for (physical,domain,archive,palm,scope) in [(old,CityExpandedWorldDomain.extended48,oldArchive,oldPalms,oldScope),(next,.source152,newArchive,newPalms,newScope)]{
            let extended=domain == .source152
            let session=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:dig)
            let handlers=try need(session.handlers(),"actual handlers");try test(session.confirmAttachment(true),"attached");session.setFocused(true);session.certifyLayout(true)
            let run=try session.resume(),owner=session.physicalOwnerForHost,point=NativeInputPoint(x:100,y:100)
            if let oldLast{try test(!session.acceptsAsterionSource(oldLast),"foreign Stage frame accepted")}
            try test(try session.openAsterionSource(run:run,terrain:composed.terrain,obstacles:obstacles,population:population(palm)),"source opening")
            try test(try !session.openAsterionSource(run:run,terrain:composed.terrain,obstacles:obstacles,population:population(palm)),"duplicate source")
            let selector=try CityX44StreetSelector(pack:placements,mesh:composed.street)
            var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers),steer=0.0
            try test(touch.begin(900,control:.gas,point:point)&&touch.begin(901,control:.brake,point:point),"pedals")
            touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
            let baseTick=try need(session.advance(at:1000,run:run),"base callback")
            try test(baseTick.committed==0 && session.readout.snapshot.ticks==0,"real spawn")
            var frameCount=0,observed=0,newFrames=0,terrainOwners=Set<Int>(),seenFacades=Set<Int>(),seenProps=Set<Int>(),seenPalms=Set<Int>(),seenPool=Set<Int>(),last:CityAsterionSourceFrame?
            func checkPalette(_ sample:CityAsterionSourcePalette.Value,_ n:Int)throws{
                try test(sample.words.count==16 && original[n].count==16,"palette shape")
                for (a,b) in zip(sample.words,original[n]){
                    let ulp=max(a.bitPattern,b.bitPattern)-min(a.bitPattern,b.bitPattern)
                    maximumULP=max(maximumULP,ulp);try test(ulp==0,"original Three palette mismatch row \(n) expected \(b) actual \(a)")
                    allPaletteWords+=1
                }
            }
            func frame(_ captured:CityStageRun,_ index:Int,_ compare:Bool=true)throws{
                if let last{try test(!session.acceptsAsterionSource(last),"previous receipt accepted after advance")}
                let f=try need(try session.prepareAsterionSource(run:captured,width:986,height:455),"actual source material at \(index)")
                try test(f.sceneScope==scope && !f.productionAvailable && f.sourceReadout==session.readout,"current physical scope")
                try checkPalette(f.palette,index)
                let ok=try session.withAsterionScene(f){p,_,_,current -> String in
                    let pop=try need(p.source.population,"population"),park=try need(pop.parked,"parked context"),deco=try need(pop.decoration,"decorations")
                    let street=try selector.selectReduced(eye:p.source.camera.view.eye,planes:p.input.planes,snapshot:session.readout.snapshot,reach:p.input.reach)
                    let palms=try CityAdvancedPalmPacket.prepareAsterion(p),sky=try CityAdvancedSkyPacket.prepareAsterion(p)
                    try test(current() && !p.terrain.batches.isEmpty && !p.facadeRows.isEmpty && pop.traffic.stamp.ticks==f.tick && park.stamp.tick==f.tick && f.camera.pose.physicalOwner==owner,"actual complete source packet")
                    var s=WordSink()
                    s.ints([f.tick,f.palette.owner]);s.words(f.palette.words);s.doubles(f.palette.masks)
                    s.columns(f.camera.view.glClip);s.columns(f.camera.view.view);s.columns(f.camera.view.glProjection);s.doubles(p.input.eye);s.vectors(p.material.vectors)
                    for bin in f.terrain {s.ints([bin.index,bin.rows.count]);for row in bin.rows{s.ints([row.patch,row.owner,row.districtFinish ? 1:0]);s.u(UInt64(row.worldXWord));s.u(UInt64(row.worldZWord))}}
                    s.ints([p.facadeRows.count]);for row in p.facadeRows{s.ints([row.mesh.id,row.mesh.vertexOffset,row.mesh.indexOffset,row.start,row.count,row.inner ? 1:0,row.runs.count]);s.doubles([row.offsetX,row.offsetZ,row.clipZ]);for r in row.runs{s.ints([r.lowerBound,r.upperBound])}}
                    s.ints([street.batches.count]);for b in street.batches{s.ints(b.ids);s.vectors(b.words)};s.ints(street.glowIDs);s.vectors(street.glowWords)
                    s.ints(pop.palms.batch.siteIDs);for m in pop.palms.batch.models{s.words(m.elements)};s.words([palms.material.eyeReach.x,palms.material.eyeReach.y,palms.material.eyeReach.z,palms.material.eyeReach.w]);s.vectors(sky.vertexUniforms);s.vectors(sky.fragmentUniforms)
                    s.ints([pop.skyline.count]);for b in pop.skyline{s.ints([b.serial]);for v in b.sourceWords{s.u(UInt64(v))}}
                    s.ints(pop.traffic.sedanIDs);s.vectors(pop.traffic.sedan);s.ints(pop.traffic.truckIDs);s.vectors(pop.traffic.truck)
                    for b in park.selection.batches{s.ints(b.ids);s.vectors(b.columns)}
                    s.vectors(deco.matrices);s.ints(deco.glow.ids.map(Int.init))
                    if f.palette.owner==152 {
                        newFrames+=1
                        if f.terrain.flatMap(\.rows).contains(where:{$0.owner==152}){terrainOwners.insert(152)}
                        for row in p.facadeRows where row.mesh.id==152{
                            seenFacades.insert(152)
                            for i in poolOffsets where row.runs.contains(where:{$0.lowerBound<=i && $0.upperBound>=i+3}){seenPool.insert(i)}
                        }
                        for sid in street.batches.flatMap(\.ids) {if let q=archive.streetCollider(sid), try CityTileGrid.owner(q.x,q.z)==152{seenProps.insert(sid)}}
                        seenPalms.formUnion(Set(pop.palms.physicalIDs).intersection([6560,6563,6565,6568,6571]))
                        try test(pop.palms.contextIDs.allSatisfy{![6560,6563,6565,6568,6571].contains($0)},"new tree misclassified")
                    }
                    return CityArchiveDigest.hex(s.data)
                }
                let digest=try need(ok,"actual packet")
                let dupe=try session.withAsterionScene(f){_,_,_,_ in true}
                try test(dupe==nil && !session.presentationAvailable,"duplicate scene/drawable")
                if compare && index<=2057{
                    if extended{try test(previous[index]==digest,"shared source changed at \(index)");oldMatches+=1}else{previous[index]=digest}
                }
                frameCount+=1;last=f
            }
            try frame(run,0)
            var stopped=0
            for (i,row) in w.rows.enumerated(){
                let n=i+1,c=row.c,prior=session.readout.snapshot
                touch.move(900,point:.init(x:100,y:c.throttle==0 ? 40:64),over:.gas);touch.move(901,point:.init(x:100,y:c.brake==0 ? 40:64),over:.brake)
                if c.steer != steer{if steer != 0{touch.end(902,terminal:.ended,point:point)};if c.steer != 0{try test(touch.begin(902,control:c.steer<0 ? .left:.right,point:point),"steer")};steer=c.steer}
                let step=try need(session.advance(at:1000+Double(n)*TickClock.stepSeconds,run:run),"callback")
                if step.committed==0{
                    let fault=try need(session.routeStopEvidence,"fault")
                    try test(!extended && n==2058 && fault.footprint?.missing==[152] && step.readout.snapshot==prior && session.activeRun==nil && handlers.currentLease()==nil,"unexpected route refusal")
                    stopped=n;break
                }
                let s=step.readout.snapshot,p=s.pose.body,values=[p.x,p.z,p.altitude,p.azimuth,p.v,s.pose.s,p.mx,p.mz,s.pose.yawRate]
                try test(step.committed==1 && step.discarded==0 && row.owner==(try CityTileGrid.owner(p.x,p.z)) && step.readout.physicsTileIDs.count<=4 && !p.airborne && s.streetHistory.total==0 && s.wallHistory.gameHits==0,"native physics changed \(n)")
                for (a,b) in zip(values,row.pose){sourceResidual=max(sourceResidual,abs(a-b));try test(a==b,"native source physics changed \(n)")}
                try checkPalette(CityAsterionSourcePalette.sample(snapshot:s,scope:scope),n)
                if n%60==0 || [2057,2122,2522].contains(n) || extended && n>=2122 && n%20==0 {try frame(run,n)}else{try test(try session.observeSelectedOrbitalHost(run:run,width:986,height:455),"current observation");observed+=1}
            }
            if extended{
                try test(stopped==0 && session.readout.snapshot.ticks==2522 && newFrames==22 && terrainOwners==[152] && seenFacades==[152] && !seenProps.isEmpty && !seenPalms.isEmpty && seenPool==poolOffsets,"new district actual selections incomplete: \(seenProps) / \(seenPalms) / \(seenPool.count)")
                let before=session.readout.snapshot,recovered=try session.recover(run:run),p=recovered.snapshot.pose.body
                try test(p.x==w.recover[0] && p.z==w.recover[1] && p.azimuth==w.recover[2] && recovered.snapshot.pose.s==before.pose.s && recovered.snapshot.ticks==before.ticks && session.activeRun==nil && handlers.currentLease()==nil,"native Recover")
                if let last{try test(!session.acceptsAsterionSource(last),"pre-Recover frame accepted")}
                let rerun=try session.resume();try test(rerun != run && session.physicalOwnerForHost==owner,"same physical owner new run")
                try test(try session.openAsterionSource(run:rerun,terrain:composed.terrain,obstacles:obstacles,population:population(palm)),"new source after Recover")
                let first=try need(session.advance(at:2000,run:rerun),"Recover first interval")
                try test(first.committed==0 && first.readout.snapshot==recovered.snapshot,"Recover zero tick")
                try frame(rerun,2523,false)
                try test(newFrames==23 && frameCount==60 && observed==2464 && seenProps==Set([2705,2707,2708,2709,2710,2711,2712,2713,2714,2715,2716,2717,5971,5972,9643,9644,11235]) && seenPalms==Set([6560,6563,6565,6568,6571]),"new scene selection changed")
                print("CITY152_VISUAL_NEW_PASS ticks=2522 scenePackets=\(frameCount) observations=\(observed) owner152Packets=\(newFrames) terrain=152 facade=152 street=\(seenProps.sorted()) palms=\(seenPalms.sorted()) poolTrianglesInSelectedRuns=\(seenPool.count) actualRecoverPacket=true")
            }else{
                try test(stopped==2058 && session.readout.snapshot.ticks==2057,"baseline missing152")
                oldLast=last;print("CITY152_VISUAL_OLD_PASS ticks=2057 refused=2058 packets=\(frameCount) observations=\(observed)")
            }
            try session.retire()
            try test(session.readout.physicsHeightBytes==0 && !session.presentationAvailable,"actual complete retirement")
        }
        try test(oldMatches==previous.count && oldMatches==36 && allPaletteWords==74800,"missing prior packet/palette parity")
        print("CITY152_VISUAL_PARITY_PASS sourcePacketParity=\(oldMatches) sourcePoseMaxResidual=\(sourceResidual) originalThreeWords=\(allPaletteWords) maxULP=\(maximumULP) product48Unchanged=true actualDrawable=false")
    }

    static func poolTriangles(_ quads:[PoolQuad],_ facade:CityHeliosFacadeSupplement)throws->Set<Int>{
        let row=try need(facade.ranges.first(where:{$0.id==152}),"source pool tile")
        try test(row.lane == .base && row.indexStride==2,"source pool base stream")
        func key(_ points:[[Float]],_ mode:Int)->String{
            String(mode)+":"+points.map{$0.map{String($0==0 ? UInt32(0):$0.bitPattern)}.joined(separator:",")}.sorted().joined(separator:";")
        }
        var targets=Set<String>()
        for q in quads{
            targets.insert(key(Array(q.points.prefix(3)),q.mode));targets.insert(key([q.points[0],q.points[2],q.points[3]],q.mode))
        }
        var found=Set<Int>(),matches=Set<String>()
        facade.base.geometry.withUnsafeBytes{bytes in
            for i in stride(from:0,to:row.indices,by:3){
                var p=[[Float]](),m=Set<Int>()
                for k in 0..<3{
                    let v=Int(UInt16(littleEndian:bytes.loadUnaligned(fromByteOffset:row.indexOffset+2*(i+k),as:UInt16.self))),o=row.vertexOffset+16*v
                    p.append((0..<3).map{Float(bitPattern:UInt32(littleEndian:bytes.loadUnaligned(fromByteOffset:o+4*$0,as:UInt32.self)))})
                    m.insert(Int(bytes[o+15]))
                }
                if m.count==1,let mode=m.first{let s=key(p,mode);if targets.contains(s){found.insert(i);matches.insert(s)}}
            }
        }
        try test(targets.count==72 && found.count==72 && matches==targets,"original pool geometry not in donor footprint")
        print("CITY152_POOL_SOURCE_PASS 36 actual JS quads /72 exact triangles in authenticated donor facade")
        return found
    }
}
