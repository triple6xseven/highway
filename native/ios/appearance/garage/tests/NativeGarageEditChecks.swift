import Foundation

private enum TestError: Error, Equatable { case failed(String), refused, noSpace }
private func check(_ condition: @autoclosure () throws -> Bool, _ why: String) throws {
    guard try condition() else { throw TestError.failed(why) }
}
@MainActor private func rejects<E: Error & Equatable>(_ expected: E, _ body: () throws -> Void) throws {
    do { try body() } catch let e as E where e == expected { return }
    throw TestError.failed("Expected \(expected)")
}

@MainActor private final class Presenter {
    var generation: UInt64 = 0
    var descriptors = [NativeBodyAppearanceDescriptor]()
    var failNext = false
    var autoConfirm = true // test fixture only, no production default
    var presentedGeneration: UInt64?
    var didConfirm: (() -> Void)?
    var didPresent: (() -> Void)?
    func present(_ next: NativeBodyAppearanceDescriptor) throws -> NativeGaragePresentationLease {
        if failNext { failNext = false; throw TestError.refused }
        generation += 1
        let accepted = generation
        descriptors.append(next)
        if autoConfirm { presentedGeneration = accepted }
        let hook = didPresent; didPresent = nil; hook?()
        return .init({ [weak self] in self?.generation == accepted },
                     confirmed: { [weak self] in
            guard let self else { return false }
            let hook = self.didConfirm; self.didConfirm = nil; hook?()
            return self.presentedGeneration == accepted
        })
    }
}

@MainActor private final class FailingStore: NativeGarageKitStoring {
    let real: NativeGarageKitFileStore
    var refuseNext = false
    init(_ real: NativeGarageKitFileStore) { self.real = real }
    func load(vehicleID: Int) throws -> NativeGarageKitRecord { try real.load(vehicleID: vehicleID) }
    func save(_ state: NativeBodyKitState, replacing expected: NativeGarageKitRecord) throws -> NativeGarageKitRecord {
        if refuseNext { refuseNext = false; throw TestError.noSpace }
        return try real.save(state, replacing: expected)
    }
}

