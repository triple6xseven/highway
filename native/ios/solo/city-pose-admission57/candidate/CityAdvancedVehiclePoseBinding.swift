import Foundation

/// X32 prospective read-only advanced grounded visual pose, not a second
/// physical, steering, axle or damping implementation. Current Stage still
/// does not activate this lane. Source City renderer resets presentation
/// when the actual game object's travel/recovery warp changes; physics
/// ticks/time/odometer may remain identical, even across repeated Recover.
@MainActor final class CityAdvancedVehiclePoseBinding {
    struct Run:Equatable {fileprivate let token:UUID}
    struct Frame {
        let pose:CityVehiclePoseFrame
        /// Immutable inspection identity, no lease or physical owner object.
        let physicalOwner:ObjectIdentifier
        let id:UUID
        let displaySeconds:Double
        /// True on an actual committed recovery-warp change since last
        /// successfully sampled display frame. The first sample has no prior
        /// warp but still resets via didReset.
        let didResetForWarp,didReset:Bool
        fileprivate let owner:UUID,run:Run
        fileprivate init(pose:CityVehiclePoseFrame,physicalOwner:ObjectIdentifier,displaySeconds:Double,didResetForWarp:Bool,didReset:Bool,owner:UUID,run:Run,id:UUID){
            self.pose=pose;self.physicalOwner=physicalOwner;self.displaySeconds=displaySeconds;self.didResetForWarp=didResetForWarp;self.didReset=didReset
            self.owner=owner;self.run=run;self.id=id
        }
    }
    private weak var session:CityVehicleSession?
    private let lease:CityTileLease,id=UUID(),binding:CityVehiclePoseBinding
    private var active:Run?,current:Frame?,lastWarp:Int?,busy=false,retired=false
    init(session:CityVehicleSession,lease:CityTileLease)throws {
        self.session=session;self.lease=lease
        // Actual advanced local source recovery policy can only be opened
        // with wall, traffic, street, checkpoint and green-start owners.
        // No guessed policy flag, legacy owner upgrade or source injection.
        guard session.lease==lease,session.snapshot.recoveryWarp != nil,
              session.snapshot.trafficHistory != nil,session.snapshot.checkpointHistory != nil,
              session.snapshot.greenStartHistory != nil else{throw CityVehiclePoseError.unavailableOwner}
        binding=try CityVehiclePoseBinding(session:session,lease:lease)
        _=try live()
    }
    private func live()throws->CityVehicleSession {
        guard !retired,let session,session.lease==lease else{throw CityVehiclePoseError.unavailableOwner}
        let s=session.snapshot
        guard let warp=s.recoveryWarp,warp>=0,
              let traffic=try? session.trafficHistory(lease:lease),
              let wheel=try? session.wheelHistory(lease:lease),
              traffic==s.trafficHistory,wheel==s.patch,
              s.checkpointHistory != nil,s.greenStartHistory != nil,
              session.tileIDs.contains(try CityTileGrid.owner(s.pose.body.x,s.pose.body.z)) else{throw CityVehiclePoseError.unavailableOwner}
        return session
    }
    func begin()throws->Run {
        guard !busy else{throw CityVehiclePoseError.nestedEncoding}
        _=try live()
        guard active==nil else{throw CityVehiclePoseError.invalidSample}
        let run=Run(token:UUID());active=run;return run
    }
    /// Caller supplies display cadence and an explicit mode/reselect cut
    /// only. The wrapper reads its OWN current physical snapshot and actual
    /// travel warp; callers cannot supply arbitrary pose/hit/clock values.
    @discardableResult func sample(run:Run,displaySeconds dt:Double,resetView:Bool=false)throws->Frame {
        guard !busy else{throw CityVehiclePoseError.nestedEncoding}
        guard active==run else{throw CityVehiclePoseError.staleSnapshot}
        let owner=try live(),s=owner.snapshot
        guard let warp=s.recoveryWarp,lastWarp.map({warp >= $0}) ?? true else{throw CityVehiclePoseError.staleSnapshot}
        guard dt.isFinite,(0...0.1).contains(dt),!owner.paused || dt==0 else{throw CityVehiclePoseError.invalidSample}
        // Same source predicate as original City view's newRide. Only
        // committed same-owner travel counts, not a failed Recover,
        // render callback, contact, pause or refused physical step.
        let warpChanged=lastWarp.map{warp != $0} ?? false
        let reset=lastWarp==nil || warpChanged || resetView
        busy=true;defer{busy=false}
        let pose=try binding.sample(s,lease:lease,displaySeconds:dt,resetView:reset)
        // The original binding owns validation of unsupported tumble,
        // airborne, wheel/deflection/heading limits and actual lease.
        // Publish only after its successful sample; failure retains prior
        // visual history, but old frame no longer reads if physical changed.
        let next=Frame(pose:pose,physicalOwner:ObjectIdentifier(owner),displaySeconds:dt,didResetForWarp:warpChanged,didReset:reset,owner:id,run:run,id:UUID())
        lastWarp=warp;current=next;return next
    }
    private func matchesOwner(_ frame:Frame,run:Run)->Bool {
        guard !retired,active==run,frame.run==run,frame.owner==id,current?.id==frame.id,
              let owner=try? live(),frame.physicalOwner==ObjectIdentifier(owner),owner.snapshot==frame.pose.snapshot else{return false}
        return true
    }
    private func matches(_ frame:Frame,run:Run)->Bool {
        guard matchesOwner(frame,run:run)else{return false}
        return (try? binding.withAccepted(frame.pose){_ in true})==true
    }
    /// The original typed pose owner validates the actual support lease,
    /// phase and immutable generation. Recheck after the synchronous
    /// reader too: a separate Stage owner may have changed actual state.
    /// No visual child owner, raw physical lease or writable session escapes.
    func withAccepted<T>(_ frame:Frame,run:Run,_ read:(CityVehiclePoseFrame)throws->T)throws->T? {
        guard !busy else{throw CityVehiclePoseError.nestedEncoding}
        busy=true;defer{busy=false}
        // The real lower guarded read itself performs the exact same
        // lease/generation/snapshot/paused-phase check as the old constant
        // pre-read. No intervening external callback existed before it.
        guard matchesOwner(frame,run:run)else{return nil}
        guard let result=try binding.withAcceptedIfIdle(frame.pose,read)else{return nil}
        // Unchanged complete post-read check, including the actual lower
        // owner; the synchronous reader might have changed physical state.
        return matches(frame,run:run) ? result:nil
    }
    /// Stage/camera owner must call for same-clock pause/resume, lifecycle
    /// cut or mode replacement even if snapshot/warp did not change.
    /// Keep original rack/base/axle phases, unless actual committed travel
    /// forces reset on the next sample. The physical owner is untouched.
    func invalidate()throws {
        guard !busy else{throw CityVehiclePoseError.nestedEncoding}
        active=nil;current=nil
        try binding.invalidateFrame()
    }
    func retire()throws {
        guard !busy else{throw CityVehiclePoseError.nestedEncoding}
        active=nil;current=nil;retired=true;session=nil
        try binding.retire()
    }
}
