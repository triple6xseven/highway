import Foundation
import Dispatch

/// No Apple platform objects are present. Test actual production extracted
/// synchronized admission/idle/retirement code with explicit host terminal
/// events, plus unchanged mode and lifecycle owners.
final class SignalBox:@unchecked Sendable{
    private let lock=NSLock()
    private var values:[UUID]=[]
    func record(_ id:UUID){lock.lock();values.append(id);lock.unlock()}
    func read()->[UUID]{lock.lock();defer{lock.unlock()};return values}
}
@main @MainActor enum BackgroundDrawableChecks {
    static var checks=0
    static func check(_ v:Bool,_ what:String){checks+=1;if !v{fatalError(what)}}
    static func need<T>(_ v:T?,_ what:String)->T{guard let x=v else{fatalError(what)};checks+=1;return x}
    static func start(_ admission:NativeRenderCompletion,_ release:inout NativeDrawableReleaseEpoch,_ box:SignalBox)->UUID {
        let id=need(release.request(),"new background ticket")
        check(admission.observeIdle(id,notify:{[box] value in box.record(value)}),"exact idle observation")
        return id
    }
    static func resolved(_ release:inout NativeDrawableReleaseEpoch,_ id:UUID,_ tracker:NativeRenderCompletion,
                         background:Bool=true,sameView:Bool=true,paused:Bool=true)->Bool {
        release.resolve(id,stillBackground:background,sameView:sameView,paused:paused,idle:tracker.idleForDrawableRelease())
    }
    static func terminal(_ tracker:NativeRenderCompletion,_ success:Bool=true,epoch:UInt64?=nil){
        _=tracker.complete(.init(success),liveEpoch:epoch)
    }
    static func validateRetirement(_ t:NativeRenderCompletion,_ expected:Int,_ abandoned:Int,_ failed:Int) async {
        t.stopAdmission()
        let count=await t.drain()
        check(count.admissionClosed && count.inFlightFrames==0,"actual closed counter")
        check(count.admittedFrames==expected && count.abandonedFrames==abandoned && count.completedGPUFrames==expected-abandoned && count.failedGPUFrames==failed,"exact accounting")
        check(!t.tryAcquire() && !t.idleForDrawableRelease(),"retirement forbids draw and background trim")
        check(!t.observeIdle(UUID()){_ in fatalError("retired observer")}, "no idle waiter on retired owner")
    }
    static func main()async{
        var releases=0,cancels=0,stale=0,cycles=0,simultaneous=0
        // Every case uses the actual isolated completion class and exact
        // single background epoch. Actual GPU terminal is NOT simulated:
        // the explicit host terminal events test only the app's bookkeeping.
        for n in 0..<20_000 {
            let tracker=NativeRenderCompletion(vehicleID:31,liveMode:true)
            var epoch=NativeDrawableReleaseEpoch()
            let box=SignalBox()
            var admitted=0,abandoned=0,failed=0
            let k=n%10
            if k != 0 && k != 9{
                for _ in 0..<(k%3+1){check(tracker.tryAcquire(),"actual admission count");admitted+=1}
            }
            let id=start(tracker,&epoch,box)
            check(epoch.request()==nil,"one background ticket, repeated background doesn't reallocate")
            if admitted>0 {check(box.read().isEmpty && !tracker.idleForDrawableRelease(),"no release with pending command")}
            switch k{
            case 0:
                check(box.read()==[id],"idle immediately but not auto release")
                check(resolved(&epoch,id,tracker),"one exact idle reclaim")
                check(!resolved(&epoch,id,tracker),"duplicate idle refused")
                releases+=1
            case 1:
                // Multiple real admitted slots, one abandoned before submit.
                check(!tracker.observeIdle(UUID()){_ in fatalError("second idle observer")},"one retained waiter")
                tracker.abandon();abandoned+=1
                check(box.read().isEmpty,"remaining GPU receipt still pending")
                for _ in abandoned..<admitted{terminal(tracker)}
                check(box.read()==[id] && resolved(&epoch,id,tracker),"all slots terminal then trim")
                releases+=1
            case 2:
                // Foreground cancels while command pending, then another
                // real background cut may attach a new independent ticket.
                check(epoch.revoke()==id,"foreground old ticket");tracker.cancelIdle(id);cancels+=1
                let new=start(tracker,&epoch,box)
                tracker.cancelIdle(id) // stale cancellation cannot erase new
                for _ in 0..<admitted{terminal(tracker)}
                check(box.read()==[new],"same actual new idle lease")
                check(!resolved(&epoch,id,tracker),"stale exact old ticket")
                check(resolved(&epoch,new,tracker),"new background may reclaim")
                stale+=1;releases+=1
            case 3:
                for _ in 0..<admitted{terminal(tracker)}
                check(box.read()==[id],"idle notice arrived")
                check(epoch.revoke()==id,"foreground before delivery");tracker.cancelIdle(id);cancels+=1
                let new=start(tracker,&epoch,box)
                check(box.read()==[id,new],"new idle notification")
                check(!resolved(&epoch,id,tracker),"delayed old signal cannot trim replacement")
                check(resolved(&epoch,new,tracker),"exact new ticket")
                releases+=1;stale+=1
            case 4:
                for _ in 0..<admitted{terminal(tracker)}
                check(box.read()==[id],"idle notice")
                // Even if no scene foreground event delivered yet, exact
                // live source check refuses release after real foreground.
                check(!resolved(&epoch,id,tracker,background:false),"fresh actual foreground is authoritative")
                check(!resolved(&epoch,id,tracker),"refused notification cannot be reused")
                stale+=1
            case 5:
                check(admitted==3 && !tracker.tryAcquire(),"real bounded three-flight ceiling")
                // One failed real terminal also frees its slot for resource
                // drain. Existing failure epoch behavior stays unchanged.
                terminal(tracker,false,epoch:0);failed+=1
                check(!tracker.tryAcquire(),"current live failure still refuses draw")
                check(box.read().isEmpty,"remaining admitted slots not terminal")
                for _ in 1..<admitted{terminal(tracker,true,epoch:0)}
                check(box.read()==[id] && resolved(&epoch,id,tracker),"failed plus success all terminal")
                releases+=1
            case 6:
                // Mode retirement and background race. Do not trim during
                // permanent resource retirement or create a newer mode.
                check(epoch.revoke()==id,"retirement cuts exact request");tracker.cancelIdle(id);cancels+=1
                tracker.stopAdmission()
                let waiting=Task{await tracker.drain()}
                for _ in 0..<admitted{terminal(tracker)}
                let count=await waiting.value
                check(count.admittedFrames==admitted && count.inFlightFrames==0 && count.admissionClosed,"actual async drain evidence")
                check(box.read().isEmpty && !resolved(&epoch,id,tracker),"retirement stale trim cannot touch detached view")
                stale+=1
            case 7:
                for _ in 0..<admitted{terminal(tracker)}
                check(box.read()==[id],"idle notice")
                check(!resolved(&epoch,id,tracker,sameView:false),"foreign delegate refused")
                check(!resolved(&epoch,id,tracker),"no retry old view")
                stale+=1
            case 8:
                for _ in 0..<admitted{terminal(tracker)}
                check(box.read()==[id],"idle notice")
                check(!resolved(&epoch,id,tracker,paused:false),"active view refused")
                stale+=1
            default:
                // Idle signal queued, a new draw sneaks in before delivery:
                // independently rechecking actual census refuses early trim.
                check(box.read()==[id] && tracker.tryAcquire(),"new actual admission after notification")
                admitted+=1
                check(!resolved(&epoch,id,tracker),"real count revalidated at consumption")
                terminal(tracker);stale+=1
            }
            if let pending=epoch.revoke(){tracker.cancelIdle(pending)}
            await validateRetirement(tracker,admitted,abandoned,failed)
            cycles+=1
        }
        // Terminal/cancel races, one pending idle waiter. Order can vary,
        // but no duplicate notices, no retained observer after retirement.
        for _ in 0..<1_000{
            let tracker=NativeRenderCompletion(vehicleID:31,liveMode:false)
            var epoch=NativeDrawableReleaseEpoch()
            let box=SignalBox()
            check(tracker.tryAcquire(),"one actual admitted slot")
            let id=start(tracker,&epoch,box)
            check(epoch.revoke()==id,"controller cut before callback consumption")
            DispatchQueue.concurrentPerform(iterations:2){i in
                if i==0{tracker.cancelIdle(id)}
                else{_ = tracker.complete(.init(true))}
            }
            let received=box.read()
            check(received.isEmpty || received==[id],"at most one real idle notice racing cancel")
            check(!resolved(&epoch,id,tracker),"stale raced notice cannot reclaim")
            let new=start(tracker,&epoch,box)
            check(box.read().last==new && resolved(&epoch,new,tracker),"fresh idle request after race")
            await validateRetirement(tracker,1,0,0)
            simultaneous+=1
        }

        // Real unchanged NativeStageModeCoordinator and exact StageController
        // foreground edge predicates. These are host-only lifecycle receipts,
        // not touch authentication or real OS notifications.
        let active=NativeStageLifecycle(foreground:true,processActive:true,sceneActive:true,visible:true)
        let inactive=NativeStageLifecycle(foreground:true,processActive:false,sceneActive:false,visible:true)
        let hidden=NativeStageLifecycle(foreground:true,processActive:true,sceneActive:true,visible:false)
        let background=NativeStageLifecycle(foreground:false,processActive:false,sceneActive:false,visible:true)
        var lifeEdges=0,modeSwitches=0
        for n in 0..<2_000{
            let owner=NativeStageModeCoordinator(practiceAdmission:.qualifiedRestrictedZxcSport)
            let live=n%2==0
            if live{check(owner.configureInitialRestrictedPractice(),"actual practice initial")}
            _=owner.updateLifecycle(active)
            let prepare=owner.start()
            guard prepare.count==1,case .prepare(let g)=prepare[0]else{fatalError("actual prepare ticket")}
            _=owner.prepared(g,result:.readyPaused)
            if live{
                _=owner.practiceLayoutObserved(g,.init(phase:.paused,layoutCertified:true,hasFrameLease:false))
                let resume=owner.userResume()
                guard resume.count==1,case .resumePractice(let op)=resume[0]else{fatalError("actual resume ticket")}
                _=owner.practiceResumed(op,result:.init(resumed:true,observation:.init(phase:.driving,layoutCertified:true,hasFrameLease:true)))
            }else if n%4==1{_ = owner.userPause()}
            // Screenshot-like inactive OR nonvisible but still foreground
            // cannot request background attachment release.
            let interruption=n%3==0 ? hidden:inactive
            check(!ExactLifecycleEdges.request(prior:active,actual:interruption) && !ExactLifecycleEdges.cancel(prior:active,actual:interruption),"no reclaim on foreground interruption")
            _=owner.updateLifecycle(interruption)
            check(ExactLifecycleEdges.request(prior:interruption,actual:background),"real background edge")
            _=owner.updateLifecycle(background)
            check(!ExactLifecycleEdges.request(prior:background,actual:background),"duplicate background")
            check(ExactLifecycleEdges.cancel(prior:background,actual:inactive),"foreground cancels before any active render")
            _=owner.updateLifecycle(inactive)
            let effects=owner.updateLifecycle(active)
            if live {
                check(!effects.contains(where:{if case .resumePractice=$0{return true};return false}) && owner.activeRun==nil,"no forced practice Resume")
            }else if n%4==1{check(owner.activeRun==nil,"user recorded pause preserved")}
            lifeEdges+=1
            let retiring=owner.close()
            guard let ret=retiring.compactMap({e->NativeStageRetirement? in if case .retire(let t)=e{return t};return nil}).first else{fatalError("actual retirement ticket")}
            // An idle attachment notification is never full resource drain.
            let partial=NativeStageDrainEvidence(preparationSettled:true,callbacksRetired:true,bindingRetired:true,submittedWorkDrained:true,ownedResourcesReleased:false)
            _=owner.retired(ret,result:.drained(partial))
            check(!owner.isRetired && owner.outstandingResource==g,"partial disposal cannot hand off")
            let retry=owner.retryCleanup()
            guard retry.count==1,case .retire(let newer)=retry[0]else{fatalError("actual new cleanup retry")}
            let all=NativeStageDrainEvidence(preparationSettled:true,callbacksRetired:true,bindingRetired:true,submittedWorkDrained:true,ownedResourcesReleased:true)
            _=owner.retired(ret,result:.drained(all))
            check(owner.outstandingResource==g,"old terminal cleanup cannot close newer attempt")
            _=owner.retired(newer,result:.drained(all))
            check(owner.isRetired && owner.outstandingResource==nil,"actual outer handoff after full drain")
            modeSwitches+=1
        }
        print("BACKGROUND_DRAWABLE_SOURCE_PASS cycles=\(cycles) raced=\(simultaneous) validReleaseDecisions=\(releases) cancellations=\(cancels) staleOrRefused=\(stale) actualLifecycleSequences=\(lifeEdges) ownerRetireSequences=\(modeSwitches) checks=\(checks) AppleGPU=false physicalIPhone=false")
    }
}
