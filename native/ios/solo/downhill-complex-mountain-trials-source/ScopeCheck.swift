import Foundation
@main enum ScopeCheck {
    enum Failure:Error {case unexpectedAdmission}
    static func main()throws {
        let rules=GroundedPassConfiguration.ruleset
        func cfg(_ p:Bool,_ handling:String="sport",_ counter:Double=1)throws->GroundedPassConfiguration{try .init(handling:handling,ruleset:rules,scope:"standalone-pass",stock:true,practice:p,counterAssist:counter,resolvedRailHistory:true)}
        let practice=try cfg(true),trial=try cfg(false),pro=try cfg(false,"pro"),less=try cfg(false,"sport",0.8)
        var refusals=0,positive=0
        func rejects(_ f:()throws->Void)throws{do{try f()}catch{refusals+=1;return};throw Failure.unexpectedAdmission}
        _ = try GroundedOrbitalRide(vehicleID:31,configuration:practice);_ = try GroundedEclipseRide(vehicleID:31,configuration:practice);positive+=2
        for e in ["attack","slide"] {
            #if HIGHWAY_PRIVATE_COMPLEX_TRIAL_QUALIFICATION
            _ = try GroundedOrbitalRide(vehicleID:31,configuration:trial,event:e);_ = try GroundedEclipseRide(vehicleID:31,configuration:trial,event:e);positive+=2
            #else
            try rejects{_=try GroundedOrbitalRide(vehicleID:31,configuration:trial,event:e)};try rejects{_=try GroundedEclipseRide(vehicleID:31,configuration:trial,event:e)}
            #endif
            try rejects{_=try GroundedOrbitalRide(vehicleID:31,configuration:practice,event:e)};try rejects{_=try GroundedEclipseRide(vehicleID:31,configuration:practice,event:e)}
        }
        try rejects{_=try GroundedOrbitalRide(vehicleID:31,configuration:trial)};try rejects{_=try GroundedEclipseRide(vehicleID:31,configuration:trial)}
        for c in [practice,trial,pro,less]{let e=c.practice ? "practice":"attack";try rejects{_=try GroundedOrbitalRide(vehicleID:30,configuration:c,event:e)};try rejects{_=try GroundedEclipseRide(vehicleID:30,configuration:c,event:e)}}
        for (c,e) in [(practice,"practice"),(trial,"attack")] {
            try rejects{_=try GroundedOrbitalRide(vehicleID:31,configuration:c,index:15,event:e)};try rejects{_=try GroundedEclipseRide(vehicleID:31,configuration:c,index:14,event:e)}
            try rejects{_=try GroundedOrbitalRide(vehicleID:31,configuration:c,layout:1,event:e)};try rejects{_=try GroundedEclipseRide(vehicleID:31,configuration:c,layout:2,event:e)}
            try rejects{_=try GroundedOrbitalRide(vehicleID:31,configuration:c,direction:-1,event:e)};try rejects{_=try GroundedEclipseRide(vehicleID:31,configuration:c,direction:-1,event:e)}
            try rejects{_=try GroundedOrbitalRide(vehicleID:31,configuration:c,event:e,forecast:"rain")};try rejects{_=try GroundedEclipseRide(vehicleID:31,configuration:c,event:e,forecast:"rain")}
            try rejects{_=try GroundedOrbitalRide(vehicleID:31,configuration:c,event:e,online:true)};try rejects{_=try GroundedEclipseRide(vehicleID:31,configuration:c,event:e,online:true)}
            try rejects{_=try GroundedOrbitalRide(vehicleID:31,configuration:c,event:e,allowsPracticeBacking:true)};try rejects{_=try GroundedEclipseRide(vehicleID:31,configuration:c,event:e,allowsPracticeBacking:true)}
            try rejects{_=try GroundedOrbitalRide(vehicleID:31,configuration:c,event:e,allowsPracticeFlight:true)};try rejects{_=try GroundedEclipseRide(vehicleID:31,configuration:c,event:e,allowsPracticeFlight:true)}
            try rejects{_=try GroundedOrbitalRide(vehicleID:31,configuration:c,event:e,allowsPracticePureRoll:true)};try rejects{_=try GroundedEclipseRide(vehicleID:31,configuration:c,event:e,allowsPracticePureRoll:true)}
            try rejects{_=try GroundedOrbitalRide(vehicleID:31,configuration:c,event:e,referenceTrig:.node24LinuxX64)};try rejects{_=try GroundedEclipseRide(vehicleID:31,configuration:c,event:e,referenceTrig:.node24LinuxX64)}
        }
        try rejects{_=try GroundedOrbitalRide(vehicleID:31,configuration:pro,event:"attack")};try rejects{_=try GroundedEclipseRide(vehicleID:31,configuration:pro,event:"attack")};try rejects{_=try GroundedOrbitalRide(vehicleID:31,configuration:less,event:"attack")};try rejects{_=try GroundedEclipseRide(vehicleID:31,configuration:less,event:"attack")}
        #if HIGHWAY_PRIVATE_COMPLEX_TRIAL_QUALIFICATION
        precondition(positive==6 && refusals==54);print("COMPLEX_TRIAL_PRIVATE_SCOPE_PASS positive=\(positive) refusals=\(refusals) publicActivation=false")
        #else
        precondition(positive==2 && refusals==58);print("COMPLEX_TRIAL_NO_PRIVATE_FLAG_SCOPE_PASS positive=\(positive) refusals=\(refusals) publicActivation=false")
        #endif
    }
}
