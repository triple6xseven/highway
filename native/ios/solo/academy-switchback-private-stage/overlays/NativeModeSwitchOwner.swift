import Foundation

/// The outer app owns a *whole* mode family, not the underlying Canyon or
/// City runs. Canyon retains its actual Recorded/Practice coordinator and
/// City retains its actual physics/input/Metal stage. A menu owns neither.
enum NativeEditionMode: String, Sendable, CaseIterable {
    case downhill, city
    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
    case academy
    #endif
    #if HIGHWAY_TIDAL_LIVE_CANDIDATE
    case tidal
        #endif
    #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
    case expandedCity
    #endif
}

struct NativeEditionLease: Equatable, Hashable, Sendable {
    fileprivate let owner: UUID, generation: UUID
    let mode: NativeEditionMode
}
struct NativeEditionRetirement: Equatable, Sendable {
    let lease: NativeEditionLease
    fileprivate let attempt: UUID
}
struct NativeEditionDrainEvidence: Equatable, Sendable {
    let preparationSettled, callbacksRetired, inputRetired, submittedWorkDrained, ownedResourcesReleased: Bool
    var complete: Bool { preparationSettled && callbacksRetired && inputRetired && submittedWorkDrained && ownedResourcesReleased }
}
enum NativeEditionRetirementResult: Equatable, Sendable {
    case drained(NativeEditionDrainEvidence)
    /// A retry must be supported by this exact lower-level owner. No queue
    /// is assumed drained from a timeout, view removal, or app resigning.
    case blocked(retryable: Bool)
}
enum NativeEditionPreparation: Equatable, Sendable {
    case installed // root/controller exists; not a claim that gameplay is ready
    case neverConstructed // explicit proof before any allocation attempted
}
enum NativeEditionEffect: Equatable, Sendable {
    case prepare(NativeEditionLease)
    case retire(NativeEditionRetirement, retry: Bool)
    case showMenu
    case closed
}
/// Exact release of the predecessor controller slot, independently of
/// a new lease that may already have been granted by `finish()`.
/// No receipt is implied by installing the successor or changing phase.
struct NativeEditionControllerRetirement: Equatable, Sendable {
    let effects:[NativeEditionEffect]
    let releasesPredecessor:Bool
}

enum NativeEditionPhase: Equatable, Sendable {
    case menu
    case preparing(NativeEditionLease)
    case waitingForPreparation(NativeEditionLease)
    case active(NativeEditionLease)
    case retiring(NativeEditionRetirement)
    case blocked(NativeEditionRetirement, retryable: Bool)
    case closed
}

/// One process host instance. The actual app delegate retains it through
/// scene disconnect; a fresh controller/queue cannot evade this ownership
/// by creating another mode coordinator. Every effect is main-actor only.
@MainActor final class NativeModeSwitchOwner {
    private let owner=UUID()
    private(set) var phase: NativeEditionPhase = .menu
    private(set) var closeRequested=false
    #if HIGHWAY_TIDAL_LIVE_CANDIDATE
    private var pendingCityRoute:NativeEditionMode?
    /// Explicit local route request from the current City map. Do not reuse
    /// menu offers or allocate a second controller while the predecessor lives.
    func chooseCityRoute(_ mode:NativeEditionMode,from lease:NativeEditionLease)->[NativeEditionEffect] {
        guard mode == .tidal,acceptsInteraction(lease),pendingCityRoute==nil else{return []}
        #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
        guard lease.mode == .city || lease.mode == .expandedCity else{return []}
        #else
        guard lease.mode == .city else{return []}
        #endif
        pendingCityRoute=mode
        return beginRetirement(lease,retry:false)
    }
    /// A loss of foreground/owner or explicit application close must not
    /// automatically start a previously requested route later.
    func revokeCityRoute(){pendingCityRoute=nil}
    #endif

    var heldLease: NativeEditionLease? {
        switch phase {
        case .preparing(let lease), .waitingForPreparation(let lease), .active(let lease):return lease
        case .retiring(let ticket), .blocked(let ticket,_):return ticket.lease
        case .menu,.closed:return nil
        }
    }
    func permitsPreparation(_ lease:NativeEditionLease)->Bool { phase == .preparing(lease) }
    func permitsRetirement(_ ticket:NativeEditionRetirement)->Bool { phase == .retiring(ticket) }
    func acceptsInteraction(_ lease:NativeEditionLease)->Bool { !closeRequested && phase == .active(lease) }

