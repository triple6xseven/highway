import Foundation
@main @MainActor enum OrchardProductHostChecks {
    enum Fault:Error{case failed(String)}
    static func require(_ yes:@autoclosure ()throws->Bool,_ message:String)throws{if try !yes(){throw Fault.failed(message)}}
    static func refusal(_ block:()throws->Void,_ message:String)throws {var declined=false;do{try block()}catch{declined=true};try require(declined,message)}
    static func main()throws {
        let sha=String(repeating:"a",count:40),build=NativeEditionBuild(version:"0.1.38",build:"69",canyonSource:sha,citySource:sha)!
        let off=NativeModeSwitchOwner(),on=NativeModeSwitchOwner()
        var before=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:true,foxfireResourcesReady:true,pearlResourcesReady:true,violetResourcesReady:true)
        var after=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:true,foxfireResourcesReady:true,pearlResourcesReady:true,violetResourcesReady:true,orchardResourcesReady:true)
        try require(before.publish(eligible:true,owner:off) && after.publish(eligible:true,owner:on),"menu publish")
        let a=before.current(eligible:true,owner:off)!,b=after.current(eligible:true,owner:on)!,down=try NativeSoloPassChoice(index:5,layout:1,direction:1),up=try NativeSoloPassChoice(index:5,layout:1,direction:-1)
        try require(a.offers.count+4==b.offers.count && a.offers.allSatisfy{b.offers[$0.key]==$0.value},"preserve all prior offers exactly")
        try require(a.offers[.downhill(down)]==nil && b.offers[.downhill(down)] == .restrictedOrchardPractice && b.offers[.downhill(up)]==nil,"qualified exact forward menu")
        for objective in NativeSoloObjective.allCases {
            let choice=NativeSoloChoice.mountainTrials(down,objective)
            try require(a.offers[choice]==nil && b.offers[choice] == .restrictedMountainTrial && b.offers[.mountainTrials(up,objective)]==nil,"objective gate")
            try require(OriginalNativeMenuPolicy.exactOffer(choice,b)==choice && OriginalNativeMenuPolicy.exactOffer(choice,a)==nil,"actual menu policy")
        }
        try require(OriginalNativeMenuPolicy.exactOffer(.downhill(down),b) == .downhill(down),"actual quick offer")
        let gate=NativeSoloLaunchGate(owner:after.ownerID,currentSnapshot:{after.current(eligible:true,owner:on)},admit:{req in
            let result=after.admit(req,eligible:true,owner:on)
            guard result.count==1,case .prepare(let lease)=result[0],let p=NativeDownhillPreparation(lease:lease,request:req),p.route == .orchard,p.objective == .attack else{return .refused};return .acceptedForPreparation
        })
        try require(gate.present()==b && (try gate.request(.mountainTrials(down,.attack),from:b)) == .acceptedForPreparation,"actual existing exact preparation")
        try refusal({_=try gate.request(.downhill(down),from:b)},"stale route resubmission")
        let binding=try ZxcSportTouchBinding(practiceRoute:.orchard,objective:.attack)
        let config=try GroundedZxcSportLab.configuration(objective:.attack),route=try OrchardPassRoute(mode:config.drivetrainMode)
        guard binding.attachForHostTest() != nil else{throw Fault.failed("actual attachment")};binding.foregrounded();binding.focusGained()
        let grid=binding.snapshot,packet=try OrchardRuntimePacket.make(state:grid,route:route)
        try require(grid.phase == .paused && packet.committedTick==0 && packet.station==0 && packet.time==0 && packet.routeIndex==5,"actual initial grid accepted")
        let rendered=try OrchardRollingRoad.build(packet:packet,route:route);try require(rendered.vertices.count==3374 && rendered.indices.count==18720,"actual initial road")
        let wire=try JSONSerialization.jsonObject(with:JSONEncoder().encode(packet)) as! [String:Any]
        for (key,value) in [("airborne",true as Any),("backing",true as Any),("routeIndex",4 as Any),("lateral",1.0 as Any),("brake",0.1 as Any)] {
            var altered=wire;altered[key]=value
            let bad=try JSONDecoder().decode(OrchardRuntimePacket.self,from:JSONSerialization.data(withJSONObject:altered));try refusal({try OrchardRuntimePacket.validate(bad,route:route)},"tampered grid "+key)
        }
        let violet=try ZxcSportTouchBinding(practiceRoute:.violet,objective:.attack);try refusal({_=try OrchardRuntimePacket.make(state:violet.snapshot,route:route)},"wrong route packet")
        binding.leave();violet.leave();print("ORCHARD_PRODUCT_HOST_MENU_GRID_PASS",a.offers.count,b.offers.count,"five packet negatives; actual preparation")
    }
}
