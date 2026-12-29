import Foundation
@main @MainActor enum MenuOwnerChecks {
    static func main()throws {
        var n=0
        func check(_ actual:Bool){precondition(actual);n+=1}
        let sha=String(repeating:"a",count:40),build=NativeEditionBuild(version:"0.1.8",build:"39",canyonSource:sha,citySource:sha)!
        let canyon=NativeSoloChoice.downhill(try .init(index:0,layout:1,direction:1))
        let unavailable=NativeSoloLaunchCatalog.choices.filter{ $0 != .city && $0 != canyon }
        check(unavailable.count==157)
        for k in 0..<128 {
            let owner=NativeModeSwitchOwner();var p=NativeSoloEditionMenuPublication(build:build),eligible=false,effects:[NativeEditionEffect]=[]
            let gate=NativeSoloLaunchGate(owner:p.ownerID,currentSnapshot:{p.current(eligible:eligible,owner:owner)},admit:{request in
                effects=p.admit(request,eligible:eligible,owner:owner);return effects.isEmpty ? .refused:.acceptedForPreparation
            })
            check(!p.publish(eligible:false,owner:owner));check(gate.present()==nil)
            eligible=true;check(p.publish(eligible:eligible,owner:owner));let first=gate.present()!
            check(first.offers==[.city:.boundedCityPreview,canyon:.restrictedCanyonPractice]);check(first.driver.vehicleID==31 && first.driver.handling == .sport && first.driver.weather == .clear)
            check(!p.publish(eligible:true,owner:owner));check(gate.present()==first)
            for choice in unavailable {
                do{_=try gate.request(choice,from:first);preconditionFailure("unqualified mode admitted")}catch NativeSoloLaunchFault.unavailable{n+=1}
            }
            // Focus lost and reattached with fresh presentation authority;
            // the old displayed row is permanently stale.
            eligible=false;p.revoke();gate.invalidatePresentation();check(gate.present()==nil)
            eligible=true;check(p.publish(eligible:true,owner:owner));let next=gate.present()!
            check(next.scope.revision>first.scope.revision && next.driver.configuration != first.driver.configuration)
            do{_=try gate.request(.city,from:first);preconditionFailure("old choice accepted")}catch NativeSoloLaunchFault.staleOwner{n+=1}
            let choice:NativeSoloChoice=k%2==0 ? .city:canyon
            check(try gate.request(choice,from:next) == .acceptedForPreparation)
            check(effects.count==1);guard case .prepare(let lease)=effects[0]else{fatalError()}
            check(lease.mode==(k%2==0 ? .city:.downhill));check(owner.heldLease==lease && owner.phase == .preparing(lease))
            check(gate.present()==nil);check(!p.publish(eligible:true,owner:owner));check(owner.choose(.city).isEmpty)
            check(owner.prepared(lease,result:.installed).isEmpty);check(owner.acceptsInteraction(lease));check(!p.publish(eligible:true,owner:owner))
            let drain=owner.returnToMenu(lease);guard case .retire(let ticket,false)=drain.first else{fatalError()}
            check(!p.publish(eligible:true,owner:owner));check(owner.heldLease==lease)
            // The test fixture represents the lower owner's independent
            // receipt. Production still requires the actual GPU drain.
            let evidence=NativeEditionDrainEvidence(preparationSettled:true,callbacksRetired:true,inputRetired:true,submittedWorkDrained:k%4<2,ownedResourcesReleased:true)
            let result=owner.retired(ticket,result:.drained(evidence))
            if evidence.complete {
                check(result==[.showMenu]);check(p.publish(eligible:true,owner:owner));check(gate.present()?.scope.revision==next.scope.revision+1)
            }else{
                check(result.isEmpty);check(!p.publish(eligible:true,owner:owner));check(gate.present()==nil)
            }
            p.retire();gate.retire();check(!p.publish(eligible:true,owner:owner));check(gate.present()==nil)
        }
        let owner=NativeModeSwitchOwner();var invalid=NativeSoloEditionMenuPublication(build:nil)
        check(!invalid.publish(eligible:true,owner:owner));check(invalid.current(eligible:true,owner:owner)==nil)
        // The real Canyon coordinator previously defaulted to Recorded.
        // Verify the exact pre-view path opens only Practice, stays paused,
        // and produces a drive lease only after explicit Resume + evidence.
        for _ in 0..<128 {
            let c=NativeStageModeCoordinator(practiceAdmission:.qualifiedRestrictedZxcSport)
            check(c.configureInitialRestrictedPractice());check(!c.configureInitialRestrictedPractice());check(c.currentMode == .zxcSportPractice && c.outstandingResource==nil && c.activeRun==nil)
            let initial=c.start();guard initial.count==1,case .prepare(let g)=initial[0]else{fatalError()}
            check(g.mode == .zxcSportPractice);check(c.permitsPreparation(g));check(!c.configureInitialRestrictedPractice())
            _=c.prepared(g,result:.readyPaused);check(c.activeRun==nil);check(c.userResume().isEmpty)
            _=c.updateLifecycle(.init(foreground:true,processActive:true,sceneActive:true,visible:true))
            _=c.practiceLayoutObserved(g,.init(phase:.paused,layoutCertified:true,hasFrameLease:false))
            check(c.presentation.status == .practicePaused && c.presentation.playPauseTitle=="Resume");check(c.activeRun==nil)
            let request=c.userResume();guard request.count==1,case .resumePractice(let op)=request[0]else{fatalError()}
            check(c.permitsOperation(op) && c.activeRun==nil)
            let observed=c.practiceResumed(op,result:.init(resumed:true,observation:.init(phase:.driving,layoutCertified:true,hasFrameLease:true)))
            check(observed.contains(where:{if case .drawing(_,let r?)=$0{return c.accepts(r)};return false}))
            _=c.userPause();check(c.activeRun==nil)
            let unavailable=NativeStageModeCoordinator(practiceAdmission:.unavailable)
            check(!unavailable.configureInitialRestrictedPractice() && unavailable.outstandingResource==nil)
            let already=NativeStageModeCoordinator(practiceAdmission:.qualifiedRestrictedZxcSport);_=already.start()
            check(!already.configureInitialRestrictedPractice() && already.currentMode == .recordedPreview)
            let failed=NativeStageModeCoordinator(practiceAdmission:.qualifiedRestrictedZxcSport);check(failed.configureInitialRestrictedPractice())
            guard case .prepare(let broken)=failed.start().first else{fatalError()}
            let drain=failed.prepared(broken,result:.failed(.invalidScene));check(failed.currentMode == .zxcSportPractice && failed.activeRun==nil)
            check(drain.count==1);guard case .retire(let t)=drain[0]else{fatalError()}
            check(failed.retired(t,result:.drained(.init(preparationSettled:true,callbacksRetired:true,bindingRetired:true,submittedWorkDrained:true,ownedResourcesReleased:true))).isEmpty)
            check(failed.currentMode == .zxcSportPractice && failed.outstandingResource==nil)
        }
        let path=URL(fileURLWithPath:CommandLine.arguments[1]);let exact=try SliceAsset.load(from:path)
        check(NativeSoloCanyonPracticeAsset.matches(exact))
        let fixture=try JSONSerialization.jsonObject(with:Data(contentsOf:path)) as! [String:Any]
        for (group,key,value) in [("route","id","foreign" as Any),("route","index",2 as Any),("route","layout",2 as Any),("route","direction",-1 as Any),("vehicle","id",1 as Any)] {
            var changed=fixture,record=changed[group] as! [String:Any];record[key]=value;changed[group]=record
            check(!NativeSoloCanyonPracticeAsset.matches(try SliceAsset.decode(data:JSONSerialization.data(withJSONObject:changed))))
        }
        print("ASHLEY_NATIVE_MENU_OWNER_PASS assertions=\(n) originalChoices=159 offered=2 realModeOwner=true unavailableRefused=true directPractice=true assetIdentity=true noUIKit=true noGPU=true")
    }
}
