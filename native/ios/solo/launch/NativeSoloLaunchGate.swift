import Foundation

/// Value supplied by the actual existing menu/stage owner. A configuration
/// token changes whenever the underlying selected driver/setup changes, even
/// when the user selects A → B → A again. Never a second profile or save store.
struct NativeSoloDriver: Hashable, Sendable {
    enum Handling:String, Sendable { case sport,classic,pro,noobies,downhill,adrenaline,personal }
    enum Weather:String, Sendable { case clear,rain,mist,cycle,mix }
    let vehicleID:Int, handling:Handling, weather:Weather, configuration:UUID
    init(vehicleID:Int,handling:Handling,weather:Weather,configuration:UUID)throws {
        guard (0..<33).contains(vehicleID) else{throw NativeSoloLaunchFault.invalidDriver}
        self.vehicleID=vehicleID;self.handling=handling;self.weather=weather;self.configuration=configuration
    }
}
struct NativeSoloLaunchSnapshot: Equatable, Sendable {
    enum Qualification:String, Equatable, Sendable {
        case restrictedCanyonPractice, boundedCityPreview, qualifiedSolo
        var label:String {
            switch self {
            case .restrictedCanyonPractice:return "Restricted ZXC Sport practice"
            case .boundedCityPreview:return "Bounded City preview"
            case .qualifiedSolo:return "Solo"
            }
        }
    }
    struct Scope: Equatable, Sendable { let owner:UUID; let revision:UInt64 }
    let scope:Scope, sourceRevision:String, driver:NativeSoloDriver
    /// Only actual owner-admitted destinations appear. Missing entries are
    /// visible in catalog as unavailable; they never fall through to Canyon.
    let offers:[NativeSoloChoice:Qualification]
    init(scope:Scope,sourceRevision:String,driver:NativeSoloDriver,offers:[NativeSoloChoice:Qualification])throws {
        guard sourceRevision.utf8.count==40,
              sourceRevision.utf8.allSatisfy({(48...57).contains($0)||(97...102).contains($0)}),
              offers.count<=NativeSoloLaunchCatalog.choices.count else {throw NativeSoloLaunchFault.invalidSnapshot}
        for (choice,qualification) in offers {
            guard choice.valid else {throw NativeSoloLaunchFault.invalidSnapshot}
            switch qualification {
            case .restrictedCanyonPractice:
                guard case let .downhill(p)=choice,p.index==0,p.layout==1,p.direction == .downhill,
                      driver.vehicleID==31,driver.handling == .sport,driver.weather == .clear else {throw NativeSoloLaunchFault.invalidSnapshot}
            case .boundedCityPreview:
                guard choice == .city,driver.vehicleID==31,driver.handling == .sport,driver.weather == .clear else {throw NativeSoloLaunchFault.invalidSnapshot}
            case .qualifiedSolo: break // Future owner-provided qualification, never inferred here.
            }
        }
        self.scope=scope;self.sourceRevision=sourceRevision;self.driver=driver;self.offers=offers
    }
}

/// Created only after inspecting a current admission snapshot. This is a
/// launch *request*, not an installed or playable-stage receipt.
struct NativeSoloLaunchRequest: Equatable, Sendable {
    let snapshot:NativeSoloLaunchSnapshot
    let choice:NativeSoloChoice
    let qualification:NativeSoloLaunchSnapshot.Qualification
    fileprivate init(snapshot:NativeSoloLaunchSnapshot,choice:NativeSoloChoice,qualification:NativeSoloLaunchSnapshot.Qualification){
        self.snapshot=snapshot;self.choice=choice;self.qualification=qualification
    }
}

/// The one actual Stage owner supplies currentSnapshot only while its menu is
/// attached, foreground, and its exclusive lower mode slot is empty/drained.
/// admit MUST synchronously recheck exact scope + driver + choice against that
/// actual owner, then use its existing preparation/retirement coordinator. It
/// may report acceptedForPreparation only; no resume or presentation is minted.
@MainActor final class NativeSoloLaunchGate {
    enum Disposition: Equatable { case acceptedForPreparation, refused }
    typealias Read = @MainActor () -> NativeSoloLaunchSnapshot?
    typealias Admit = @MainActor (NativeSoloLaunchRequest) -> Disposition
    private let owner:UUID, read:Read, admit:Admit
    private var latest:NativeSoloLaunchSnapshot?, live=false, consumed=false, busy=false, retired=false
    init(owner:UUID,currentSnapshot:@escaping Read,admit:@escaping Admit){ self.owner=owner;read=currentSnapshot;self.admit=admit }
    private func observe()throws->NativeSoloLaunchSnapshot {
        guard !retired else {throw NativeSoloLaunchFault.retired}
        guard let next=read(),!retired else{live=false;throw NativeSoloLaunchFault.inactive}
        guard next.scope.owner==owner else{live=false;throw NativeSoloLaunchFault.staleOwner}
        if let latest {
            guard next.sourceRevision==latest.sourceRevision,next.scope.revision>=latest.scope.revision else{live=false;throw NativeSoloLaunchFault.staleOwner}
            if next.scope.revision==latest.scope.revision {
                guard live,next==latest else{live=false;throw NativeSoloLaunchFault.staleOwner}
            } else {self.latest=next;live=true;consumed=false}
        }else {latest=next;live=true;consumed=false}
        return next
    }
    /// A temporarily unavailable owner must advance its revision before the
    /// menu can recover; no stale touch is rearmed after background or loss.
    func present()->NativeSoloLaunchSnapshot? {
        guard !busy,!retired else{return nil}
        busy=true;defer{busy=false}
        guard let value=try? observe(),!consumed else{return nil};return value
    }
    /// Owner calls this on scene/pause/driver-generation change EVEN if no UI
    /// read occurs while inactive. Retained old actions then cannot launch.
    func invalidatePresentation(){live=false}
    func retire(){retired=true;live=false}
    func request(_ choice:NativeSoloChoice,from shown:NativeSoloLaunchSnapshot)throws->Disposition {
        guard !busy else{throw NativeSoloLaunchFault.busy}
        busy=true;defer{busy=false}
        let actual=try observe()
        guard shown==actual else{throw NativeSoloLaunchFault.staleOwner}
        guard !consumed else{throw NativeSoloLaunchFault.alreadyRequested}
        guard let qualification=actual.offers[choice] else{throw NativeSoloLaunchFault.unavailable}
        // A request, including a refusal, consumes the exact old generation.
        // The Stage owner republishes a NEW revision to permit another launch.
        consumed=true
        return admit(.init(snapshot:actual,choice:choice,qualification:qualification))
    }
}