    func choose(_ mode:NativeEditionMode)->[NativeEditionEffect] {
        guard !closeRequested,phase == .menu else {return []}
        let lease=NativeEditionLease(owner:owner,generation:UUID(),mode:mode)
        phase = .preparing(lease);return [.prepare(lease)]
    }
    func prepared(_ lease:NativeEditionLease,result:NativeEditionPreparation)->[NativeEditionEffect] {
        let cancelling:Bool
        switch phase {
        case .preparing(let expected) where expected==lease:cancelling=false
        case .waitingForPreparation(let expected) where expected==lease:cancelling=true
        default:return [] // duplicate, stale, wrong owner
        }
        if result == .neverConstructed {return finish()}
        // A successful installation after cancellation is not allowed to
        // run. Retire the now settled actual child with its real owner.
        if cancelling || closeRequested {return beginRetirement(lease,retry:false)}
        phase = .active(lease);return []
    }
    func returnToMenu(_ lease:NativeEditionLease)->[NativeEditionEffect] {
        guard !closeRequested,heldLease==lease else{return []}
        switch phase {
        case .preparing:phase = .waitingForPreparation(lease);return []
        case .active:return beginRetirement(lease,retry:false)
        default:return []
        }
    }
    func close()->[NativeEditionEffect] {
        guard !closeRequested else{return []};closeRequested=true
        #if HIGHWAY_TIDAL_LIVE_CANDIDATE
        revokeCityRoute()
        #endif
        switch phase {
        case .menu:return finish()
        case .preparing(let lease):phase = .waitingForPreparation(lease);return []
        case .active(let lease):return beginRetirement(lease,retry:false)
        case .waitingForPreparation,.retiring,.blocked,.closed:return []
        }
    }
    private func beginRetirement(_ lease:NativeEditionLease,retry:Bool)->[NativeEditionEffect] {
        let ticket=NativeEditionRetirement(lease:lease,attempt:UUID())
        phase = .retiring(ticket);return [.retire(ticket,retry:retry)]
    }
    func retired(_ ticket:NativeEditionRetirement,result:NativeEditionRetirementResult)->[NativeEditionEffect] {
        guard permitsRetirement(ticket) else{return []}
        switch result {
        case .drained(let evidence):
            // Incomplete receipts do not manufacture a retry guarantee.
            guard evidence.complete else {
                #if HIGHWAY_TIDAL_LIVE_CANDIDATE
                revokeCityRoute()
                #endif
                phase = .blocked(ticket,retryable:false);return []
            }
            return finish()
        case .blocked(let retryable):
            #if HIGHWAY_TIDAL_LIVE_CANDIDATE
            if !retryable{revokeCityRoute()}
            #endif
            phase = .blocked(ticket,retryable:retryable);return []
        }
    }
    /// The actual Unified host first matches its retained controller and
    /// lease. This same owner then consumes only the exact retirement and
    /// distinguishes a complete predecessor drain from a blocked result.
    /// A direct handoff may already hold a *new* lease after this call.
    func retireControllerSlot(_ ticket:NativeEditionRetirement,slotLease:NativeEditionLease,
                              result:NativeEditionRetirementResult)->NativeEditionControllerRetirement? {
        guard slotLease==ticket.lease,permitsRetirement(ticket)else{return nil}
        let effects=retired(ticket,result:result)
        let released:Bool
        if case .drained(let evidence)=result,evidence.complete {
            released=heldLease != ticket.lease
        }else{released=false}
        return .init(effects:effects,releasesPredecessor:released)
    }
    func retryRetirement()->[NativeEditionEffect] {
        guard case .blocked(let ticket,true)=phase else{return []}
        return beginRetirement(ticket.lease,retry:true)
    }
    private func finish()->[NativeEditionEffect] {
        if closeRequested {phase = .closed;return [.closed]}
        phase = .menu
        #if HIGHWAY_TIDAL_LIVE_CANDIDATE
        if let route=pendingCityRoute{
            pendingCityRoute=nil;return choose(route)
        }
        #endif
        return [.showMenu]
    }
}

/// Both existing source keys must identify the SAME exact built source. A
/// stale display name, missing key or placeholder is never silently stamped
/// as a valid native version. No save path/installation identity is included.
struct NativeEditionBuild: Equatable, Sendable {
    let version,build,sourceRevision:String
    init?(version:String?,build:String?,canyonSource:String?,citySource:String?) {
        guard let version,let build,let canyonSource,let citySource,canyonSource==citySource,
              Self.validVersion(version),Self.validVersion(build),Self.validSHA(canyonSource) else{return nil}
        self.version=version;self.build=build;self.sourceRevision=canyonSource
    }
    static func validSHA(_ value:String)->Bool {value.utf8.count==40 && value.utf8.allSatisfy{(48...57).contains($0)||(97...102).contains($0)}}
    static func validVersion(_ value:String)->Bool {
        let parts=value.split(separator:".",omittingEmptySubsequences:false)
        return value.utf8.count<=24 && (1...3).contains(parts.count) && parts.allSatisfy{!$0.isEmpty && $0.utf8.allSatisfy{(48...57).contains($0)}}
    }
    var label:String {"Native \(version) (\(build)) · \(sourceRevision.prefix(7))"}
}
