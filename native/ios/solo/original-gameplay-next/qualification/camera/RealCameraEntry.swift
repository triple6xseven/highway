import Foundation
/// Actual existing source owners on the user's path: Settings scope/durable
/// store, real original menu publication, launch request and exact
/// NativeDownhillPreparation. This is the source-model seam below UIKit;
/// no product window, GPU resource-ready preflight, or installed receipt.
@MainActor struct RealCameraEntry {
    struct Result {let route:NativeDownhillPracticeRoute,prefs:NativeSoloAppliedPreferences,stored:NativeSoloSettingsRecord}
    struct Fault:Error{let detail:String}
    private(set) static var checks=0
    private static let revision="b85e1a80e923d65c195a1f2a09f2c33dfbbdc5f6" // a valid fixture build identity, never a package version
    private static func require(_ value:Bool,_ what:String)throws{checks+=1;guard value else{throw Fault(detail:what)}}
    private static func refuse(_ what:String,_ work:()throws->Void)throws{checks+=1;do{try work()}catch{return};throw Fault(detail:what)}
    static func run(route:NativeDownhillPracticeRoute,selection:NativeOriginalDrivingCamera,reduced:Bool)throws->Result {
        let folder=FileManager.default.temporaryDirectory.appendingPathComponent("hwy-camera-entry-"+UUID().uuidString,isDirectory:true)
        defer{try? FileManager.default.removeItem(at:folder)}
        let store=NativeSoloSettingsStore(directory:folder,reducedMotion:reduced)
        let fresh=try store.read()
        // Existing real preferences already applied through the same actual
        // settings session before the camera selection. No injected config.
        let priorSession=try NativeSoloSettingsSession(store:store,isCurrent:{true})
        var prior=priorSession.draft.settings
        prior.control = .thumb;prior.padAnchor = .anywhere;prior.interfaceScale=85;prior.graphics.target = .f60;prior.effects=false
        let priorDraft=try priorSession.preview(prior,using:priorSession.draft)
        let baseline=try priorSession.confirm(priorDraft)
        try require(baseline.revision==fresh.revision+1 && baseline.settings==prior,"authentic prior preferences")
        let build=NativeEditionBuild(version:"0.0.0",build:"1",canyonSource:revision,citySource:revision)!
        let owner=NativeModeSwitchOwner()
        var pub=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:true,foxfireResourcesReady:true)
        var admission=NativeSoloSettingsAdmission()
        var attached=true,launch:NativeDownhillPreparation?,effects:[NativeEditionEffect]=[]
        func eligible()->Bool{attached && admission.active==nil && owner.phase == .menu && owner.heldLease==nil}
        let gate=NativeSoloLaunchGate(owner:pub.ownerID,currentSnapshot:{pub.current(eligible:eligible(),owner:owner)},admit:{r in
            effects=pub.admit(r,eligible:eligible(),owner:owner)
            guard effects.count==1,case .prepare(let lease)=effects[0],let exact=NativeDownhillPreparation(lease:lease,request:r)else{return .refused}
            launch=exact;return .acceptedForPreparation
        })
        defer{gate.retire();pub.retire();admission.retire()}
        try require(pub.publish(eligible:eligible(),owner:owner),"actual menu publication")
        guard let old=gate.present(),let token=admission.begin(eligible:eligible(),exactSnapshot:pub.current(eligible:eligible(),owner:owner)==old)else{throw Fault(detail:"actual Settings admission")}
        pub.revoke();gate.invalidatePresentation()
        let settings=try NativeSoloSettingsSession(store:store,isCurrent:{admission.accepts(token,eligible:attached && owner.phase == .menu)})
        let original=settings.draft
        var next=original.settings;next.camera=selection.rawValue
        let choice=try settings.preview(next,using:original)
        if selection != .chase{try refuse("stale previous camera action"){_=try settings.preview(original.settings,using:original)}}
        try require(try store.read()==baseline,"draft only, no implicit durable edit")
        let pass=try NativeSoloPassChoice(index:route.index,layout:route.layout,direction:route.direction)
        try refuse("old visible menu cannot launch while Settings covered"){_=try gate.request(.downhill(pass),from:old)}
        let saved=try settings.confirm(choice)
        try require(saved.settings==next && saved.revision==baseline.revision+(selection == .chase ? 0:1),"exact actual camera preference, no unrelated edits")
        try require(admission.end(token),"actual Settings scope closes")
        let read=try store.read(),prefs=NativeSoloAppliedPreferences(read.settings)
        try require(read==saved && prefs.downhillCamera==selection && prefs.cameraReducedMotion==reduced,"actual new preferences reload")
        let profile=NativeSoloAppliedPreferences(baseline.settings)
        try require(prefs.interfaceScale==profile.interfaceScale && prefs.presentationRate==profile.presentationRate && prefs.vehicleEffects==profile.vehicleEffects && prefs.thumbPreferences==profile.thumbPreferences,"preserve all current prior controls/settings")
        try require(prefs.interfaceScale==85 && prefs.thumbPreferences?.anchor == .anywhere && prefs.presentationRate == .fps60 && !prefs.vehicleEffects,"actual prior prefs consumed")
        try require(pub.publish(eligible:eligible(),owner:owner),"actual fresh menu generation")
        guard let shown=gate.present()else{throw Fault(detail:"fresh actual menu")}
        try require(shown.scope.revision==old.scope.revision+1,"new generation, never old menu tap")
        try require(OriginalNativeMenuPolicy.admittedPasses(shown,.downhill).map(\.index)==[0,1,2] && OriginalNativeMenuPolicy.admittedPasses(shown,.uphill).isEmpty,"exact three original current Downhills, unchanged mode ownership")
        try refuse("detached old route action"){_=try gate.request(.downhill(pass),from:old)}
        try require(OriginalNativeMenuPolicy.exactOffer(.downhill(pass),shown) == .downhill(pass),"real original route card")
        try require(try gate.request(.downhill(pass),from:shown) == .acceptedForPreparation,"actual typed launch request")
        guard let launch else{throw Fault(detail:"actual route preparation")}
        try require(launch.route==route && owner.permitsPreparation(launch.lease) && !owner.acceptsInteraction(launch.lease),"exact real family+route receipt, still not product running")
        try refuse("duplicate route request cannot create another Stage"){_=try gate.request(.downhill(pass),from:shown)}
        // Model entry proof deliberately closes without fabricating product
        // installed/displayed evidence. The returned route drives the actual
        // restricted source binding in the separate true host Stage below.
        try require(owner.prepared(launch.lease,result:.neverConstructed)==[.showMenu],"no fake installed result")
        return .init(route:launch.route,prefs:prefs,stored:saved)
    }
    static func negative()throws{
        let build=NativeEditionBuild(version:"0.0.0",build:"1",canyonSource:revision,citySource:revision)!
        let owner=NativeModeSwitchOwner()
        var pub=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:true,foxfireResourcesReady:false)
        let gate=NativeSoloLaunchGate(owner:pub.ownerID,currentSnapshot:{pub.current(eligible:true,owner:owner)},admit:{_ in throwNever()})
        func throwNever()->NativeSoloLaunchGate.Disposition{fatalError("unavailable route cannot reach owner")}
        try require(pub.publish(eligible:true,owner:owner),"actual missing-resource owner")
        guard let shown=gate.present()else{throw Fault(detail:"missing-resource menu")}
        try require(OriginalNativeMenuPolicy.admittedPasses(shown,.downhill).map(\.index)==[0,1],"unavailable Foxfire not aliased")
        let fox=try NativeSoloPassChoice(index:2,layout:1,direction:1)
        try refuse("source nonexistent Foxfire offer cannot launch"){_=try gate.request(.downhill(fox),from:shown)}
        try require(owner.heldLease==nil,"no fake route owner")
        gate.retire()
        // Actual Settings scope loss before confirm cannot persist any field.
        let folder=FileManager.default.temporaryDirectory.appendingPathComponent("hwy-camera-revoke-"+UUID().uuidString)
        defer{try? FileManager.default.removeItem(at:folder)}
        let store=NativeSoloSettingsStore(directory:folder,reducedMotion:false),baseline=try store.read()
        var a=NativeSoloSettingsAdmission()
        let token=a.begin(eligible:true,exactSnapshot:true)!
        let s=try NativeSoloSettingsSession(store:store,isCurrent:{a.accepts(token,eligible:true)})
        var v=s.draft.settings;v.camera="wide-sling"
        let draft=try s.preview(v,using:s.draft);a.revoke()
        try refuse("actual revoked Settings source"){_=try s.confirm(draft)}
        try require(try store.read()==baseline,"no revoked camera write")
    }
}
