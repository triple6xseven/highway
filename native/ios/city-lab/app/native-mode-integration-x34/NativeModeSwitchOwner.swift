import Foundation

/// The outer app owns a *whole* mode family, not the underlying Canyon or
/// City runs. Canyon retains its actual Recorded/Practice coordinator and
/// City retains its actual physics/input/Metal stage. A menu owns neither.
enum NativeEditionMode: String, Sendable, CaseIterable { case downhill, city }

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
            guard evidence.complete else{phase = .blocked(ticket,retryable:false);return []}
            return finish()
        case .blocked(let retryable):phase = .blocked(ticket,retryable:retryable);return []
        }
    }
    func retryRetirement()->[NativeEditionEffect] {
        guard case .blocked(let ticket,true)=phase else{return []}
        return beginRetirement(ticket.lease,retry:true)
    }
    private func finish()->[NativeEditionEffect] {
        if closeRequested {phase = .closed;return [.closed]}
        phase = .menu;return [.showMenu]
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

/// The exact same admission drives the displayed buttons and action handler.
/// This does not bypass missing build, inactive UIKit or predecessor drain.
enum NativeEditionForegroundAdmission {
    static func focused(phaseActive:Bool,sceneActive:Bool,appActive:Bool)->Bool {phaseActive && sceneActive && appActive}
    static func canChoose(focused:Bool,buildValid:Bool,menu:Bool,slotEmpty:Bool)->Bool {focused && buildValid && menu && slotEmpty}
}
