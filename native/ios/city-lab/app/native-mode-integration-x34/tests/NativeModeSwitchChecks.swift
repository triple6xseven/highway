import Foundation

@main struct NativeModeSwitchChecks {
    static let full=NativeEditionDrainEvidence(preparationSettled:true,callbacksRetired:true,inputRetired:true,submittedWorkDrained:true,ownedResourcesReleased:true)
    static func prepare(_ effects:[NativeEditionEffect])->NativeEditionLease {
        guard effects.count==1,case .prepare(let lease)=effects[0]else{fatalError("expected one preparation")};return lease
    }
    static func retire(_ effects:[NativeEditionEffect],retry:Bool=false)->NativeEditionRetirement {
        guard effects.count==1,case .retire(let ticket,let actual)=effects[0],actual==retry else{fatalError("expected one retirement")};return ticket
    }
    @MainActor static func actualCanyonRoundTrip() {
        // Exercise the real lower-level Canyon transition owner, not a
        // second Downhill lifecycle. The outer host never sees its internal
        // Recorded↔Practice generation as another app mode/queue owner.
        let outer=NativeModeSwitchOwner(),canyon=NativeStageModeCoordinator(practiceAdmission:.qualifiedRestrictedZxcSport)
        let down=prepare(outer.choose(.downhill));precondition(outer.prepared(down,result:.installed).isEmpty)
        guard case .prepare(let recorded)=canyon.start().first else{fatalError("Canyon start")}
        _=canyon.prepared(recorded,result:.readyPaused)
        let changes=canyon.select(.zxcSportPractice)
        guard let innerRetire=changes.compactMap({e->NativeStageRetirement? in if case .retire(let t)=e{return t};return nil}).first else{fatalError("actual Canyon mode transition")}
        let partial=NativeStageDrainEvidence(preparationSettled:true,callbacksRetired:true,bindingRetired:true,submittedWorkDrained:false,ownedResourcesReleased:false)
        precondition(canyon.retired(innerRetire,result:.drained(partial)).isEmpty)
        precondition(canyon.outstandingResource==recorded && outer.heldLease==down && outer.choose(.city).isEmpty)
        let internalRetry=canyon.retryCleanup();guard case .retire(let ticket)=internalRetry.first else{fatalError("actual Canyon retry")}
        let innerFull=NativeStageDrainEvidence(preparationSettled:true,callbacksRetired:true,bindingRetired:true,submittedWorkDrained:true,ownedResourcesReleased:true)
        guard case .prepare(let practice)=canyon.retired(ticket,result:.drained(innerFull)).last else{fatalError("actual Canyon Practice setup")}
        _=canyon.prepared(practice,result:.readyPaused)
        precondition(outer.heldLease==down && canyon.currentMode == .zxcSportPractice)
        let outRetire=retire(outer.returnToMenu(down));let close=canyon.close()
        guard let canyonClose=close.compactMap({e->NativeStageRetirement? in if case .retire(let t)=e{return t};return nil}).first else{fatalError("Canyon close")}
        precondition(!canyon.isRetired && outer.choose(.city).isEmpty)
        _=canyon.retired(canyonClose,result:.drained(innerFull));precondition(canyon.isRetired)
        // A real UIKit adapter uses actual slot/permit/callback release in
        // addition to coordinator.isRetired; the host test has no GPU.
        precondition(outer.retired(outRetire,result:.drained(full))==[.showMenu])
        let city=prepare(outer.choose(.city));_ = outer.prepared(city,result:.installed)
        precondition(outer.retired(outRetire,result:.drained(full)).isEmpty && outer.acceptsInteraction(city))
        let cityClose=retire(outer.returnToMenu(city));precondition(outer.choose(.downhill).isEmpty)
        precondition(outer.retired(cityClose,result:.drained(full))==[.showMenu])
        let newDown=prepare(outer.choose(.downhill));precondition(newDown != down)
    }
    @MainActor static func main() {
        actualCanyonRoundTrip()
        for mode in NativeEditionMode.allCases {
            for i in 0..<5 {
                let a=NativeModeSwitchOwner(),lease=prepare(a.choose(mode));_ = a.prepared(lease,result:.installed)
                let t=retire(a.returnToMenu(lease));let x=(0..<5).map{$0 != i}
                let e=NativeEditionDrainEvidence(preparationSettled:x[0],callbacksRetired:x[1],inputRetired:x[2],submittedWorkDrained:x[3],ownedResourcesReleased:x[4])
                precondition(a.retired(t,result:.drained(e)).isEmpty && a.heldLease==lease)
                precondition(a.phase == .blocked(t,retryable:false) && a.choose(.city).isEmpty && a.retryRetirement().isEmpty)
            }
        }
        let retry=NativeModeSwitchOwner(),a=prepare(retry.choose(.downhill));_ = retry.prepared(a,result:.installed)
        let old=retire(retry.returnToMenu(a));_ = retry.retired(old,result:.blocked(retryable:true))
        let new=retire(retry.retryRetirement(),retry:true);precondition(old != new && old.lease==new.lease)
        precondition(retry.retired(old,result:.drained(full)).isEmpty && retry.choose(.city).isEmpty)
        precondition(retry.retired(new,result:.drained(full))==[.showMenu])
        let cancelled=NativeModeSwitchOwner(),preparing=prepare(cancelled.choose(.city));precondition(cancelled.close().isEmpty)
        precondition(cancelled.phase == .waitingForPreparation(preparing) && cancelled.choose(.downhill).isEmpty)
        let pending=retire(cancelled.prepared(preparing,result:.installed))
        precondition(cancelled.retired(pending,result:.drained(full))==[.closed] && cancelled.phase == .closed)
        let noAlloc=NativeModeSwitchOwner(),none=prepare(noAlloc.choose(.city));_ = noAlloc.close()
        precondition(noAlloc.prepared(none,result:.neverConstructed)==[.closed])
        let foreign=NativeModeSwitchOwner(),f=prepare(foreign.choose(.city));_ = foreign.prepared(f,result:.installed);let foreignTicket=retire(foreign.returnToMenu(f))
        let actual=NativeModeSwitchOwner(),g=prepare(actual.choose(.city));_ = actual.prepared(g,result:.installed);let current=retire(actual.returnToMenu(g))
        precondition(actual.retired(foreignTicket,result:.drained(full)).isEmpty)
        precondition(actual.retired(current,result:.drained(full))==[.showMenu])
        // 10,000 repeated exact exclusive transitions; stale duplicate
        // lifecycle/touch effects never grant authority to a new child.
        let stress=NativeModeSwitchOwner();var prior:NativeEditionRetirement?
        for i in 0..<10_000 {
            let lease=prepare(stress.choose(i%2==0 ? .downhill:.city))
            precondition(stress.choose(.city).isEmpty)
            if let prior {precondition(stress.retired(prior,result:.drained(full)).isEmpty)}
            _=stress.prepared(lease,result:.installed)
            let t=retire(stress.returnToMenu(lease));precondition(!stress.acceptsInteraction(lease) && stress.heldLease==lease)
            precondition(stress.retired(t,result:.drained(full))==[.showMenu]);prior=t
        }
        let stamp=String(repeating:"a",count:40),b=NativeEditionBuild(version:"0.1.3",build:"34",canyonSource:stamp,citySource:stamp)
        precondition(b?.label=="Native 0.1.3 (34) · aaaaaaa")
        for bad in ["\(stamp)1",String(repeating:"A",count:40),"$(GITHUB_SHA)","/private/path"] {
            precondition(NativeEditionBuild(version:"0.1.3",build:"34",canyonSource:bad,citySource:bad)==nil)
        }
        precondition(NativeEditionBuild(version:"0.1.3",build:"34",canyonSource:stamp,citySource:String(repeating:"b",count:40))==nil)
        precondition(NativeEditionBuild(version:"0..1",build:"34",canyonSource:stamp,citySource:stamp)==nil)
        precondition(NativeEditionBuild(version:"0.1.3",build:nil,canyonSource:stamp,citySource:stamp)==nil)
        print("PASS Native mode outer ownership, actual Canyon Recorded/Practice reducer, 10,000 handoffs, all five partial drain negatives, source/version dual-key identity")
    }
}
