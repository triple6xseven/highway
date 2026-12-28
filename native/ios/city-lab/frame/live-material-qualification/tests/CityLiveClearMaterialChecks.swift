import Foundation

private struct Source:Decodable {
    struct Settings:Decodable {let quality,visibility:String,adaptive:Bool,factor:Double,reach,horizon,detail,fullMirror,shadowRange,playerShadow:Float}
    struct Row:Decodable {let tick,width,height:Int,dt:Double,reset:Bool,eye,clip:[Double],near:[Double]?,raw:[[Float]],sky:[Float],clock,tideTime:Double,allowed:Bool}
    struct Trace:Decodable {let name:String,start:CitySessionStart,commands:[PassAssistCommand],rows:[Row]}
    struct Probe:Decodable {let x,z:Double,expected:[Float],allowed:Bool,rawSubmerged:Double?}
    struct Boundary:Decodable {struct Before:Decodable{let x,z,time:Double,submerged:Float};let trace:String,before:Before,command:PassAssistCommand,tick:Int,x,z,time:Double,expected:[Float],allowed:Bool}
    struct FourTile:Decodable {
        struct Bound:Decodable {let region:[Int],latticeCount:Int,latticeMax,dxUpper,dzUpper,continuousUpper:Double,cap:Float,reefDepth,causticThreshold:Double,maskCounts:[Int]}
        struct Rejection:Decodable {let label:String,near:[Double],raw:[[Float]]}
        let bound:Bound,sampledRejected,extendedViews,extendedRejected,oldGridRefused:Int,extendedMax:Double,rejections:[Rejection]
    }
    let fourTile:FourTile?
    let pin,tree:String,sourceDigests:[String:String],settings:Settings,total,expanded,actualLampRows,legacyDifference,zeroDt,sameTick,gridRefused:Int,maximum,min,gridMax:Double,probes:[Probe],traces:[Trace],boundary:Boundary
}
private struct Counts {
    var words=0,bitExact=0,signZero=0,maxAbsolute:Float=0,nearZero=0,other=0
    @MainActor mutating func compare(_ got:[Float],_ want:[Float],_ label:String,tolerance:Float)throws {
        try CompositeFixture.require(got.count==want.count,label+" dimensions")
        for (a,b) in zip(got,want) {
            let d=abs(a-b);words+=1;maxAbsolute=max(maxAbsolute,d)
            if a.bitPattern==b.bitPattern{bitExact+=1}
            else if a==0&&b==0{signZero+=1}
            else if abs(a)<1e-7&&abs(b)<1e-7{nearZero+=1}
            else{other+=1}
            try CompositeFixture.require(a.isFinite&&d<=tolerance,"\(label) source uniform word \(a) vs \(b), error \(d)")
        }
    }
}
@main enum CityLiveClearMaterialChecks {
    @MainActor static func main(){do{try run()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor static func run()throws {
        let a=CommandLine.arguments
        try CompositeFixture.require(a.count==10,"source fixture arguments")
        let fixture=try CompositeFixture(args:a),archive=try CityTileArchive.load(from:URL(fileURLWithPath:a[1]))
        let sourceBytes=try Data(contentsOf:URL(fileURLWithPath:a[9]))
        let digest=try StockTerrainFixture.digest(sourceBytes)
        try CompositeFixture.require(["7047c03a17362ad37bb30ce98aebdccf4a77422bde8f41ad80f6f0a6cacb2c02","b0062f1443f6eec46116e150405ae6ea66ee69177a7bcb777a096be224e59096"].contains(digest),"exact canonical actual original source material tape SHA")
        let source=try JSONDecoder().decode(Source.self,from:sourceBytes),fourTile=source.fourTile != nil
        try CompositeFixture.require(fourTile==(digest=="b0062f1443f6eec46116e150405ae6ea66ee69177a7bcb777a096be224e59096"),"selected source fixture lane identity")
        let qualification:CityLiveClearMaterialQualification=fourTile ? .canonicalFourTileChase:.sampledChase
        let limit=fourTile ? CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged:CityStockTerrainUniforms.maximumClearHeliosChaseSubmerged
        try CompositeFixture.require(source.pin==CityTileGrid.sourceRevision&&source.tree==CityTileGrid.sourceTree&&source.sourceDigests.count==18&&source.sourceDigests["src/city/air.js"]=="40acf9c6a2b9cd34ff415e9428f16111c21d87f966b2014b853d906e2565b78e"&&source.sourceDigests["src/illumination.js"]=="a29105ca842915ce710538e60361d9fe6e3782816fb3ee040643149d132fce1f"&&source.sourceDigests["src/cars.js"]=="2d6b60722de347e592a389118e8d3ae48a3707bdce4400ebba9350f3f48b1f33","exact original source identity")
        let settings=source.settings
        try CompositeFixture.require(settings.quality=="eco"&&settings.visibility=="auto" && !settings.adaptive && settings.factor==0.08&&settings.reach==Float(292+172*0.08)&&settings.horizon==Float(660.04)&&settings.detail==0&&settings.fullMirror==0&&settings.shadowRange==38&&settings.playerShadow==0,"actual original mobile fixed Eco graphics/visibility settings")
        let cache=fixture.binder.worldCache,window=try CompositeFixture.need(cache.admit(CityTileGrid.scopeIDs,lease:fixture.lease),"source world window")
        let world:CityChaseWorld
        #if canImport(CryptoKit)
        world=try CityChaseWorld.open(archive:archive,cache:cache,window:window)
        #else
        world=try CityChaseWorld.openForHost(archive:archive,cache:cache,window:window,digest:StockTerrainFixture.digest)
        #endif
        var raw=Counts(),palette=Counts(),grid=Counts(),views=0,steps=0,expanded=0,negative=0,zeroDt=0,sameTick=0,gridRefused=0,actualLampRows=0,sampledRejected=0,gridSampledRejected=0,gridABI=0,extendedViews=0
        let base=source.traces[0].rows[0].raw
        for probe in source.probes {
            let words=try CityLiveClearMaterialOwner.paletteForHost(x:probe.x,z:probe.z)
            try grid.compare(words,probe.expected,"source region lattice",tolerance:0)
            let allowed=words[12]<=limit
            try CompositeFixture.require(allowed==probe.allowed,"exact source material band")
            if !allowed{gridRefused+=1}
            if words[12]>CityStockTerrainUniforms.maximumClearHeliosChaseSubmerged{gridSampledRejected+=1}
            if fourTile {
                try CompositeFixture.require(probe.rawSubmerged.map{Float($0)==words[12]}==true&&words[13]==0&&allowed,"original raw lattice Float32 and zero reef depth")
                // Numeric source-field ABI witness, not a fabricated live
                // car/pose capability at the lattice point.
                var candidate=base
                for (i,j) in [(1,0),(2,3),(3,6),(5,9)]{candidate[i]=Array(words[j..<j+3])+[0]}
                candidate[12][2]=words[12];candidate[12][3]=words[13];candidate[13][2]=words[14]
                let uniform=try CityStockTerrainUniforms.clearHeliosFourTileChase(candidate,sourceX:probe.x,sourceZ:probe.z)
                try CompositeFixture.require(uniform.vectors==candidate.map{SIMD4<Float>($0)},"source region exact stock ABI words, no clamp");gridABI+=1
            }
        }
        for (x,z) in [(120.0,0.0),((-120.0).nextDown,0),(0,240),(0,-Double.leastNonzeroMagnitude),(2160.0,120),(.nan,127)] {
            do{_=try CityLiveClearMaterialOwner.paletteForHost(x:x,z:z);throw CompositeFixture.Failure("arbitrary out-of-scope palette admitted")}
            catch CityLiveClearMaterialError.unsupportedRegion{negative+=1}
        }
        try CompositeFixture.require(gridRefused==source.gridRefused&&source.gridMax>source.maximum&&grid.words==source.probes.count*16&&gridSampledRejected==1528,"full original region spectrum and explicit unsupported points")
        if let scope=source.fourTile {
            let b=scope.bound
            try CompositeFixture.require(b.region==[-120,120,0,240]&&b.latticeCount==6400&&b.latticeMax==source.gridMax&&b.latticeMax<0.089&&b.dxUpper==0.0051&&b.dzUpper==0.0058&&b.continuousUpper==0.1217&&b.cap==limit&&limit==0.122&&Double(limit)>b.continuousUpper&&Double(limit)<b.causticThreshold&&b.reefDepth==0&&b.maskCounts==[1,4,3]&&scope.oldGridRefused==1528&&gridABI==6425&&gridRefused==0,"exact conservative continuous original source proof and full canonical lattice ABI admission")
            func reject(_ row:[[Float]],_ x:Double,_ z:Double,_ reason:String,_ error:CityStockTerrainError = .unsupported)throws {
                do{_=try CityStockTerrainUniforms.clearHeliosFourTileChase(row,sourceX:x,sourceZ:z);throw CompositeFixture.Failure("invalid four tile material admitted: "+reason)}
                catch let e as CityStockTerrainError where e==error{negative+=1}
            }
            try CompositeFixture.require(scope.rejections.map(\.label)==["rain","mist","abyss","outside","high"],"actual original source quality/climate/reef/region controls")
            for r in scope.rejections{try reject(r.raw,r.near[0],r.near[1],r.label)}
            // Source weather/abyss at canonical coordinates also cannot
            // sneak in through a region rejection. No fixture invention.
            let abyss=scope.rejections[2].raw;try reject(abyss,0,0,"source actual abyss with forged in-sector position")
            for (x,z) in [(120.0,0.0),((-120.0).nextDown,0),(0,240),(0,-Double.leastNonzeroMagnitude),(2160.0,120),(.nan,127)]{try reject(base,x,z,"outside canonical region")}
            for (i,j,v) in [(12,2,limit.nextUp),(12,2,Float(0.15).nextDown),(12,2,Float(0.15).nextUp),(12,2,-Float.leastNonzeroMagnitude),(12,3,Float.leastNonzeroMagnitude),(10,0,Float.leastNonzeroMagnitude),(10,3,0.1),(11,0,0.01),(13,3,1),(14,0,1),(14,1,1),(14,2,1),(14,3,116),(15,0,1),(15,1,1),(4,0,0.1),(8,3,0.1),(9,2,1),(7,0,0.6),(13,0,380),(13,1,780)] {
                var bad=base;bad[i][j]=v;try reject(bad,0,0,"outside original source stock ABI")
            }
            var malformed=base;malformed[12][2] = .nan;try reject(malformed,0,0,"nonfinite",.uniform)
            malformed=base;malformed.removeLast();try reject(malformed,0,0,"short ABI",.uniform)
            var edge=base;edge[12][2]=limit
            try CompositeFixture.require(try CityStockTerrainUniforms.clearHeliosFourTileChase(edge,sourceX:0,sourceZ:0).vectors[12].z==limit,"exact outward envelope Float32, no clamping")
            edge[12][2]=CityStockTerrainUniforms.maximumClearHeliosChaseSubmerged
            try CompositeFixture.require(try CityStockTerrainUniforms.clearHeliosFourTileChase(edge,sourceX:0,sourceZ:0).vectors==CityStockTerrainUniforms.clearHeliosChase(edge).vectors,"original named lane boundary unchanged")
            edge[12][2]=0.01
            try CompositeFixture.require(try CityStockTerrainUniforms.clearHeliosFourTileChase(edge,sourceX:0,sourceZ:0).vectors==CityStockTerrainUniforms(edge).vectors,"legacy .01 unchanged")
        }
        for trace in source.traces {
            let session=try CityVehicleSession(archive:archive,start:trace.start,referenceTrig:.node24LinuxX64),lease=session.lease
            let binding=try CityVehiclePoseBinding(session:session,lease:lease),camera=try CityChaseCamera(binding:binding,world:world)
            let shared=CitySharedChaseViewOwner(camera:camera,vehicle:binding,replay:fixture.replay),material=CityLiveClearMaterialOwner(shared:shared,qualification:qualification)
            let sampled=CityLiveClearMaterialOwner(shared:shared)
            let foreignMaterial=CityLiveClearMaterialOwner(shared:shared),foreignShared=CitySharedChaseViewOwner(camera:camera,vehicle:binding,replay:fixture.replay)
            var previous:CityLiveClearMaterialFrame?,previousTick:Int?,previousView:CitySharedChaseView?
            func frame(_ w:Int,_ h:Int,_ dt:Double,_ reset:Bool)throws->(CitySharedChaseView,CityChaseFrame,CityVisualReplayPlan) {
                let frozen=session.snapshot,b=frozen.pose.body
                var samples=0
                let cameraFrame=try CompositeFixture.need(camera.sample(displaySeconds:dt,resetView:reset,width:w,height:h){d,r in
                    samples+=1;return try binding.sample(frozen,lease:lease,displaySeconds:d,resetView:r)
                },"actual live camera sample")
                let p=CityFramePose(tick:UInt64(frozen.ticks),x:b.x,y:b.altitude,z:b.z,heading:b.azimuth)
                let empty=try CompositeFixture.need(fixture.binder.frame(window:window,generation:fixture.replay.generation,pose:p,visibleProjectedPixels:[:]),"native physical frame")
                let visible=Dictionary(uniqueKeysWithValues:empty.physicalPalms.map{($0.id,100.0)})
                let visual=try CompositeFixture.need(fixture.binder.frame(window:window,generation:fixture.replay.generation,pose:p,visibleProjectedPixels:visible),"immutable actual frame")
                let plan=try CompositeFixture.need(fixture.replay.plan(frame:visual,sample:.init(tick:p.tick,time:frozen.pose.time,hits:[:],reducedMotion:true)),"current authentic visual plan")
                let view=try CompositeFixture.need(shared.admit(frame:cameraFrame,plan:plan,width:w,height:h),"real current joined Chase")
                try CompositeFixture.require(samples==1&&session.snapshot==frozen,"one real presentation sample, no physical mutation")
                return (view,cameraFrame,plan)
            }
            for row in trace.rows {
                while session.snapshot.ticks<row.tick{_=try session.step(trace.commands[session.snapshot.ticks],lease:lease);steps+=1}
                let frozen=session.snapshot,beforeClock=material.sourceClock
                if fourTile {
                    let near=try CompositeFixture.need(row.near,"actual original committed source region coordinate")
                    try CompositeFixture.require(near.count==2&&abs(frozen.pose.body.x-near[0])<1e-10&&abs(frozen.pose.body.z-near[1])<1e-10,"uninterrupted committed source trajectory coordinates")
                }
                let (view,cameraFrame,plan)=try frame(row.width,row.height,row.dt,row.reset)
                if previousTick==row.tick{sameTick+=1};previousTick=row.tick;if row.dt==0{zeroDt+=1}
                if views==0 {
                    do{_=try material.sample(view:view,displaySeconds:.nan);throw CompositeFixture.Failure("invalid display dt admitted")}
                    catch CityLiveClearMaterialError.invalidSample{negative+=1}
                    do{_=try material.sample(view:view,displaySeconds:0.01);throw CompositeFixture.Failure("nonzero initial dt admitted")}
                    catch CityLiveClearMaterialError.invalidSample{negative+=1}
                    let foreign=try CompositeFixture.need(foreignShared.admit(frame:cameraFrame,plan:plan,width:row.width,height:row.height),"foreign actual shared owner")
                    try CompositeFixture.require(try material.sample(view:foreign,displaySeconds:0)==nil && material.sourceClock==0,"foreign shared capability cannot consume clock")
                    try CompositeFixture.require(try material.sample(view:foreign,displaySeconds:.nan)==nil&&material.sourceClock==0,"stale malformed dt cannot fail a current owner")
                    var borrowedShared:CitySharedChaseViewOwner?=CitySharedChaseViewOwner(camera:camera,vehicle:binding,replay:fixture.replay)
                    weak var weakShared=borrowedShared
                    let borrowedMaterial=CityLiveClearMaterialOwner(shared:borrowedShared!)
                    let borrowedView=try CompositeFixture.need(borrowedShared!.admit(frame:cameraFrame,plan:plan,width:row.width,height:row.height),"current borrowed source view")
                    let copied=try CompositeFixture.need(borrowedMaterial.sample(view:borrowedView,displaySeconds:0),"borrowed material receipt")
                    borrowedShared=nil
                    try CompositeFixture.require(weakShared==nil&&borrowedMaterial.sourceClock==0,"material owner must not retain retired shared view owner")
                    try CompositeFixture.require(try borrowedMaterial.withAccepted(copied){_ in true}==nil&&borrowedMaterial.sample(view:borrowedView,displaySeconds:0)==nil&&borrowedMaterial.sourceClock==0,"lost shared owner cannot read/advance retained receipt")
                    negative+=4
                }
                let result=try CompositeFixture.need(material.sample(view:view,displaySeconds:row.dt),"genuine current source material")
                views+=1
                try CompositeFixture.require(row.allowed&&result.qualification==qualification&&result.viewID==view.id&&result.tick==row.tick&&result.sky.eye==view.eye&&session.snapshot==frozen,"current accepted real source material and no physics mutation")
                let logicalClock=beforeClock+row.dt
                try CompositeFixture.require(result.sourceClock==row.clock&&result.sourceClock==logicalClock&&abs(result.sourceTideTime-row.tideTime)<2e-12&&material.sourceClock==logicalClock,"original fresh display clock/physics tide, independent of GPU cadence")
                let got=result.rawUniform
                try CompositeFixture.require(got.count==16&&got.allSatisfy{$0.count==4}&&result.uniform.vectors.count*MemoryLayout<SIMD4<Float>>.stride==CityStockTerrainUniforms.byteCount,"actual 256B uniform ABI")
                try raw.compare(got.flatMap{$0},row.raw.flatMap{$0},"\(trace.name)/\(row.tick) source material",tolerance:2e-15)
                let sky=result.sky,words=[sky.zenith.x,sky.zenith.y,sky.zenith.z,sky.haze.x,sky.haze.y,sky.haze.z,sky.accent.x,sky.accent.y,sky.accent.z,sky.groundTint.x,sky.groundTint.y,sky.groundTint.z,sky.submerged,sky.abyss,sky.twilight,sky.magic]
                try palette.compare(words,row.sky,"source actual sky inputs",tolerance:0)
                try CompositeFixture.require(got[0]==[view.eye.x,view.eye.y,view.eye.z,0]&&got[9]==[Float(cameraFrame.pose.braking),0,0,0]&&got[10]==[0,0,0,0]&&got[11]==[0,0,0,0]&&got[13]==[settings.reach,settings.horizon,sky.twilight,0]&&got[14]==[0,0,0,38]&&got[15]==[0,0,0,0],"actual joined camera/current brake/fixed clear source settings")
                try CompositeFixture.require(got[6][0] != 1000&&got[6][1] != 1000&&got[7]==[0.64,10.6,0,0],"genuine original ZXC lamp anchor, not previous remote fake fixture");actualLampRows+=1
                if fourTile {
                    if trace.name.hasPrefix("east-seam-four-tile/"){extendedViews+=1}
                    if got[12][2]>CityStockTerrainUniforms.maximumClearHeliosChaseSubmerged {
                        do{_=try sampled.sample(view:view,displaySeconds:row.dt);throw CompositeFixture.Failure("default sampled live lane implicitly expanded")}
                        catch CityLiveClearMaterialError.unsupportedMaterial{sampledRejected+=1}
                        do{_=try CityStockTerrainUniforms.clearHeliosChase(got);throw CompositeFixture.Failure("historical named shader lane implicitly expanded")}
                        catch CityStockTerrainError.unsupported{negative+=1}
                    }else{
                        let old=try CompositeFixture.need(sampled.sample(view:view,displaySeconds:row.dt),"previous exact sampled live lane")
                        try CompositeFixture.require(old.rawUniform==got&&old.qualification == .sampledChase,"unchanged historical named sampled material words")
                    }
                    try CompositeFixture.require(sampled.sourceClock==logicalClock&&session.snapshot==frozen,"old sampled owner has independent identical presentation clock, no physics writes")
                }
                if got[12][2]>0.01 {
                    do{_=try CityStockTerrainUniforms(got);throw CompositeFixture.Failure("legacy material implicitly expanded")}
                    catch CityStockTerrainError.unsupported{expanded+=1}
                }
                for _ in 0..<2 {try CompositeFixture.require(try material.withAccepted(result){$0.id==result.id}==true&&material.sourceClock==logicalClock,"repeated material read is not a source sample")}
                do{_=try material.sample(view:view,displaySeconds:row.dt);throw CompositeFixture.Failure("duplicate source material tick advanced")}
                catch CityLiveClearMaterialError.duplicateSample{negative+=1}
                try CompositeFixture.require(material.sourceClock==logicalClock,"duplicate did not advance clock")
                try CompositeFixture.require(try foreignMaterial.withAccepted(result){_ in true}==nil,"foreign material owner cannot mint or read receipt");negative+=1
                if let previous,let previousView {
                    try CompositeFixture.require(try material.withAccepted(previous){_ in true}==nil,"stale source material receipt")
                    try CompositeFixture.require(try material.sample(view:previousView,displaySeconds:row.dt)==nil&&material.sourceClock==logicalClock,"stale view no material clock advance")
                    try CompositeFixture.require(try material.withAccepted(result){_ in true}==true,"stale callback cannot invalidate genuine current material");negative+=3
                }
                if views==1 {
                    var copy=result.rawUniform;copy[0][0]+=1
                    try CompositeFixture.require(copy != result.rawUniform&&result.uniform.vectors[0].x==view.eye.x,"copied uniform cannot mutate accepted source")
                    material.invalidateFrame();try CompositeFixture.require(try material.withAccepted(result){_ in true}==nil&&material.sourceClock==logicalClock,"same-tick invalidation does not reset source clock")
                    negative+=1
                }
                previous=result;previousView=view
            }
            if trace.name==source.boundary.trace {
                // A genuine original accepted next physical tick crosses
                // the material limit without any actual source wall/street
                // contact; never roll back the committed physics or clamp.
                let witness=source.boundary,old=try CompositeFixture.need(previous,"last permitted real material")
                try CompositeFixture.require(session.snapshot.ticks==witness.tick-1&&abs(session.snapshot.pose.body.x-witness.before.x)<1e-10&&abs(session.snapshot.pose.body.z-witness.before.z)<1e-10&&old.sky.submerged==witness.before.submerged,"actual source last permitted position and max word")
                _=try session.step(witness.command,lease:lease);let frozen=session.snapshot,clock=material.sourceClock,dt=1.0/120
                try CompositeFixture.require(frozen.ticks==witness.tick&&abs(frozen.pose.body.x-witness.x)<1e-10&&abs(frozen.pose.body.z-witness.z)<1e-10&&abs(frozen.pose.time-witness.time)<1e-12,"actual source next committed physical state beyond material band")
                let (view,_,_)=try frame(896,414,dt,false)
                if fourTile {
                    let accepted=try CompositeFixture.need(material.sample(view:view,displaySeconds:dt),"new explicit lane admits actual first former boundary tick")
                    try CompositeFixture.require(accepted.qualification == .canonicalFourTileChase&&accepted.sky.submerged==witness.expected[12]&&accepted.tick==witness.tick&&accepted.rawUniform[12][2]==witness.expected[12]&&(try material.withAccepted(accepted){_ in true})==true,"real tick401 source material remains live without clamp")
                    do{_=try sampled.sample(view:view,displaySeconds:dt);throw CompositeFixture.Failure("default sampled owner admitted old boundary")}
                    catch CityLiveClearMaterialError.unsupportedMaterial{negative+=1}
                }else {
                    do{_=try material.sample(view:view,displaySeconds:dt);throw CompositeFixture.Failure("actual unsupported source material presented")}
                    catch CityLiveClearMaterialError.unsupportedMaterial{negative+=1}
                }
                var boundaryWords=Counts();try boundaryWords.compare(CityLiveClearMaterialOwner.paletteForHost(x:frozen.pose.body.x,z:frozen.pose.body.z),witness.expected,"actual committed source boundary palette",tolerance:0)
                try CompositeFixture.require(boundaryWords.bitExact==16,"actual source boundary palette exact")
                try CompositeFixture.require(witness.expected[12]>CityStockTerrainUniforms.maximumClearHeliosChaseSubmerged && witness.allowed==fourTile && session.snapshot==frozen&&material.sourceClock==clock+dt,"unsupported material only consumes genuine display interval, no physical rollback")
                do{_=try material.sample(view:view,displaySeconds:dt);throw CompositeFixture.Failure("repeated refused sample consumed clock")}
                catch CityLiveClearMaterialError.duplicateSample{negative+=1}
                try CompositeFixture.require(material.sourceClock==clock+dt&&(try material.withAccepted(old){_ in true})==nil,"refused sample retires any prior uniform, duplicate no clock change")
            }
            if let previous {let time=material.sourceClock;material.invalidateFrame();try CompositeFixture.require(try material.withAccepted(previous){_ in true}==nil&&material.sourceClock==time,"explicit stage invalidation retains actual presentation clock");negative+=1;material.retire();do{_=try material.sample(view:previousView!,displaySeconds:0);throw CompositeFixture.Failure("retired material owner resumed")}catch CityLiveClearMaterialError.retired{negative+=1}}
            sampled.retire();try camera.retire()
        }
        try CompositeFixture.require(views==source.total&&expanded==source.expanded&&views==source.actualLampRows&&views==source.legacyDifference&&actualLampRows==views&&zeroDt==source.zeroDt&&sameTick==source.sameTick,"all original live material source view/clock/real lamp receipts")
        try CompositeFixture.require(raw.other==0&&raw.maxAbsolute<=2e-15&&raw.bitExact+raw.signZero+raw.nearZero==raw.words&&palette.bitExact==palette.words&&grid.bitExact==grid.words,"source exact Float32 uniform; only original axis near-zero arithmetic differences permitted")
        if let scope=source.fourTile {
            try CompositeFixture.require(sampledRejected==scope.sampledRejected&&extendedViews==scope.extendedViews&&scope.sampledRejected==723&&extendedViews==2025&&source.total==4737&&source.expanded==1115&&steps==12861&&scope.extendedRejected==723&&source.maximum==scope.extendedMax,"all uninterrupted original extended source tick material, old lane still refuses exact same 723 rows")
            print("CITY_FOUR_TILE_CLEAR_BOUND_HOST_PASS lattice=\(gridABI) oldGridRefused=\(gridSampledRejected) originalExtendedViews=\(extendedViews) sampledRefused=\(sampledRejected) continuousUpper=\(scope.bound.continuousUpper) cap=\(limit) actualFormerBoundaryTick=\(source.boundary.tick) actualSourceNegatives=\(scope.rejections.count)")
        }
        print("\(fourTile ? "CITY_FOUR_TILE_CLEAR_MATERIAL_HOST_PASS":"CITY_LIVE_CLEAR_MATERIAL_HOST_PASS") views=\(views) sourceSteps=\(steps) expanded=\(expanded) actualLampRows=\(actualLampRows) zeroDt=\(zeroDt) sameTick=\(sameTick) rawWords=\(raw.words) bitExact=\(raw.bitExact) signedZero=\(raw.signZero) nearZero=\(raw.nearZero) other=\(raw.other) maxRaw=\(raw.maxAbsolute) skyWords=\(palette.words) skyBitExact=\(palette.bitExact) maxSky=\(palette.maxAbsolute) gridWords=\(grid.words) gridBitExact=\(grid.bitExact) maxGrid=\(grid.maxAbsolute) gridRefused=\(gridRefused) materialBoundary=\(source.boundary.tick) negatives=\(negative); no GPU/app/sky draw claim")
    }
}
