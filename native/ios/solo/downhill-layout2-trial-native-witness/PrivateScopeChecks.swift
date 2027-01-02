import Foundation
@main enum PrivateScopeChecks {
    struct Fault:Error,CustomStringConvertible{let description:String}
    static func require(_ yes:@autoclosure ()throws->Bool,_ name:String)throws{if try !yes(){throw Fault(description:name)}}
    static func accepts(_ body:()throws->Void)->Bool{do{try body();return true}catch{return false}}
    // Same exact content (borrowed static data), but not the pinned concrete type.
    struct AliasSaltglass:NativeUnbankedCorridorSpec {
        static let sourceRevision=SaltglassRouteData.sourceRevision,ruleset=SaltglassRouteData.ruleset
        static let version=SaltglassRouteData.version,index=SaltglassRouteData.index,layout=SaltglassRouteData.layout
        static let id=SaltglassRouteData.id,name=SaltglassRouteData.name
        static let length=SaltglassRouteData.length,halfWidth=SaltglassRouteData.halfWidth,step=SaltglassRouteData.step
        static let knots=SaltglassRouteData.knots,crests=SaltglassRouteData.crests
        static let centerlineRows=SaltglassRouteData.centerlineRows,authoredBase=SaltglassRouteData.authoredBase,authoredBands=SaltglassRouteData.authoredBands
    }
    static func main()throws {
        let rules=GroundedPassConfiguration.ruleset,pr=try GroundedPassConfiguration(handling:"sport",ruleset:rules,scope:"standalone-pass",stock:true,practice:true,resolvedRailHistory:true),tr=try GroundedPassConfiguration(handling:"sport",ruleset:rules,scope:"standalone-pass",stock:true,practice:false,resolvedRailHistory:true)
        func ride(_ r:NativeDownhillPracticeRoute,_ c:GroundedPassConfiguration,_ o:NativeSoloObjective,_ v:Int=31,_ b:Bool=false,_ f:Bool=false,_ p:Bool=false)throws->NativeGroundedPracticeRide{try .init(r,vehicleID:v,configuration:c,allowsPracticeBacking:b,allowsPracticeFlight:f,allowsPracticePureRoll:p,referenceTrig:.platform,objective:o)}
        let old=try NativeDownhillPracticeRoute(index:6,layout:1,direction:1);_=try NativeDownhillTrialRun(route:old,objective:.attack,initial:try ride(old,tr,.attack).snapshot);_=try NativeDownhillTrialRun(route:old,objective:.slide,initial:try ride(old,tr,.slide).snapshot);_=try NativePracticePBOwner(route:old,initial:try ride(old,pr,.practice).snapshot)
        try require(!NativeLayout2TrialWitnessAdmission.admits(old) && !NativeLayout2TrialWitnessAdmission.admits(AliasSaltglass.self) && !AliasSaltglass.isPinnedCorridor,"untyped alias or old explicit scope leaked")
        try require(!accepts{_=try GroundedUnbankedCorridorRide<AliasSaltglass>(vehicleID:31,configuration:tr,event:"attack")},"alias generic ride leaked")
        var accepted=0,modeRejections=0,vehicleRejections=0,specialRejections=0,wrongTopology=0
        for i in [8,9,10,11,12,13,16]{let r=try NativeDownhillPracticeRoute(index:i,layout:2,direction:1);try require(NativeLayout2TrialWitnessAdmission.admits(r),"explicit named route")
            _=try NativePracticePBOwner(route:r,initial:try ride(r,pr,.practice).snapshot);_=try NativeDownhillTrialRun(route:r,objective:.attack,initial:try ride(r,tr,.attack).snapshot);_=try NativeDownhillTrialRun(route:r,objective:.slide,initial:try ride(r,tr,.slide).snapshot);accepted+=3
            for (c,o) in [(pr,NativeSoloObjective.attack),(pr,.slide),(tr,.practice)]{try require(!accepts{_=try ride(r,c,o)},"wrong event/config \(i)");modeRejections+=1}
            for (c,o) in [(pr,NativeSoloObjective.practice),(tr,.attack),(tr,.slide)]{try require(!accepts{_=try ride(r,c,o,30)},"wrong stock vehicle \(i)");vehicleRejections+=1;for (b,f,p) in [(true,false,false),(false,true,false),(false,true,true)]{try require(!accepts{_=try ride(r,c,o,31,b,f,p)},"special authority leak \(i) \(o)");specialRejections+=1}}
            try require(!accepts{_=try NativeDownhillPracticeRoute(index:i,layout:1,direction:1)},"old-layout alias");wrongTopology+=1;try require(!accepts{_=try NativeDownhillPracticeRoute(index:i,layout:2,direction:-1)},"uphill admitted");wrongTopology+=1
        }
        for (i,l) in [(14,2),(15,2),(15,3)]{try require(!accepts{_=try NativeDownhillPracticeRoute(index:i,layout:l,direction:1)},"unqualified distinct topology");wrongTopology+=1}
        try require(accepted==21 && modeRejections==21 && vehicleRejections==21 && specialRejections==63 && wrongTopology==17,"counts")
        print("LAYOUT2_PRIVATE_EXPLICIT_SCOPE_PASS acceptedConstructors=\(accepted) wrongMode=\(modeRejections) wrongStockVehicle=\(vehicleRejections) specialAuthorityRefusals=\(specialRejections) topologyDirectionLayoutRefusals=\(wrongTopology) forgedAliasRefused=true priorLayout1Accepted=true productActivation=false")
    }
}
