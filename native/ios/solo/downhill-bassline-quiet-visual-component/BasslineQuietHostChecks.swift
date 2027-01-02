import Foundation
@main @MainActor enum BasslineQuietHostChecks {
    enum Fault:Error{case refused(String)}
    static func require(_ yes:@autoclosure ()throws->Bool,_ message:String)throws{if try !yes(){throw Fault.refused(message)}}
    static func refuses(_ f:()throws->Void,_ label:String)throws{var fail=false;do{try f()}catch{fail=true};try require(fail,label)}
    static func scope()throws {
        let owner=NativeModeSwitchOwner(),build=NativeEditionBuild(version:"0.1.40",build:"71",canyonSource:String(repeating:"a",count:40),citySource:String(repeating:"a",count:40))!;var menu=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:true,foxfireResourcesReady:true,pearlResourcesReady:true,violetResourcesReady:true,orchardResourcesReady:true,emberResourcesReady:true,auroraResourcesReady:true,saltglassResourcesReady:true,kestrelResourcesReady:true,vesperResourcesReady:true,sunlineResourcesReady:true,lanternRestResourcesReady:true,blackSunResourcesReady:true);try require(menu.publish(eligible:true,owner:owner),"actual existing menu");let s=menu.current(eligible:true,owner:owner)!,p=try NativeSoloPassChoice(index:16,layout:2,direction:1)
        try require(s.offers.count==59 && !NativeSoloLaunchSnapshot.supportsMountainTrialRoute(16),"Bassline no offer even selected private mechanics")
        for c in [NativeSoloChoice.downhill(p)]+NativeSoloObjective.allCases.map({.mountainTrials(p,$0)}){try require(OriginalNativeMenuPolicy.exactOffer(c,s)==nil,"no public Bassline menu authority")}
        let q=BasslineQuietVisualResources.QuietContext();try require(q.spectralBands.count==16&&q.spectralBands.allSatisfy{$0==0}&&q.energy == .zero&&q.phase == .zero&&q.accent == .zero&&q.bass==0&&q.pulse==0&&q.level==0 && !q.actualAudio && !q.defaultSoundfieldVisible,"immutable quiet visual context")
        print("BASSLINE_PRIVATE_QUIET_SCOPE_PASS oldOffers=59 basslineOffers=0 zeroVisualInputs=true actualAudio=false noUIKit=true")
    }
    static func resources(_ root:URL,_ out:URL)throws {
        let asset=try BasslineQuietVisualResources.load(root:root),c=asset.counts,src=asset.layers;let cfg=try GroundedZxcSportLab.configuration(),r=try BasslinePassRoute(mode:cfg.drivetrainMode)
        try require(c.sections==20&&c.bodyVertices==108424&&c.bodyTriangles==104340&&c.bodyTagged==72720&&c.halos==64&&c.farVertices==819&&c.farTriangles==990&&c.farAnchors==12&&c.farNonzeroFold==144&&c.sceneSpans==123&&c.auxiliaryPacks==12&&c.auxiliarySpans==53,"actual resource counts")
        var owner=BasslineQuietVisualResources.CityPlacementOwner(),numeric=0,comparisons=0,maxDelta=0.0,visible=0
        func same(_ a:[Double],_ b:[Double])throws{try require(a.count==b.count,"array shape");for (x,y) in zip(a,b){let d=abs(x-y);maxDelta=max(maxDelta,d);numeric+=1;try require(d<1e-8,"original city matrix \(d)")}}
        for view in src.city.sourceViews {let p=try r.point(at:view.station,lateral:0),actual=try owner.update(data:src.city,route:r,eye:SIMD3(p.x,p.y,p.z),detail:view.detail);try require(actual.count==view.observed.count,"original city site count")
            for (a,e) in zip(actual,view.observed){try require(a.index==e.i&&a.id==e.id&&a.lod==e.lod&&a.cycle==e.cycle&&a.visible==e.visible,"actual source city visibility/LOD hysteresis \(view.station) / \(e.i)");try same(a.world,e.worldAnchor);if let m=a.model,let n=e.matrix{try same(m,n);visible+=1}else{try require(a.model==nil&&e.matrix==nil,"hidden source model")};comparisons+=1}
        }
        var atelierRows=0,atelierInstances=0,atelierWords=0;for v in src.kinetic.sourceInstanceViews {let p=try r.point(at:v.station,lateral:0),actual=try BasslineQuietVisualResources.atelier(data:src.kinetic,route:r,eye:SIMD3(p.x,p.y,p.z),detail:v.detail);for e in v.rows{guard let a=actual[e.kind]else{throw Fault.refused("atelier source kind")};try require(a.count==e.instances&&a==e.expected,"exact original quiet atelier Float32 seat/basis \(v.station) / \(e.kind)");atelierRows+=1;atelierInstances+=a.count;atelierWords+=a.count*6}}
        for p in ["BasslineFullScenery.bin","BasslineVisualLayers.json","BasslineMeters.bin","BasslineDistrict-0-0.bin"] {
            let dest=out.appendingPathComponent("bad-"+p);try FileManager.default.createDirectory(at:dest,withIntermediateDirectories:false);defer{try? FileManager.default.removeItem(at:dest)};for f in try FileManager.default.contentsOfDirectory(at:root,includingPropertiesForKeys:nil){let t=dest.appendingPathComponent(f.lastPathComponent);if f.lastPathComponent==p{var d=try Data(contentsOf:f);d[d.count/2]^=1;try d.write(to:t)}else{try FileManager.default.createSymbolicLink(at:t,withDestinationURL:f)}};try refuses({_=try BasslineQuietVisualResources.load(root:dest)},"corrupted exact source visual resource \(p)")
        }
        print("BASSLINE_ACTUAL_QUIET_SOURCE_RESOURCES_PASS body=\(c.bodyVertices)/\(c.bodyTriangles) tagged=\(c.bodyTagged)/\(c.bodyTagKinds) halo=\(c.halos) far=\(c.farVertices)/\(c.farTriangles) typedTagKinds=\(c.farTagKinds) folded=\(c.farNonzeroFold) sceneSpans=\(c.sceneSpans) aux=\(c.auxiliaryPacks)/\(c.auxiliarySpans) auxVertices=\(c.auxiliaryVertices)/\(c.auxiliaryTriangles) noRidge=true corruptRefusals=4 actualAudio=false")
        print("BASSLINE_ACTUAL_ORIGINAL_CITY_ATELIER_QUIET_PLACEMENT_PASS cityViews=6 sites=\(comparisons) visible=\(visible) numeric=\(numeric) max=\(maxDelta) atelierViews=5 kinds=\(atelierRows) instances=\(atelierInstances) exactFloatWords=\(atelierWords) noAudio=true noGPU=true")
        let receipt=try JSONEncoder().encode(c);try receipt.write(to:out.appendingPathComponent("RESOURCE-COUNTS.json"))
    }
    static func refusedFlight(_ root:URL)throws {
        let d=try JSONDecoder().decode(BasslineProductChecks.Drive.self,from:Data(contentsOf:root.appendingPathComponent("high-speed-ramp-air.json"))),c=try GroundedZxcSportLab.configuration(),r=try BasslinePassRoute(mode:c.drivetrainMode);var ride=try GroundedBasslineRide(vehicleID:31,configuration:c)
        for i in 0..<2531{let q=ride.step(d.steps[i].command);try require(q.disposition == .advanced && q.committedTick==i+1,"actual native grounded prefix \(i+1)")}
        let before=ride.snapshot,p=try BasslineQuietRuntimePacket.make(ride:ride,route:r),q=ride.step(d.steps[2531].command);try require(d.steps[2531].expected.crest.airborne && q.disposition == .unsupportedTakeoff && q.committedTick==2531 && ride.snapshot==before && (try BasslineQuietRuntimePacket.make(ride:ride,route:r))==p,"authored ramp first true departure must remain atomic refusal")
        print("BASSLINE_ACTUAL_SOURCE_FLIGHT_REFUSAL attempted=2532 committed=2531 unchangedQuietPacket=true noFlightAuthority=true")
    }
    static func main()throws {let a=CommandLine.arguments,d=URL(fileURLWithPath:a[1]),s=URL(fileURLWithPath:a[2]),out=URL(fileURLWithPath:a[3]);try scope();try resources(d.appendingPathComponent("scene"),out);try BasslineProductChecks.ribbon(d.appendingPathComponent("scene"),out);try BasslineProductChecks.extended(d);try BasslineProductChecks.binding(s);try refusedFlight(d)}
}
