import Foundation

// Deliberate host double: verifies actual state/selection/lease code, never
// makes a GPU claim. Real Metal resource tests live in city/tests.
@MainActor final class ZxcAccessoryKitStore {
    enum Failure:Error {case refused}
    struct Prepared {
        let descriptor:NativeBodyAppearanceDescriptor
        fileprivate let identity:UUID
    }
    private let identity=UUID()
    let catalogSHA256:String
    var failNext=false
    private(set) var prepareCount=0
    init(_ sha:String){catalogSHA256=sha}
    func prepare(_ descriptor:NativeBodyAppearanceDescriptor,projectedPixels:Double)throws->Prepared {
        if failNext {failNext=false;throw Failure.refused}
        prepareCount+=1;return .init(descriptor:descriptor,identity:identity)
    }
    func owns(_ prepared:Prepared)->Bool {prepared.identity==identity}
}

@main @MainActor enum ZxcGarageBindingChecks {
    enum Failure:Error {case assertion(String)}
    static func check(_ condition:Bool,_ message:String)throws {if !condition{throw Failure.assertion(message)}}
    static func main()throws {
        let root=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString,isDirectory:true)
        defer {try? FileManager.default.removeItem(at:root)}
        let file=NativeGarageKitFileStore(directory:root)
        let stock=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock)
        let first=ZxcAccessoryKitStore("same-manifest"),alien=ZxcAccessoryKitStore("same-manifest")
        let owner=try ZxcAppearanceSelectionOwner(store:first,initial:stock,projectedPixels:512)
        var scope=true,projection=512.0,queries=0,limit=Int.max
        var requested:UInt64?, displayed:UInt64?
        let binder=ZxcGaragePresentationBinding(owner:owner,store:first,isInstalledAndEditable:{queries+=1;return scope && queries<=limit},projectedPixels:{projection},
                                                requestPresentation:{requested=$0},hasPresented:{displayed==$0})
        let initialCount=first.prepareCount
        let initialLease=try binder.present(stock)
        try check(initialLease.isCurrent() && first.prepareCount==initialCount,"repeat stock uploaded")
        let session=NativeGarageEditSession(store:file,present:binder.present)
        let begin=try session.open(vehicleID:31)
        try check(first.prepareCount==initialCount,"garage open repeated upload")
        let a=try session.preview(slot:.front,part:1,using:begin)
        try check(!initialLease.isCurrent() && owner.capture()?.prepared.descriptor.equipped==a.draft,"preview didn't publish exact kit")
        let aLease=try binder.present(.init(vehicleID:31,equipped:a.draft))
        let b=try session.preview(slot:.wing,part:1,using:a)
        let a2=try session.preview(kit:a.draft,using:b)
        try check(!aLease.isCurrent() && a2.draft==a.draft,"A/B/A lease revived")
        try check(try file.load(vehicleID:31).state.equipped == .stock,"preview saved")
        first.failNext=true
        do {_=try session.preview(slot:.rear,part:5,using:a2);throw Failure.assertion("failed prepare accepted")}
        catch ZxcAccessoryKitStore.Failure.refused {}
        try check(owner.capture()?.prepared.descriptor.equipped==a2.draft,"failed prepare replaced active kit")
        do {_=try session.apply(using:a2);throw Failure.assertion("selection admission invented display")}
        catch NativeGarageEditError.previewNotConfirmed {}
        try check(try file.load(vehicleID:31).state.equipped == .stock,"unconfirmed preview saved")
        displayed=requested // explicit host fixture receipt, not a Metal witness
        let committed=try session.apply(using:a2)
        try check(try file.load(vehicleID:31).state.equipped==committed.equipped,"Apply did not save accepted kit")
        let again=try session.open(vehicleID:31)
        let draft=try session.previewStock(using:again)
        try check(draft.draft == .stock,"stock preview")
        let restored=try session.cancel(using:draft)
        try check(restored==committed && owner.capture()?.prepared.descriptor==committed,"Cancel failed to restore saved appearance")
        let v=try session.open(vehicleID:31)
        let pending=try session.preview(slot:.skirts,part:1,using:v)
        scope=false
        do {_=try session.apply(using:pending);throw Failure.assertion("invalid owner confirmed")}
        catch NativeGarageEditError.stalePresentation {}
        try check(try file.load(vehicleID:31).state.equipped==committed.equipped,"stale apply saved")
        scope=true
        _=try session.cancel(using:pending)
        projection = .nan
        do {_=try binder.present(stock);throw Failure.assertion("invalid projection accepted")}
        catch ZxcGaragePresentationBinding.Failure.invalidProjection {}
        projection=512
        let prior=owner.capture()!.generation
        limit=queries+1
        do {_=try binder.present(stock);throw Failure.assertion("lost scope published")}
        catch ZxcGaragePresentationBinding.Failure.superseded {}
        try check(owner.capture()?.generation==prior,"lost scope changed committed selection")
        limit=Int.max
        let color=try NativeVehicleFinish.stock(vehicleID:31).custom(0xa14aff).selectingRim(2)
        let finishFile=NativeFinishFileStore(directory:root)
        let finishSession=NativeFinishEditSession(store:finishFile,present:binder.presentFinish)
        let countBeforeFinish=first.prepareCount
        let originalFinish=try finishSession.open(vehicleID:31)
        let coat=try finishSession.previewCustom(0xa14aff,using:originalFinish)
        let finalFinish=try finishSession.previewRim(2,using:coat)
        try check(first.prepareCount==countBeforeFinish && !finishSession.canApply(using:finalFinish),"finish upload or premature confirmation")
        do{_=try finishSession.apply(using:finalFinish);throw Failure.assertion("unconfirmed finish saved")}catch NativeGarageEditError.previewNotConfirmed{}
        try check(try finishFile.load(vehicleID:31).revision==0 && file.load(vehicleID:31).state.equipped==committed.equipped,"preview wrote a record")
        displayed=requested
        try check(try finishSession.apply(using:finalFinish)==color && finishFile.load(vehicleID:31).finish==color && owner.capture()?.prepared.descriptor==committed,"finish commit changed body or not durable")
        let reopen=try finishSession.open(vehicleID:31)
        let unsaved=try finishSession.previewReset(using:reopen)
        try check(try finishSession.cancel(using:unsaved)==color && finishFile.load(vehicleID:31).finish==color,"finish cancel failed")
        let colorLease=try binder.presentFinish(31,color)
        let bodyAgain=try session.open(vehicleID:31)
        let changedBody=try session.preview(slot:.rear,part:1,using:bodyAgain)
        try check(!colorLease.isCurrent() && owner.capture()?.finish==color,"body edit reset finish or revived lease")
        _=try session.cancel(using:changedBody)
        try check(owner.capture()?.finish==color && owner.capture()?.prepared.descriptor==committed,"body cancel reset finish")
        let shelf=NativeBodyLookShelfStore(directory:root)
        let empty=try shelf.load(vehicleID:31)
        let durable=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:file.load(vehicleID:31).state.equipped)
        let savedLook=try shelf.append(name:"Equipped ZXC",equipped:durable,replacing:empty)
        guard let row=savedLook.rows.first else{throw Failure.assertion("shelf missing durable kit")}
        let base=try session.open(vehicleID:31)
        let beforeBrowse=try session.preview(slot:.rear,part:1,using:base)
        let named=try session.previewLook(shelf.look(rowID:row.id,in:savedLook),using:beforeBrowse)
        try check(named.isLookPreview && named.draft==durable.equipped && owner.capture()?.finish==color,"named preview changed finish")
        displayed=requested
        _=try shelf.delete(rowID:row.id,replacing:savedLook)
        do{_=try session.apply(using:named,validateLook:{r in _=try shelf.look(rowID:r.id,in:savedLook)});throw Failure.assertion("deleted shelf row applied")}
        catch NativeGarageStoreError.conflict {}
        let returned=try session.endLookPreview(using:named)
        try check(returned.draft==beforeBrowse.draft && owner.capture()?.finish==color && file.load(vehicleID:31).state.equipped==committed.equipped,"stale row changed body/finish/save")
        _=try session.cancel(using:returned)
        let old=try binder.present(committed)
        let request=try owner.request(committed,store:alien)
        guard let prepared=try owner.prepare(request,projectedPixels:512),let revision=try owner.commit(prepared)else{throw Failure.assertion("fixture revision")}
        try check(!old.isCurrent(),"same-manifest new store reauthorized old lease")
        do {_=try binder.present(stock);throw Failure.assertion("old binding reinstalled old catalog")}
        catch ZxcGaragePresentationBinding.Failure.foreignStore {}
        try check(owner.accepts(revision),"old binding changed new catalog")
        let rebound=ZxcGaragePresentationBinding(owner:owner,store:alien,isInstalledAndEditable:{true},projectedPixels:{512},requestPresentation:{_ in},hasPresented:{_ in false})
        let accepted=try rebound.present(stock)
        try check(accepted.isCurrent(),"current scope refusal")
        try owner.retire()
        try check(!accepted.isCurrent(),"retired UI lease still accepted")
        print("NATIVE_ZXC_GARAGE_BINDING_PASS noOpUploads=0 finishOnlyPrepares=0 bodyPreservedFinish=1 finishSaveCancel=1 staleRealShelfWrites=0 previewWrites=0 unconfirmedWrites=0 staleApplyWrites=0 staleABA=0 failedPreparePreserved=1 sameManifestForeign=0 cancelRestored=1 scopeLossPreserved=1 retired=0 (host contract, not Metal)")
    }
}
