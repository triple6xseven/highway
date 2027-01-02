import Foundation

/// The exact existing mode-switch owner still grants exclusive Stage slots.
/// This publication only describes the currently admitted two destinations.
/// All other original catalogue choices remain visibly unavailable.
@MainActor struct NativeSoloEditionMenuPublication {
    let ownerID=UUID()
    private let build:NativeEditionBuild?
    private let saffronResourcesReady:Bool
    private let foxfireResourcesReady:Bool
    private let pearlResourcesReady:Bool
    private let violetResourcesReady:Bool
    private let orchardResourcesReady:Bool
    private let emberResourcesReady:Bool
    private let auroraResourcesReady:Bool
    private var academyResourcesReady=false
    /// Actual current app owner supplies readiness only before publication.
    /// No source-only or offscreen proof unlocks current product offers.
    mutating func configureAcademyResources(_ ready:Bool){
        guard value==nil else{return}
        #if (HIGHWAY_NATIVE_ACADEMY_PRODUCT || (targetEnvironment(simulator) && HIGHWAY_NATIVE_ACADEMY_OUTER_UI_WITNESS)) && HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        academyResourcesReady=ready
        #else
        academyResourcesReady=false
        #endif
    }
    private var revision:UInt64=0
    private var value:NativeSoloLaunchSnapshot?
    private var retired=false
    init(build:NativeEditionBuild?,saffronResourcesReady:Bool=false,foxfireResourcesReady:Bool=false,pearlResourcesReady:Bool=false,violetResourcesReady:Bool=false,orchardResourcesReady:Bool=false,emberResourcesReady:Bool=false,auroraResourcesReady:Bool=false){self.build=build;self.saffronResourcesReady=saffronResourcesReady;self.foxfireResourcesReady=foxfireResourcesReady;self.pearlResourcesReady=pearlResourcesReady;self.violetResourcesReady=violetResourcesReady;self.orchardResourcesReady=orchardResourcesReady;self.emberResourcesReady=emberResourcesReady;self.auroraResourcesReady=auroraResourcesReady}
    private func ready(_ eligible:Bool,_ owner:NativeModeSwitchOwner)->Bool {
        !retired && eligible && build != nil && owner.phase == .menu && owner.heldLease==nil && !owner.closeRequested
    }
    /// A new real menu attachment/focus generation renews the driver and
    /// choice authority. Repeated layout/status refreshes do not renew it.
    @discardableResult mutating func publish(eligible:Bool,owner:NativeModeSwitchOwner)->Bool {
        guard ready(eligible,owner),value==nil,revision<UInt64.max,let build else{return false}
        do {
            let pass=try NativeSoloPassChoice(index:0,layout:1,direction:1)
            let driver=try NativeSoloDriver(vehicleID:31,handling:.sport,weather:.clear,configuration:UUID())
            revision+=1
            var offers:[NativeSoloChoice:NativeSoloLaunchSnapshot.Qualification]=[.city:.boundedCityPreview,.downhill(pass):.restrictedCanyonPractice]
            #if HIGHWAY_NATIVE_SAFFRON_ROUTE
            if saffronResourcesReady {offers[.downhill(try NativeSoloPassChoice(index:1,layout:1,direction:1))] = .restrictedSaffronPractice}
            #endif
            #if HIGHWAY_NATIVE_FOXFIRE_ROUTE
            if foxfireResourcesReady {offers[.downhill(try NativeSoloPassChoice(index:2,layout:1,direction:1))] = .restrictedFoxfirePractice}
            #endif
            #if HIGHWAY_NATIVE_PEARL_ROUTE
            if pearlResourcesReady {offers[.downhill(try NativeSoloPassChoice(index:3,layout:1,direction:1))] = .restrictedPearlPractice}
            #endif
            #if HIGHWAY_NATIVE_VIOLET_ROUTE
            if violetResourcesReady {offers[.downhill(try NativeSoloPassChoice(index:4,layout:1,direction:1))] = .restrictedVioletPractice}
            #endif
            #if HIGHWAY_NATIVE_ORCHARD_ROUTE
            if orchardResourcesReady {offers[.downhill(try NativeSoloPassChoice(index:5,layout:1,direction:1))] = .restrictedOrchardPractice}
            #endif
            #if HIGHWAY_NATIVE_EMBER_ROUTE
            if emberResourcesReady {offers[.downhill(try NativeSoloPassChoice(index:6,layout:1,direction:1))] = .restrictedEmberPractice}
            #endif
            #if HIGHWAY_NATIVE_AURORA_ROUTE
            if auroraResourcesReady {offers[.downhill(try NativeSoloPassChoice(index:7,layout:1,direction:1))] = .restrictedAuroraPractice}
            #endif
            #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
            offers[.expandedCity] = .expandedCityPreview
            #endif
            #if HIGHWAY_TIDAL_LIVE_CANDIDATE
            offers[.tidal] = .tidalPreview
        #endif
            #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
            if academyResourcesReady{for i in 0..<8{offers[.academy(lesson:i)] = .restrictedSwitchbackAcademy}}
            #endif
            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            for key in Array(offers.keys){if case let .downhill(p)=key {for objective in NativeSoloObjective.allCases{offers[.mountainTrials(p,objective)] = .restrictedMountainTrial}}}
            #endif
            value=try .init(scope:.init(owner:ownerID,revision:revision),sourceRevision:build.sourceRevision,driver:driver,offers:offers)
            return true
        }catch{value=nil;return false}
    }
    func current(eligible:Bool,owner:NativeModeSwitchOwner)->NativeSoloLaunchSnapshot? {ready(eligible,owner) ? value:nil}
    /// Garage uses the already-qualified bounded City resource owner. No
    /// separate application or fourth driving choice, and no fabricated
    /// launch receipt for a stale snapshot.
    mutating func admitGarage(_ snapshot:NativeSoloLaunchSnapshot,eligible:Bool,owner:NativeModeSwitchOwner)->[NativeEditionEffect] {
        guard let current=current(eligible:eligible,owner:owner),current==snapshot,
              current.offers[.city] == .boundedCityPreview else{return []}
        let effects=owner.choose(.city)
        guard effects.count==1,case .prepare(let lease)=effects[0],lease.mode == .city else{revoke();return []}
        revoke();return effects
    }
    mutating func revoke(){value=nil}
    mutating func retire(){retired=true;revoke()}
    /// Accept only a request minted by the actual NativeSoloLaunchGate for
    /// this exact snapshot. Even a forged qualified label or a changed mode
    /// owner cannot cross this boundary. No Stage is constructed here.
    mutating func admit(_ request:NativeSoloLaunchRequest,eligible:Bool,owner:NativeModeSwitchOwner)->[NativeEditionEffect] {
        guard let current=current(eligible:eligible,owner:owner),request.snapshot==current,
              current.offers[request.choice]==request.qualification else{return []}
        let mode:NativeEditionMode
        switch (request.choice,request.qualification) {
        case (.city,.boundedCityPreview):mode = .city
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        case let (.academy(index),.restrictedSwitchbackAcademy) where academyResourcesReady && (0..<8).contains(index):mode = .academy
        #endif
        #if HIGHWAY_TIDAL_LIVE_CANDIDATE
        case (.tidal,.tidalPreview):mode = .tidal
        #endif
        #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
        case (.expandedCity,.expandedCityPreview):mode = .expandedCity
        #endif
        case let (.downhill(p),.restrictedCanyonPractice) where p.index==0 && p.layout==1 && p.direction == .downhill:mode = .downhill
        #if HIGHWAY_NATIVE_SAFFRON_ROUTE
        case let (.downhill(p),.restrictedSaffronPractice) where p.index==1 && p.layout==1 && p.direction == .downhill:mode = .downhill
        #endif
        #if HIGHWAY_NATIVE_FOXFIRE_ROUTE
        case let (.downhill(p),.restrictedFoxfirePractice) where p.index==2 && p.layout==1 && p.direction == .downhill:mode = .downhill
        #endif
        #if HIGHWAY_NATIVE_PEARL_ROUTE
        case let (.downhill(p),.restrictedPearlPractice) where p.index==3 && p.layout==1 && p.direction == .downhill:mode = .downhill
        #endif
        #if HIGHWAY_NATIVE_VIOLET_ROUTE
        case let (.downhill(p),.restrictedVioletPractice) where p.index==4 && p.layout==1 && p.direction == .downhill:mode = .downhill
        #endif
        #if HIGHWAY_NATIVE_ORCHARD_ROUTE
        case let (.downhill(p),.restrictedOrchardPractice) where p.index==5 && p.layout==1 && p.direction == .downhill:mode = .downhill
        #endif
        #if HIGHWAY_NATIVE_EMBER_ROUTE
        case let (.downhill(p),.restrictedEmberPractice) where p.index==6 && p.layout==1 && p.direction == .downhill:mode = .downhill
        #endif
        #if HIGHWAY_NATIVE_AURORA_ROUTE
        case let (.downhill(p),.restrictedAuroraPractice) where p.index==7 && p.layout==1 && p.direction == .downhill:mode = .downhill
        #endif
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        case let (.mountainTrials(p,o),.restrictedMountainTrial) where NativeSoloLaunchSnapshot.supportsMountainTrialRoute(p.index) && p.direction == .downhill && p.layout==1 && NativeSoloObjective.allCases.contains(o):mode = .downhill
        #endif
        default:return []
        }
        let effects=owner.choose(mode)
        guard effects.count==1,case .prepare(let lease)=effects[0],lease.mode==mode else{revoke();return []}
        revoke();return effects
    }
}

/// The already authenticated local package must still agree with the exact
/// selection. A valid but foreign recorded slice is not practice evidence.
enum NativeSoloCanyonPracticeAsset {
    static func matches(_ asset:SliceAsset)->Bool {
        asset.route.id=="canyon" && asset.route.index==0 && asset.route.layout==1 && asset.route.direction==1 &&
        asset.route.length==2400 && asset.vehicle.id==31
    }
}