@main private struct NativeGarageEditChecks {
    @MainActor static func main() throws {
        let fm = FileManager.default
        let base = fm.temporaryDirectory.appendingPathComponent("Highway.Garage.\(UUID().uuidString)", isDirectory: true)
        try fm.createDirectory(at: base, withIntermediateDirectories: true)
        defer { try? fm.removeItem(at: base) }
        let folder = base.appendingPathComponent("Highway.BodyGarage.v1", isDirectory: true)
        let file = folder.appendingPathComponent("body-31.kit")
        let foreign = base.appendingPathComponent("other-owner.bin")
        let physics = Data("a separate owner's content, never garage input".utf8)
        try physics.write(to: foreign)
        let disk = NativeGarageKitFileStore(directory: base), failing = FailingStore(disk), render = Presenter()
        let edit = NativeGarageEditSession(store: failing, present: render.present)
        try rejects(NativeGarageStoreError.invalidVehicle) { _ = try edit.open(vehicleID: -1) }
        let opening = try edit.open(vehicleID: 31)
        try check(opening.equipped == .stock && opening.draft == .stock && !opening.dirty && !opening.canToggleStock, "initial stock")
        try check(render.descriptors.count == 1 && !fm.fileExists(atPath: folder.path), "read-only first open")
        try rejects(NativeGarageEditError.alreadyOpen) { _ = try edit.open(vehicleID: 1) }
        try rejects(NativeGarageEditError.invalidChoice) { _ = try edit.preview(slot: .wing, part: 6, using: opening) }
        let noop = try edit.preview(slot: .front, part: 0, using: opening)
        try check(noop == opening && render.descriptors.count == 1, "same part allocates no new presentation")
        let cleanResult = try edit.apply(using: opening)
        try check(cleanResult.equipped == .stock && !fm.fileExists(atPath: folder.path), "clean apply creates no save")
        // Admitted selection alone is not proof of actual presentation.
        // Confirm only an exact current receipt, not a stale first-frame A.
        render.autoConfirm = false
        let admitted = try edit.open(vehicleID: 31)
        let admittedGeneration = render.generation
        try check(!edit.canApply(using: admitted), "admitted neutral not yet presented")
        try rejects(NativeGarageEditError.previewNotConfirmed) { _ = try edit.apply(using: admitted) }
        let pA = try edit.preview(slot: .front, part: 2, using: admitted)
        let pB = try edit.preview(slot: .front, part: 3, using: pA)
        let pA2 = try edit.preview(slot: .front, part: 2, using: pB)
        render.presentedGeneration = admittedGeneration + 1
        try check(!edit.canApply(using: pA2), "old A cannot confirm newer A")
        try rejects(NativeGarageEditError.previewNotConfirmed) { _ = try edit.apply(using: pA2) }
        try check(!fm.fileExists(atPath: folder.path), "pending preview refusal writes nothing")
        render.presentedGeneration = render.generation
        var confirmNested = false
        render.didConfirm = {
            do { _ = try edit.apply(using: pA2) }
            catch NativeGarageEditError.busy { confirmNested = true }
            catch {}
        }
        try check(edit.canApply(using: pA2) && confirmNested, "current receipt can be read but nested Apply is rejected")
        // A receipt read may invalidate the snapshot. Refuse even a positive
        // callback result from the now-retired generation.
        render.didConfirm = { render.generation += 1 }
        try rejects(NativeGarageEditError.stalePresentation) { _ = try edit.apply(using: pA2) }
        try check(!fm.fileExists(atPath: folder.path), "stale receipt wrote nothing")
        _ = try edit.cancel(using: pA2) // cancel does not require confirmation
        // Now actually save a qualified presentation after a refused pending
        // attempt, using a distinct original car ID for source clarity.
        let pending = try edit.open(vehicleID: 0)
        let candidate = try edit.preview(slot: .wing, part: 1, using: pending)
        try rejects(NativeGarageEditError.previewNotConfirmed) { _ = try edit.apply(using: candidate) }
        let separateFile = folder.appendingPathComponent("body-0.kit")
        try check(!fm.fileExists(atPath: separateFile.path), "pending dirty save must not create record")
        render.presentedGeneration = render.generation
        _ = try edit.apply(using: candidate)
        let actual = try disk.load(vehicleID: 0)
        try check(actual.state.equipped == candidate.draft && actual.revision == 1, "same draft succeeds on real owner receipt")
        // Keep the remaining sparse-write tests isolated.
        try fm.removeItem(at: folder)
        render.autoConfirm = true
        let second = try edit.open(vehicleID: 31)
        try rejects(NativeGarageEditError.staleView) { _ = try edit.apply(using: opening) }
        var nested = false
        render.didPresent = {
            do { _ = try edit.apply(using: second) }
            catch NativeGarageEditError.busy { nested = true }
            catch {}
        }
        let wing = try edit.preview(slot: .wing, part: 1, using: second)
        try check(nested && wing.dirty && wing.draft.part(at: .wing) == 1, "reentrant commit refused")
        try check(render.descriptors.last?.parts.count == 5 && !fm.fileExists(atPath: folder.path), "all visual IDs, still not persisted")
        try rejects(NativeGarageEditError.staleView) { _ = try edit.previewStock(using: second) }
        render.failNext = true
        try rejects(TestError.refused) { _ = try edit.preview(slot: .front, part: 2, using: wing) }
        try check(render.descriptors.last?.equipped == wing.draft, "failed prepare preserves shown draft")
        failing.refuseNext = true
        try rejects(TestError.noSpace) { _ = try edit.apply(using: wing) }
        try check(!fm.fileExists(atPath: file.path) && render.descriptors.last?.equipped == wing.draft, "failed write leaves edit retryable")
        let fit = try edit.apply(using: wing)
        let first = try disk.load(vehicleID: 31), bytes = try Data(contentsOf: file)
        try check(first.state.equipped == fit.equipped && first.revision == 1 && bytes.count == 24, "restart-persistent first commit")
        try rejects(NativeGarageEditError.staleView) { _ = try edit.apply(using: wing) }

        let renderer2 = Presenter(), disk2 = NativeGarageKitFileStore(directory: base)
        let reopened = NativeGarageEditSession(store: disk2, present: renderer2.present)
        let restored = try reopened.open(vehicleID: 31)
        try check(restored.equipped == wing.draft && !restored.dirty, "new owner reconstructs saved kit")
        try rejects(NativeGarageEditError.staleView) { _ = try reopened.apply(using: wing) }
        let stock = try reopened.previewStock(using: restored)
        try check(stock.draft == .stock && stock.canToggleStock && stock.dirty, "restore stock with local spare")
        let stockNoop = try reopened.preview(slot: .front, part: 0, using: stock)
        try check(stockNoop == stock && stockNoop.canToggleStock, "identical slot preserves spare")
        _ = try reopened.apply(using: stock)
        let spare = try disk.load(vehicleID: 31)
        try check(spare.revision == 2 && spare.state.equipped == .stock && spare.state.spare == wing.draft, "Stock spare persists")
        // Named shelf previews never destroy the earlier draft/spare.
        let lookA=try NativeBodyLook(id:"000000000000000000000001",name:"One",kit:.stock.fitting(1,at:.front))
        let lookB=try NativeBodyLook(id:"000000000000000000000002",name:"Two",kit:.stock.fitting(5,at:.rear))
        let lookBase=try edit.open(vehicleID:31)
        let firstLook=try edit.previewLook(lookA,using:lookBase)
        let secondLook=try edit.previewLook(lookB,using:firstLook)
        try check(firstLook.isLookPreview && secondLook.isLookPreview && secondLook.draft==lookB.kit,"named preview selection")
        try rejects(NativeGarageEditError.staleView){_=try edit.endLookPreview(using:firstLook)}
        try check(try disk.load(vehicleID:31)==spare,"browsing wrote durable kit")
        let end=try edit.endLookPreview(using:secondLook)
        let undoAfterLook=try edit.previewStock(using:end)
        try check(!end.isLookPreview && end.draft == .stock && undoAfterLook.draft==wing.draft,"end preview lost complete spare")
        _=try edit.cancel(using:undoAfterLook)
        let manualBase=try edit.open(vehicleID:31),manualLook=try edit.previewLook(lookA,using:manualBase)
        let manual=try edit.preview(slot:.front,part:0,using:manualLook)
        let manualUndo=try edit.previewStock(using:manual)
        try check(!manual.isLookPreview && manual.draft == .stock && manualUndo.draft==wing.draft,"manual edit did not restore pre-look spare")
        _=try edit.cancel(using:manualUndo)
        let wingLook=try NativeBodyLook(id:"000000000000000000000003",name:"Wing",kit:.stock.fitting(2,at:.wing))
        let pbase=try edit.open(vehicleID:31),wingBrowsing=try edit.previewLook(wingLook,using:pbase)
        let preset=try edit.previewTransform(using:wingBrowsing){ code in
            [NativeBodySlot.front,.skirts,.arches,.rear].reduce(code){$0.fitting(1,at:$1)}
        }
        try check(!preset.isLookPreview && preset.draft.part(at:.wing)==pbase.draft.part(at:.wing),"preset inherited transient look wing")
        _=try edit.cancel(using:preset)
        let otherCar=try edit.open(vehicleID:1),named=try edit.previewLook(lookA,using:otherCar)
        try rejects(NativeGarageEditError.staleView){_=try edit.apply(using:named)}
        try rejects(TestError.refused){_=try edit.apply(using:named,validateLook:{_ in throw TestError.refused})}
        try check(try disk.load(vehicleID:1).revision==0,"missing/deleted named row saved")
        try rejects(NativeGarageEditError.stalePresentation){_=try edit.apply(using:named,validateLook:{_ in render.generation+=1})}
        _=try edit.cancel(using:named)
        let fresh=try edit.open(vehicleID:1),againNamed=try edit.previewLook(lookA,using:fresh)
        var validated:NativeBodyLook?
        _=try edit.apply(using:againNamed,validateLook:{validated=$0})
        try check(validated==lookA && disk.load(vehicleID:1).state.equipped==lookA.kit,"named apply did not validate exact selected row")
        try fm.removeItem(at:folder.appendingPathComponent("body-1.kit"))
        print("NATIVE_GARAGE_NAMED_PREVIEW_PASS lookBrowseWrites=0 endPreservedSpare=1 manualPreservedSpare=1 presetPreservedBaseWing=1 staleRowWrites=0 invalidatedReceiptWrites=0 actualNamedApply=1")

        let undo = try edit.open(vehicleID: 31)
        let kitAgain = try edit.previewStock(using: undo)
        try check(kitAgain.draft == wing.draft && kitAgain.canToggleStock, "original reversible Stock")
        let n = render.descriptors.count
        let sig = try edit.preview(kit: kitAgain.draft.signatureKit(), using: kitAgain)
        try check(render.descriptors.count == n + 1 && sig.draft.part(at: .wing) == 5, "preset publishes exactly once")
        render.failNext = true
        try rejects(TestError.refused) { _ = try edit.cancel(using: sig) }
        try check(try disk.load(vehicleID: 31) == spare, "failed cancel writes nothing")
        let cancelled = try edit.cancel(using: sig)
        try check(cancelled.equipped == .stock && render.descriptors.last?.equipped == .stock, "cancel restores confirmed appearance")
        try check(try disk.load(vehicleID: 31) == spare, "cancel does not bump revision")

        let openA = try edit.open(vehicleID: 31)
        let a = try edit.preview(slot: .front, part: 3, using: openA)
        let openB = try reopened.open(vehicleID: 31)
        let b = try reopened.preview(slot: .rear, part: 5, using: openB)
        _ = try reopened.apply(using: b)
        try rejects(NativeGarageStoreError.conflict) { _ = try edit.apply(using: a) }
        let recovered = try edit.cancel(using: a)
        try check(recovered.equipped == b.draft && render.descriptors.last?.equipped == b.draft, "stale session Cancel uses latest saved")
        // Test durable A->B->A: equal values do not confer ownership.
        let staleABA = try edit.open(vehicleID: 31)
        let baseABA = try disk2.load(vehicleID: 31)
        let middle = try disk2.save(.init(equipped: wing.draft), replacing: baseABA)
        _ = try disk2.save(baseABA.state, replacing: middle)
        try rejects(NativeGarageStoreError.conflict) { _ = try edit.apply(using: staleABA) }
        _ = try edit.cancel(using: staleABA)
        let externalPreview = try edit.open(vehicleID: 31), asLoaded = try disk.load(vehicleID: 31)
        render.generation += 1 // same stable kit on a different actual snapshot
        try rejects(NativeGarageEditError.stalePresentation) { _ = try edit.apply(using: externalPreview) }
        try rejects(NativeGarageEditError.stalePresentation) { _ = try edit.previewStock(using: externalPreview) }
        let beforeCancel = render.descriptors.count
        _ = try edit.cancel(using: externalPreview)
        try check(render.descriptors.count == beforeCancel + 1, "stale presentation Cancel obtains a fresh lease")
        try check(try disk.load(vehicleID: 31) == asLoaded, "stale snapshot attempts never wrote")
        let leave = try edit.open(vehicleID: 31), abandon = try edit.preview(slot: .arches, part: 4, using: leave)
        try edit.abandon(using: abandon)
        try rejects(NativeGarageEditError.staleView) { _ = try edit.apply(using: abandon) }
        try check(try disk.load(vehicleID: 31) == asLoaded, "teardown has no durable effect")

        // Real filesystem refusal: input object where a directory is required
        // must never be treated as an absent/empty garage or be overwritten.
        let blocked = NativeGarageKitFileStore(directory: foreign)
        var refused = false
        do {
            let previous = try blocked.load(vehicleID: 31)
            _ = try blocked.save(.init(equipped: wing.draft), replacing: previous)
        } catch { refused = true }
        try check(refused && (try Data(contentsOf: foreign)) == physics, "real I/O error preserved unrelated bytes")

        // Every file-level failure is exercised against the production decoder
        // on disk; never recover by silently replacing a file with Stock.
        let good = try Data(contentsOf: file)
        func changed(_ i: Int, _ v: UInt8) -> Data { var d = good; d[i] = v; return d }
        var zeroRev = good; zeroRev.replaceSubrange(8..<16, with: [UInt8](repeating: 0, count: 8))
        var badKit = good; badKit[16] = 128
        var badSpare = good; badSpare[23] = 1  // equipped rear workshop is nonzero
        let invalid = [Data(), good.prefix(23), good + Data([0]), changed(0,0), changed(4,2),
                       changed(5,1), changed(7,1), zeroRev, badKit, badSpare, good + Data(repeating: 0, count: 65536)]
        for d in invalid {
            try d.write(to: file)
            try rejects(NativeGarageStoreError.invalidRecord) { _ = try edit.open(vehicleID: 31) }
            try check(try Data(contentsOf: file) == d, "corruption untouched")
        }
        var exhausted = good
        exhausted.replaceSubrange(8..<16, with: [UInt8](repeating: 255, count: 8))
        try exhausted.write(to: file)
        let over = try disk.load(vehicleID: 31)
        try rejects(NativeGarageStoreError.exhausted) { _ = try disk.save(.init(), replacing: over) }
        try check(try Data(contentsOf: file) == exhausted, "overflow preserved")
        try good.write(to: file)
        // All 33 original IDs are valid storage namespaces. 32 fresh viewed
        // cars do not produce 32 files; vehicle 31's save remains independent.
        for car in 0..<NativeBodyGarage.vehicleCount {
            let v = try edit.open(vehicleID: car)
            try check(v.vehicleID == car, "wrong car identity")
            let d = try edit.apply(using: v)
            try check(d.equipped == (car == 31 ? asLoaded.state.equipped : .stock), "cross-car leak")
        }
        try check(try fm.contentsOfDirectory(atPath: folder.path) == ["body-31.kit"], "sparse writes")
        try check(try Data(contentsOf: file) == good && Data(contentsOf: foreign) == physics, "preserved unrelated and pristine records")
        print("NATIVE_GARAGE_EDIT_PASS realFileBytes=\(good.count) vehicleIDs=\(NativeBodyGarage.vehicleCount) corruptedRejected=\(invalid.count) durableABARejected=1 staleGPURejected=1 pendingDisplayRejected=3 lateABAReceiptRejected=1 receiptThenApply=1 noWriteOnPending=1 renderFailurePreserved=1 writeFailurePreserved=1 reentrantRejected=1 noOpWrites=0 cancelWrites=0")
    }
}
