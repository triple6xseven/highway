import Foundation
/// Verify existing layout1 entry remains available while new layout2 private
/// Practice selectors cannot accidentally become Trial/PB authority.
@main enum ScopeChecks {
    struct Fault:Error,CustomStringConvertible {let description:String}
    static func require(_ yes:@autoclosure ()throws->Bool,_ name:String)throws{if try !yes(){throw Fault(description:name)}}
    static func accepts(_ body:()throws->Void)->Bool {do{try body();return true}catch{return false}}
    static func main()throws{
        let rules=GroundedPassConfiguration.ruleset
        let practice=try GroundedPassConfiguration(handling:"sport",ruleset:rules,scope:"standalone-pass",stock:true,practice:true,resolvedRailHistory:true)
        let trial=try GroundedPassConfiguration(handling:"sport",ruleset:rules,scope:"standalone-pass",stock:true,practice:false,resolvedRailHistory:true)
        func ride(_ route:NativeDownhillPracticeRoute,_ cfg:GroundedPassConfiguration,_ objective:NativeSoloObjective)throws->NativeGroundedPracticeRide{
            try .init(route,vehicleID:31,configuration:cfg,allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform,objective:objective)
        }
        let old=try NativeDownhillPracticeRoute(index:6,layout:1,direction:1),oldPractice=try ride(old,practice,.practice),oldTrial=try ride(old,trial,.attack)
        _=try NativePracticePBOwner(route:old,initial:oldPractice.snapshot)
        _=try NativeDownhillTrialRun(route:old,objective:.attack,initial:oldTrial.snapshot)
        _=try NativeDownhillTrialRun(route:old,objective:.slide,initial:try ride(old,trial,.slide).snapshot)
        print("LAYOUT1_EXISTING_SCOPE_ACCEPTANCE_PASS route=6 practice=true PB=true attack=true slide=true")
        var refusals=0,flightRefusals=0
        for (index,width) in [(8,6.4),(9,6.4),(10,6.4),(11,8.9),(12,6.4),(13,5.3),(16,12.4)] {
            let route=try NativeDownhillPracticeRoute(index:index,layout:2,direction:1),fresh=try ride(route,practice,.practice)
            let road=try NativeGroundedRoad(route,configuration:practice,referenceTrig:.platform)
            try require(road.trialHalfWidth==width,"exact physical width in common mixed scope")
            try require(fresh.snapshot.ground.tick==0 && fresh.snapshot.history.ticks==0,"actual new practice grid")
            let checks:[()->Bool] = [
                {accepts{_=try ride(route,trial,.attack)}},
                {accepts{_=try ride(route,trial,.slide)}},
                {accepts{_=try NativePracticePBOwner(route:route,initial:fresh.snapshot)}},
                {accepts{_=try NativeDownhillTrialRun(route:route,objective:.attack,initial:fresh.snapshot)}},
                {accepts{_=try NativeDownhillTrialRun(route:route,objective:.slide,initial:fresh.snapshot)}}
            ]
            for check in checks {try require(!check(),"layout2 private practice leaked scoring authority route \(index)");refusals+=1}
            let rideChecks:[()->Bool] = [
                {accepts{_=try NativeGroundedPracticeRide(route,vehicleID:31,configuration:practice,allowsPracticeBacking:true,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform)}},
                {accepts{_=try NativeGroundedPracticeRide(route,vehicleID:31,configuration:practice,allowsPracticeBacking:false,allowsPracticeFlight:true,allowsPracticePureRoll:false,referenceTrig:.platform)}},
                {accepts{_=try NativeGroundedPracticeRide(route,vehicleID:31,configuration:practice,allowsPracticeBacking:false,allowsPracticeFlight:true,allowsPracticePureRoll:true,referenceTrig:.platform)}}
            ]
            for check in rideChecks {try require(!check(),"layout2 route leaked flight/backing/pure-roll authority \(index)");flightRefusals+=1}
        }
        for index in [14,15]{try require(!accepts{_=try NativeDownhillPracticeRoute(index:index,layout:2,direction:1)},"unqualified distinct physical topology admitted")}
        try require(!accepts{_=try NativeDownhillPracticeRoute(index:15,layout:3,direction:1)},"divided route admitted")
        print("LAYOUT2_MIXED_SCOPE_REFUSAL_PASS routes=7 refusals=\(refusals) flightBackingPureRollRefusals=\(flightRefusals) topologyRefusals=3 layout1Accepted=true noTrialExecuted=true productActivation=false")
    }
}
