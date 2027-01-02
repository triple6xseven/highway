import Foundation

@main @MainActor enum WestVisualChecks {
    enum Failure:Error,CustomStringConvertible {case check(String);var description:String{switch self{case .check(let s):return s}}}
    static func test(_ ok:Bool,_ s:String)throws{if !ok{throw Failure.check(s)}}
    static func need<T>(_ x:T?,_ s:String)throws->T{guard let x else{throw Failure.check(s)};return x}
    static func reject(_ reason:String,_ body:()throws->Void)throws{do{try body()}catch{if error is Failure{throw error};return};throw Failure.check(reason)}
    struct Tape:Decodable {
        struct Row:Decodable{struct State:Decodable{let x,z,y,a,mx,mz,yaw,s:Double,owner:Int};let command:PassAssistCommand,state:State}
        struct Point:Decodable{let x,z,azimuth,s:Double}
        let sourceRevision,sourceTree:String,ticks:Int,rows:[Row],recovery:Point,recoveryOwner:Int
    }
    struct Sink {
        var d=Data();mutating func u(_ value:UInt64){var v=value.littleEndian;withUnsafeBytes(of:&v){d.append(contentsOf:$0)}}
        mutating func ints(_ v:[Int]){u(UInt64(v.count));for n in v {u(UInt64(bitPattern:Int64(n)))}}
        mutating func floats(_ v:[Float]){u(UInt64(v.count));for n in v {u(UInt64(n.bitPattern))}}
        mutating func doubles(_ v:[Double]){u(UInt64(v.count));for n in v {u(n.bitPattern)}}
        mutating func vectors(_ v:[SIMD4<Float>]){floats(v.flatMap{[$0.x,$0.y,$0.z,$0.w]})}
        mutating func columns(_ v:[SIMD4<Double>]){doubles(v.flatMap{[$0.x,$0.y,$0.z,$0.w]})}
    }
    static func main()throws {
        let a=CommandLine.arguments,root=URL(fileURLWithPath:a[1],isDirectory:true),h=URL(fileURLWithPath:a[4])
        func bytes(_ path:String,_ sha:String)throws->Data{let d=try Data(contentsOf:URL(fileURLWithPath:path));try test(CityArchiveDigest.hex(d)==sha,"input hash");return d}
        let tape=try JSONDecoder().decode(Tape.self,from:bytes(a[2],"a999382640f0c2c6d02eeb1f7dcbb12e718698364f256c3da21fff401cc4d7ca"))
        let oracle=try JSONDecoder().decode([[Float]].self,from:bytes(a[3],"bb7fa3a7c8ba6e127482c9b479d6e7a25dce5efe838c6a633a6db29ddc540d5b"))
        try test(tape.ticks==11922 && tape.rows.count==11922 && tape.recoveryOwner==112 && tape.sourceRevision==CityTileGrid.sourceRevision && tape.sourceTree==CityTileGrid.sourceTree && oracle.count==11924 && oracle.allSatisfy{$0.count==16},"original exact independent tape and palette")
        let ph=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),hh=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        let old=try CityHeliosPhysicalResourcesX44.load(root:ph,domain:.observedNorthCorridor144,heightRoot:hh),new=try CityHeliosPhysicalResourcesX44.load(root:ph,domain:.observedWestOrchid147,heightRoot:hh)
        func archive(_ p:CityHeliosProductAssets)throws->CityTileArchive{try .init(data:p.terrain,scope:p.scope,heightRoot:p.heightRoot,matchedCollision:need(p.matchedCollisionReceipt,"matched receipt"))}
        let oldArc=try archive(old),newArc=try archive(new),oldScope=try CityAsterionSceneScope(archive:oldArc),newScope=try CityAsterionSceneScope(archive:newArc)
        try test(CityExpandedWorldDomain.product == .observedNorthCorridor144 && CityTileGrid.asterionSceneIDs==oldArc.tileIDs && oldScope == .product && Set(newArc.tileIDs).subtracting(Set(oldArc.tileIDs))==[110,111,112],"selected product unchanged")
        for id in [110,111,112] {try test(!oldScope.contains(id) && newScope.contains(id),"source-only exact grant")}
        for id in [109,166,0] {try test(!newScope.contains(id),"unqualified owner")}
        for (x,z,scope) in [(-660.0,-300.0,oldScope),(-900.0,-300.0,newScope),(-540.0,60.0,newScope)] {try reject("coordinate scope escaped"){_=try CityAsterionSourcePalette.sample(x:x,z:z,scope:scope)}}
        let cr=root.appendingPathComponent("CityComposedVisualAssetsV1"),legacy=try CityPracticeResourceBundle.load(root:cr.appendingPathComponent("CityPracticeAssets")),composed=try CityComposedVisualResources.load(root:cr)
        let base=try CityBuildingsVisualPack.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Buildings")),facades=try CityHeliosFacadeSupplement.loadProductAsterion(base:base,bundleRoot:root)
        try test(facades.ranges.count==324,"all authored facade streams")
        let skyline=try CitySkylineVisualResources.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Skyline")),placements=try CityX44StreetPlacements.load(root:root.appendingPathComponent("CityStreetPlacements")),obstacles=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        let landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:root.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json"))),glow=try CityBuildingGlowPack.load(root:root.appendingPathComponent("CityAsterionGlow")),decor=CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt())
        let palmData=try Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/PalmCityPlacements.json")),oldPalms=try CityAdvancedPalmCatalogue.load(data:palmData,archive:oldArc),newPalms=try CityAdvancedPalmCatalogue.load(data:palmData,archive:newArc),forestRoot=root.appendingPathComponent(CityOriginalForestResources.directory)
        let oldForest=try CityOriginalForestResources.load(root:forestRoot,archive:oldArc),newForest=try CityOriginalForestResources.load(root:forestRoot,archive:newArc)
        try test(!oldPalms.matchesPhysicalArchive(newArc) && !newPalms.matchesPhysicalArchive(oldArc) && !oldForest.matchesPhysicalArchive(newArc) && !newForest.matchesPhysicalArchive(oldArc),"distinct bound population scopes")
        let registry=try CityTrafficRegistry(data:new.registry),parked=try CityParkedTrafficArchive(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/ParkedTraffic.native.bin")),registry:registry)
        let look=root.appendingPathComponent("ZxcAppearanceStockV1"),folder=look.appendingPathComponent("vehicles/zxc-mobile"),crest=try CityCrestVisualSupport.load(base:folder.appendingPathComponent("geometry.json"),sidecar:folder.appendingPathComponent("materials.json"),catalogRoot:look)
        func pop(_ palm:CityAdvancedPalmCatalogue,_ forest:CityOriginalForestResources)->CityAsterionPopulationAssets {var p=CityAsterionPopulationAssets(facades:facades,skyline:skyline,palms:palm,parked:parked,decoration:decor);p.forest=forest;return p}
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        try reject("unqualified selected drawable constructor"){_=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:new,domain:.observedWestOrchid147,streamDigest:stream,digest:digest)}
        let contexts:[(CityHeliosProductAssets,CityExpandedWorldDomain,CityAdvancedPalmCatalogue,CityOriginalForestResources)]=[(old,.observedNorthCorridor144,newPalms,oldForest),(new,.observedWestOrchid147,oldPalms,newForest),(new,.observedWestOrchid147,newPalms,oldForest)]
        for (p,domain,palm,forest) in contexts {
            let s=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:p,domain:domain,streamDigest:stream,digest:digest)
            _=try need(s.handlers(),"scope guard handlers");try test(s.confirmAttachment(true),"attachment");s.setFocused(true);s.certifyLayout(true);let run=try s.resume(),before=s.readout
            try reject("foreign population accepted"){_=try s.openAsterionSource(run:run,terrain:composed.terrain,obstacles:obstacles,population:pop(palm,forest),crestSupport:crest)}
            try test(s.readout==before && !s.presentationAvailable,"foreign source mutated stage");try s.retire()
        }
        var shared=[Int:String](),records=[[String:Any]](),oldLast:CityAsterionSourceFrame?,paletteWords=0,common=0,seenTerrain=Set<Int>(),seenFacade=Set<Int>(),props=Set<Int>(),petalRuns=[Int:Set<Int>]()
        let critical:Set<Int>=[9565,9566,9699,9700,9701,9882,9883,9884,10665,10666,10667,11382,11383,11384,11922]
        for extended in [false,true] {
            let domain:CityExpandedWorldDomain=extended ? .observedWestOrchid147:.observedNorthCorridor144,physical=extended ? new:old,arc=extended ? newArc:oldArc,scope=extended ? newScope:oldScope
            let s=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest),owner=s.physicalOwnerForHost,handlers=try need(s.handlers(),"actual handlers")
            try test(s.confirmAttachment(true),"attachment");s.setFocused(true);s.certifyLayout(true);let run=try s.resume(),population=pop(extended ? newPalms:oldPalms,extended ? newForest:oldForest)
            if let oldLast{try test(!s.acceptsAsterionSource(oldLast),"foreign prior frame")}
            try test(try s.openAsterionSource(run:run,terrain:composed.terrain,obstacles:obstacles,population:population,crestSupport:crest),"source opened")
            try test(try !s.openAsterionSource(run:run,terrain:composed.terrain,obstacles:obstacles,population:population,crestSupport:crest),"duplicate source denied")
            let selector=try CityX44StreetSelector(pack:placements,mesh:composed.street),point=NativeInputPoint(x:100,y:100)
            var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers),steer=0.0,last:CityAsterionSourceFrame?,frames=0,observed=0,newFrames=0,stopped=0
            try test(touch.begin(900,control:.gas,point:point)&&touch.begin(901,control:.brake,point:point),"pedals")
            touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
            try test(try need(s.advance(at:1000,run:run),"base callback").committed==0,"initial zero tick")
            func palette(_ p:CityAsterionSourcePalette.Value,_ n:Int)throws{for (x,y) in zip(p.words,oracle[n]){try test(x.bitPattern==y.bitPattern,"original palette mismatch row \(n) expected \(y) actual \(x)");paletteWords+=1}}
            func frame(_ captured:CityStageRun,_ n:Int,_ compare:Bool=true)throws {
                if let last{try test(!s.acceptsAsterionSource(last),"previous frame accepted")}
                let f=try need(try s.prepareAsterionSource(run:captured,width:986,height:455),"actual material frame \(n)")
                try test(f.sceneScope==scope && f.sourceReadout==s.readout && !f.productionAvailable,"scope/camera/readout")
                try palette(f.palette,n)
                let value=try s.withAsterionScene(f){p,_,_,current -> String in
                    let q=try need(p.source.population,"population"),park=try need(q.parked,"parked"),deco=try need(q.decoration,"decoration"),street=try selector.selectReduced(eye:p.source.camera.view.eye,planes:p.input.planes,snapshot:s.readout.snapshot,reach:p.input.reach)
                    try test(current() && !p.terrain.batches.isEmpty && !p.facadeRows.isEmpty && q.traffic.stamp.ticks==f.tick && park.stamp.tick==f.tick && f.camera.pose.physicalOwner==owner,"real complete current source packet")
                    let sky=try CityAdvancedSkyPacket.prepareAsterion(p),palm=try CityAdvancedPalmPacket.prepareAsterion(p)
                    #if HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE
                    if n==0 {
                        let v=f.camera.view,m=p.material.vectors
                        try test(v.fov==NativeRideChaseProfile.cityCommon.verticalFOV,"actual current common landscape projection")
                        try reject("legacy skyline raw camera must reject common projection"){_=try CitySkylineDrawPacket.prepare(query:.init(eye:v.eye,planes:v.planes,reach:p.input.reach,horizon:660.04),view:v.view,projection:v.glProjection,clip:v.glClip,material:m,width:p.input.width,height:p.input.height)}
                        let raw=[m[0],m[1],m[2],m[3],m[12],SIMD4<Float>(m[13].z,0,0,0),m[10],m[11]]
                        try test(m[12].z<=0.122,"legacy material positive control for sky FOV")
                        try reject("legacy sky raw camera must reject common projection"){_=try CityAdvancedSkyPacket.prepare(view:v.view,projection:v.glProjection,clip:v.glClip,eye:p.input.eye,width:p.input.width,height:p.input.height,sourceSky:raw)}
                    }
                    #endif
                    var d=Sink();d.vectors(sky.vertexUniforms);d.vectors(sky.fragmentUniforms);d.vectors(p.skyline.uniforms);d.floats([palm.material.eyeReach.x,palm.material.eyeReach.y,palm.material.eyeReach.z,palm.material.eyeReach.w]);d.ints([f.tick,f.palette.owner]);d.floats(f.palette.words);d.doubles(f.palette.masks);d.columns(f.camera.view.glClip);d.columns(f.camera.view.view);d.columns(f.camera.view.glProjection);d.vectors(p.material.vectors)
                    for bin in f.terrain{d.ints([bin.index,bin.rows.count]);for row in bin.rows{d.ints([row.patch,row.owner,row.districtFinish ? 1:0]);d.u(UInt64(row.worldXWord));d.u(UInt64(row.worldZWord))}}
                    for row in p.facadeRows{d.ints([row.mesh.id,row.mesh.vertexOffset,row.mesh.indexOffset,row.start,row.count,row.inner ? 1:0]);d.doubles([row.offsetX,row.offsetZ,row.clipZ]);for r in row.runs{d.ints([r.lowerBound,r.upperBound])}}
                    for b in street.batches{d.ints(b.ids);d.vectors(b.words)};d.ints(street.glowIDs);d.vectors(street.glowWords);d.ints(q.palms.batch.siteIDs);for m in q.palms.batch.models{d.floats(m.elements)}
                    for b in q.skyline{d.ints([b.serial]);for v in b.sourceWords{d.u(UInt64(v))}};d.ints(q.traffic.sedanIDs);d.vectors(q.traffic.sedan);d.ints(q.traffic.truckIDs);d.vectors(q.traffic.truck)
                    for b in park.selection.batches{d.ints(b.ids);d.vectors(b.columns)};d.vectors(deco.matrices);d.ints(deco.glow.ids.map(Int.init))
                    if extended && [110,111,112].contains(f.palette.owner){
                        newFrames+=1
                        let targets:Set<Int>=[110,111,112];seenTerrain.formUnion(Set(f.terrain.flatMap(\.rows).map(\.owner)).intersection(targets))
                        for row in p.facadeRows where targets.contains(row.mesh.id){
                            let id=row.mesh.id,m=row.mesh;seenFacade.insert(id);let blob:Data=try m.lane == .base ? facades.base.geometry:need(facades.asterion,"asterion buffer")
                            blob.withUnsafeBytes{(raw:UnsafeRawBufferPointer) in
                                for run in row.runs{for i in stride(from:run.lowerBound,to:run.upperBound,by:3){
                                    let indices=(0..<3).map{j in m.indexStride==2 ? Int(UInt16(littleEndian:raw.loadUnaligned(fromByteOffset:m.indexOffset+(i+j)*2,as:UInt16.self))) : Int(UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:m.indexOffset+(i+j)*4,as:UInt32.self)))}
                                    if indices.allSatisfy({raw[m.vertexOffset+$0*16+15]==10}){petalRuns[id,default:[]].insert(i)}
                                }}
                            }
                        }
                        for id in street.batches.flatMap(\.ids) {if let r=arc.streetCollider(id),targets.contains(try CityTileGrid.owner(r.x,r.z)){props.insert(id)}}
                        let rows=p.facadeRows.map{r -> [String:Any] in ["id":r.mesh.id,"start":r.start,"count":r.count,"runs":r.runs.map{[$0.lowerBound,$0.upperBound]},"offset":[r.offsetX,r.offsetZ],"inner":r.inner,"clipZ":r.clipZ]}
                        let b=f.sourceReadout.snapshot.pose.body,view=f.camera.view
                        records.append(["index":n,"tick":f.tick,"owner":f.palette.owner,"x":b.x,"z":b.z,"eye":[view.eye.x,view.eye.y,view.eye.z],"clip":view.glClip.map{[$0.x,$0.y,$0.z,$0.w]},"planes":view.planes,"facade":rows,"street":street.batches.flatMap(\.ids),"terrain":f.terrain.flatMap(\.rows).map(\.owner),"palette":f.palette.words,"physical":f.sourceReadout.physicsTileIDs])
                    }
                    return CityArchiveDigest.hex(d.d)
                }
                let hash=try need(value,"scene packet acceptance");try test(try s.withAsterionScene(f){_,_,_,_ in true}==nil && !s.presentationAvailable,"no repeat/permit")
                if compare && n<=9565{if extended{try test(shared[n]==hash,"shared packet mismatch \(n)");common+=1}else{shared[n]=hash}}
                frames+=1;last=f
            }
            try frame(run,0)
            for (i,row) in tape.rows.enumerated(){let n=i+1,c=row.command,prior=s.readout.snapshot
                touch.move(900,point:.init(x:100,y:c.throttle==0 ? 40:64),over:.gas);touch.move(901,point:.init(x:100,y:c.brake==0 ? 40:64),over:.brake)
                if c.steer != steer{if steer != 0{touch.end(902,terminal:.ended,point:point)};if c.steer != 0{try test(touch.begin(902,control:c.steer<0 ? .left:.right,point:point),"steer")};steer=c.steer}
                let step=try need(s.advance(at:1000+Double(n)*TickClock.stepSeconds,run:run),"actual advance")
                if step.committed==0{let f=try need(s.routeStopEvidence,"actual source refusal");try test(!extended && n==9566 && f.footprint?.missing==[110,111] && s.readout.snapshot==prior && s.activeRun==nil && handlers.currentLease()==nil,"baseline refusal");stopped=n;break}
                let b=step.readout.snapshot.pose.body,w=row.state;try test(step.committed==1 && step.discarded==0 && b.x==w.x && b.z==w.z && (try CityTileGrid.owner(b.x,b.z))==w.owner,"real committed source pose \(n)")
                try palette(CityAsterionSourcePalette.sample(snapshot:step.readout.snapshot,scope:scope),n)
                if n%60==0 || critical.contains(n) || extended && [110,111,112].contains(w.owner) && n%20==0{try frame(run,n)}else{try test(try s.observeSelectedOrbitalHost(run:run,width:986,height:455),"source observation");observed+=1}
            }
            if extended{let prior=s.readout.snapshot,recover=try s.recover(run:run),b=recover.snapshot.pose.body;try test(b.x==tape.recovery.x && b.z==tape.recovery.z && b.azimuth==tape.recovery.azimuth && recover.snapshot.ticks==prior.ticks && recover.snapshot.pose.s==prior.pose.s && s.activeRun==nil && handlers.currentLease()==nil,"actual Recover")
                if let last{try test(!s.acceptsAsterionSource(last),"old recover source accepted")};let next=try s.resume();try test(next != run && s.physicalOwnerForHost==owner,"same owner new run")
                try test(try s.openAsterionSource(run:next,terrain:composed.terrain,obstacles:obstacles,population:population,crestSupport:crest),"new source after Recover");try test(try need(s.advance(at:2000,run:next),"Recover callback").committed==0,"zero tick Recover");try frame(next,11923,false)
                try test(seenTerrain==[110,111,112] && seenFacade==[110,111,112] && !props.isEmpty && petalRuns.values.reduce(0,{$0+$1.count})>0 && common==shared.count,"new sector actual packet coverage")
                print("WEST147_VISUAL_SOURCE_PASS ticks=11922 newCenterPackets=\(newFrames) packets=\(frames) observations=\(observed) terrain=\(seenTerrain.sorted()) facades=\(seenFacade.sorted()) props=\(props.sorted()) petals=\(petalRuns.mapValues{$0.count}) commonPrefix=\(common) actualRecover=true physicalDisplay=false")
            }else{try test(stopped==9566 && s.readout.snapshot.ticks==9565,"old scope refusal");oldLast=last;print("WEST144_REAL_BASELINE_VISUAL_PASS ticks=9565 refused=9566 packets=\(frames) observations=\(observed)")}
            try s.retire();try test(s.readout.physicsHeightBytes==0 && !s.presentationAvailable,"retired stage")
        }
        try JSONSerialization.data(withJSONObject:records,options:[.sortedKeys,.withoutEscapingSlashes]).write(to:h)
        print("WEST147_PIXEL_FREE_PACKET_ORACLE_PASS paletteWords=\(paletteWords) samples=\(records.count) actualDisplay=false product144=true")
    }
}
