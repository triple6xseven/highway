import Foundation
@main @MainActor enum SettingsOwnerChecks {
    static func main()throws {
        var assertions=0
        func check(_ ok:Bool){precondition(ok);assertions+=1}
        func refusal(_ block:()throws->Void){do{try block();fatalError("stale or invalid settings accepted")}catch{assertions+=1}}
        let fm=FileManager.default
        let root=fm.temporaryDirectory.appendingPathComponent("hwy-settings-(UUID())")
        defer{try? fm.removeItem(at:root)}
        let store=NativeSoloSettingsStore(directory:root,reducedMotion:false)
        let file=root.appendingPathComponent("Highway.SoloSettings.v1/settings.hgs")
        let fresh=try store.read()
        check(fresh.revision==0);check(!fm.fileExists(atPath:root.path))
        check(NativeSoloAppliedPreferences(fresh.settings) == .factory)
        // Existing unsupported options must survive every supported edit.
        var existing=fresh.settings
        existing.lens = .og;existing.ogStrength = -70;existing.graphics.quality = .ultra
        existing.graphics.adaptiveQuality=false;existing.camera="chase";existing.music=false
        existing.handling = .noobies
        let prior=try store.save(existing,replacing:fresh)
        var admission=NativeSoloSettingsAdmission(),eligible=false
        check(admission.begin(eligible:false,exactSnapshot:true)==nil)
        check(admission.begin(eligible:true,exactSnapshot:false)==nil)
        eligible=true
        for size in NativeSoloSettings.interfaceChoices {
            for sound in [true,false] {
                let initial=try store.read(),bytes=try Data(contentsOf:file)
                let token=admission.begin(eligible:eligible,exactSnapshot:true)!
                check(admission.active==token)
                check(admission.begin(eligible:true,exactSnapshot:true)==nil)
                let session=try NativeSoloSettingsSession(store:store,isCurrent:{admission.accepts(token,eligible:eligible)})
                let start=session.draft
                var next=start.settings;next.interfaceScale=size;next.effects=sound
                let draft=try session.preview(next,using:start)
                check(try Data(contentsOf:file)==bytes)
                var invalid=next;invalid.interfaceScale=111
                refusal{_=try session.preview(invalid,using:draft)}
                if draft != start {refusal{_=try session.confirm(start)}}
                let saved=try session.confirm(draft)
                check(saved.settings==next);check(try store.read()==saved)
                check(saved.revision==initial.revision+(initial.settings==next ? 0:1))
                let applied=NativeSoloAppliedPreferences(saved.settings)
                check(applied.interfaceScale==size && applied.scale == Double(size)/100)
                check(applied.permitsAudio(42)==(sound ? 42:nil))
                check(saved.settings.lens==existing.lens && saved.settings.ogStrength==existing.ogStrength)
                check(saved.settings.graphics==existing.graphics && saved.settings.handling==existing.handling && saved.settings.music==existing.music)
                refusal{_=try session.confirm(draft)}
                check(admission.end(token));check(!admission.end(token))
            }
        }
        check(prior.revision==1)
        // Scope loss, stale callbacks and Cancel never persist.
        for _ in 0..<128 {
            eligible=true
            let a=admission.begin(eligible:true,exactSnapshot:true)!
            let session=try NativeSoloSettingsSession(store:store,isCurrent:{admission.accepts(a,eligible:eligible)})
            let bytes=try Data(contentsOf:file)
            var wanted=session.draft.settings;wanted.effects.toggle()
            let draft=try session.preview(wanted,using:session.draft)
            eligible=false;admission.revoke()
            refusal{_=try session.confirm(draft)}
            eligible=true
            let b=admission.begin(eligible:true,exactSnapshot:true)!
            check(!admission.accepts(a,eligible:true));check(admission.accepts(b,eligible:true))
            refusal{_=try session.confirm(draft)}
            check(!admission.end(a));session.cancel()
            check(try Data(contentsOf:file)==bytes)
            let current=try NativeSoloSettingsSession(store:store,isCurrent:{admission.accepts(b,eligible:eligible)})
            current.cancel();refusal{_=try current.confirm(current.draft)}
            check(admission.end(b))
        }
        let a=admission.begin(eligible:true,exactSnapshot:true)!
        let first=try NativeSoloSettingsSession(store:store,isCurrent:{admission.accepts(a,eligible:eligible)})
        let second=try NativeSoloSettingsSession(store:store,isCurrent:{admission.accepts(a,eligible:eligible)})
        var next=first.draft.settings;next.effects.toggle()
        let commit=try first.preview(next,using:first.draft);_=try first.confirm(commit)
        refusal{_=try second.confirm(second.draft)}
        admission.retire();check(admission.active==nil);check(admission.begin(eligible:true,exactSnapshot:true)==nil)
        check(!admission.accepts(a,eligible:true))
        let invalid=Data([72,71,83,79,2,0,0,0,1,2,3,4,5])
        try invalid.write(to:file)
        refusal{_=try store.read()};refusal{_=try store.save(existing,replacing:fresh)}
        check(try Data(contentsOf:file)==invalid)
        // Actual edition/menu gate must not grant a Stage while settings
        // is visible, even when a retained launch callback has a valid old row.
        let sha=String(repeating:"a",count:40)
        let build=NativeEditionBuild(version:"0.1.8",build:"39",canyonSource:sha,citySource:sha)!
        for _ in 0..<64 {
            let mode=NativeModeSwitchOwner()
            var route=NativeSoloSettingsAdmission()
            var publication=NativeSoloEditionMenuPublication(build:build)
            let gate=NativeSoloLaunchGate(owner:publication.ownerID,currentSnapshot:{
                publication.current(eligible:route.active==nil,owner:mode)
            },admit:{request in
                let result=publication.admit(request,eligible:route.active==nil,owner:mode)
                return result.isEmpty ? .refused:.acceptedForPreparation
            })
            check(publication.publish(eligible:true,owner:mode))
            let old=gate.present()!
            let exact=publication.current(eligible:true,owner:mode)==old
            let token=route.begin(eligible:true,exactSnapshot:exact)!
            publication.revoke();gate.invalidatePresentation()
            check(gate.present()==nil)
            refusal{_=try gate.request(.city,from:old)}
            check(mode.heldLease==nil && mode.phase == .menu)
            check(route.end(token));check(publication.publish(eligible:true,owner:mode))
            let fresh=gate.present()!
            check(fresh.scope.revision>old.scope.revision)
            refusal{_=try gate.request(.city,from:old)}
            check(try gate.request(.city,from:fresh) == .acceptedForPreparation)
            check(mode.heldLease != nil)
        }
        print("ASHLEY_NATIVE_SETTINGS_OWNER_PASS assertions=\(assertions) sizes=7 audioModes=2 foregroundCycles=128 preservedUnsupported=true realDisk=true noUIKit=true")
    }
}
