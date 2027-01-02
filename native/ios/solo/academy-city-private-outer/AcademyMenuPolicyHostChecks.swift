import Foundation

/// Actual native model, snapshot validator, menu publication, and launch gate.
/// The typed snapshot below is a bounded host fixture, not a Metal/Stage
/// receipt. Product flag variant compiles only these pure owner types in an
/// isolated host binary; it does not compile or activate any product app.
@main @MainActor enum AcademyMenuPolicyHostChecks {
    enum Fault:Error{case refused(String)}
    static func require(_ yes:@autoclosure ()throws->Bool,_ what:String)throws {guard try yes() else{throw Fault.refused(what)}}
    static func mustRefuse(_ name:String,_ op:()throws->Void)throws {
        do {try op()}catch is NativeSoloLaunchFault{return}
        throw Fault.refused(name)
    }
    static func main() {
        do {try test()}catch{print("ACADEMY_MENU_POLICY_HOST_FAIL",error);exit(1)}
    }
    static func test()throws {
        let source="93def18fc9bf90f2981828355d36065a65706d17"
        let scope=NativeSoloLaunchSnapshot.Scope(owner:UUID(),revision:1)
        let driver=try NativeSoloDriver(vehicleID:31,handling:.sport,weather:.clear,configuration:UUID())
        let choices=(0..<8).map{NativeSoloChoice.academy(lesson:$0)}
        let validOffers=Dictionary(uniqueKeysWithValues:choices.map{($0,NativeSoloLaunchSnapshot.Qualification.restrictedSwitchbackAcademy)})
        let valid=try NativeSoloLaunchSnapshot(scope:scope,sourceRevision:source,driver:driver,offers:validOffers)
        let fixtureAdmitted=choices.filter{OriginalNativeMenuPolicy.exactOffer($0,valid)==$0}.count
        var negatives=0
        for i in [-1,8,Int.max] {
            let choice=NativeSoloChoice.academy(lesson:i)
            try require(OriginalNativeMenuPolicy.exactOffer(choice,valid)==nil,"invalid lesson policy refusal");negatives+=1
            try mustRefuse("invalid lesson snapshot accepted"){_ = try NativeSoloLaunchSnapshot(scope:scope,sourceRevision:source,driver:driver,offers:[choice:.restrictedSwitchbackAcademy])};negatives+=1
        }
        let first=choices[0]
        let generic=try NativeSoloLaunchSnapshot(scope:scope,sourceRevision:source,driver:driver,offers:[first:.qualifiedSolo])
        try require(OriginalNativeMenuPolicy.exactOffer(first,generic)==nil,"generic qualification cannot offer Academy");negatives+=1
        try require(OriginalNativeMenuPolicy.exactOffer(first,nil)==nil && OriginalNativeMenuPolicy.exactOffer(.city,valid)==nil,"missing/wrong destination denied");negatives+=2
        for (c,q) in [(NativeSoloChoice.city,NativeSoloLaunchSnapshot.Qualification.restrictedSwitchbackAcademy),(first,.boundedCityPreview)] {
            try mustRefuse("wrong qualification/destination accepted"){_ = try NativeSoloLaunchSnapshot(scope:scope,sourceRevision:source,driver:driver,offers:[c:q])};negatives+=1
        }
        for d in [try NativeSoloDriver(vehicleID:1,handling:.sport,weather:.clear,configuration:UUID()),try NativeSoloDriver(vehicleID:31,handling:.classic,weather:.clear,configuration:UUID()),try NativeSoloDriver(vehicleID:31,handling:.sport,weather:.rain,configuration:UUID())] {
            try mustRefuse("wrong driver setup accepted"){_ = try NativeSoloLaunchSnapshot(scope:scope,sourceRevision:source,driver:d,offers:[first:.restrictedSwitchbackAcademy])};negatives+=1
        }
        let actualBuild=NativeEditionBuild(version:"0.1.39",build:"70",canyonSource:source,citySource:source)!
        func publication(_ ready:Bool)->NativeSoloEditionMenuPublication {
            var p=NativeSoloEditionMenuPublication(build:actualBuild,saffronResourcesReady:true,foxfireResourcesReady:true,pearlResourcesReady:true,violetResourcesReady:true,orchardResourcesReady:true,emberResourcesReady:true,auroraResourcesReady:true)
            p.configureAcademyResources(ready);return p
        }
        let owner=NativeModeSwitchOwner();var p=publication(true)
        try require(p.publish(eligible:true,owner:owner),"actual menu publication")
        guard let actual=p.current(eligible:true,owner:owner) else{throw Fault.refused("current actual catalogue")}
        let actualAcademyOffers=choices.filter{actual.offers[$0] == .restrictedSwitchbackAcademy}.count
        let actualVisible=choices.filter{OriginalNativeMenuPolicy.exactOffer($0,actual)==$0}.count
        let passes=OriginalNativeMenuPolicy.admittedPasses(actual,.downhill)
        try require(passes.map(\.index)==Array(0..<8),"all existing 8 route practice choices")
        for route in passes {for goal in NativeSoloObjective.allCases {
            let c=NativeSoloChoice.mountainTrials(route,goal);try require(OriginalNativeMenuPolicy.exactOffer(c,actual)==c,"existing mountain trial choice")
        }}
        try require(OriginalNativeMenuPolicy.city(actual) == .expandedCity,"existing truthful City offer")
        let unavailableOwner=NativeModeSwitchOwner();var unavailable=publication(false)
        try require(unavailable.publish(eligible:true,owner:unavailableOwner),"missing resources catalogue still available")
        let missing=unavailable.current(eligible:true,owner:unavailableOwner)
        try require(choices.allSatisfy{missing?.offers[$0]==nil && OriginalNativeMenuPolicy.exactOffer($0,missing)==nil},"no Academy entries when resource readiness false");negatives+=8
        #if HIGHWAY_NATIVE_ACADEMY_PRODUCT
        // The real publication and real menu gate on the isolated pure
        // policy owner; readiness is explicitly a host test input. Observe
        // an exact request and lower mode PREPARATION only, never a Stage.
        try require(actualAcademyOffers==8,"actual pure product-policy publication includes exact eight offers")
        var accepted=0,candidate:NativeAcademyPreparation?
        let gate=NativeSoloLaunchGate(owner:p.ownerID,currentSnapshot:{p.current(eligible:true,owner:owner)},admit:{r in
            let effect=p.admit(r,eligible:true,owner:owner)
            guard effect.count==1,case .prepare(let lease)=effect[0],let exact=NativeAcademyPreparation(lease:lease,request:r)else{return .refused}
            accepted+=1;candidate=exact;return .acceptedForPreparation
        })
        let shown=gate.present()!
        try require(try gate.request(first,from:shown) == .acceptedForPreparation,"actual exact typed menu request")
        guard let c=candidate else{throw Fault.refused("actual owner lease")}
        try require(c.lesson==0 && c.lease.mode == .academy && owner.permitsPreparation(c.lease) && accepted==1,"one exact Academy preparation lease")
        try mustRefuse("duplicate menu request accepted"){_ = try gate.request(first,from:shown)};negatives+=1
        try require(owner.prepared(c.lease,result:.neverConstructed)==[.showMenu],"no constructed Stage in host fixture, release preparation")
        try require(p.publish(eligible:true,owner:owner),"fresh actual menu after refused construction")
        let fresh=gate.present()!
        try require(fresh.scope.revision>shown.scope.revision,"new actual catalogue revision")
        try mustRefuse("stale old menu request accepted"){_ = try gate.request(first,from:shown)};negatives+=1
        try require(accepted==1 && owner.heldLease==nil,"no duplicate or stale lease authority")
        try require(actual.offers.count==43 && missing?.offers.count==35,"exact existing and Academy offer counts")
        print("ACTUAL_PRODUCT_POLICY_HOST_ONLY publication",actualAcademyOffers,"visible",actualVisible,"preparationOnly",accepted,"duplicateAndStaleRefused",true,"no actual Stage or resource claim")
        #else
        try require(actualAcademyOffers==0 && actualVisible==0 && actual.offers.count==35,"actual product-off menu remains closed even with readiness fixture")
        print("ACTUAL_PRODUCT_OFF_HOST publication",actualAcademyOffers,"visible",actualVisible,"existingOffers",actual.offers.count)
        #endif
        print("ACTUAL_MENU_POLICY_HOST_TYPED_FIXTURE expected",8,"actual",fixtureAdmitted,"negatives",negatives,"existingPractice",passes.count,"existingTrials",passes.count*NativeSoloObjective.allCases.count,"no UIKit Metal physical input or product app")
        try require(fixtureAdmitted==8,"exact eight qualified original Academy menu entries not recognized")
        #if HIGHWAY_NATIVE_ACADEMY_PRODUCT
        try require(actualVisible==8,"actual pure policy offers do not reach native menu")
        #endif
    }
}
