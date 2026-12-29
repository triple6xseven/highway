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
    private(set) var generation: UInt64 = 0
    private(set) var frames: [(Int, NativeVehicleFinish)] = []
    var receipt: UInt64?
    var autoConfirm = false // fixture only
    var failNext = false
    var duringConfirm: (() -> Void)?
    var duringPresent: (() -> Void)?
    func present(_ id: Int, _ finish: NativeVehicleFinish) throws -> NativeGaragePresentationLease {
        if failNext { failNext = false; throw TestError.refused }
        // Production value contract: stripe must not arrive at render here.
        _ = try finish.preparedColors()
        generation += 1
        let accepted = generation
        frames.append((id, finish))
        if autoConfirm { receipt = accepted }
        let hook = duringPresent; duringPresent = nil; hook?()
        return .init({ [weak self] in self?.generation == accepted }, confirmed: { [weak self] in
            guard let self else { return false }
            let hook = self.duringConfirm; self.duringConfirm = nil; hook?()
            return self.receipt == accepted
        })
    }
    func invalidate() { generation += 1 }
}

@MainActor private final class FailingStore: NativeFinishStoring {
    let real: NativeFinishFileStore
    var refuseNext = false
    var attempts = 0
    init(_ real: NativeFinishFileStore) { self.real = real }
    func load(vehicleID: Int) throws -> NativeFinishRecord { try real.load(vehicleID: vehicleID) }
    func save(_ finish: NativeVehicleFinish, replacing expected: NativeFinishRecord) throws -> NativeFinishRecord {
        attempts += 1
        if refuseNext { refuseNext = false; throw TestError.noSpace }
        return try real.save(finish, replacing: expected)
    }
}

@main private struct NativeFinishEditChecks {
    @MainActor static func main() throws {
        let fm = FileManager.default
        let base = fm.temporaryDirectory.appendingPathComponent("Highway.Finish.\(UUID().uuidString)", isDirectory: true)
        try fm.createDirectory(at: base, withIntermediateDirectories: true)
        defer { try? fm.removeItem(at: base) }
        let folder = base.appendingPathComponent("Highway.FinishGarage.v1", isDirectory: true)
        let file = folder.appendingPathComponent("finish-31.finish")
        let foreign = base.appendingPathComponent("editable-vinyl-and-tunes")
        let otherBytes = Data("a different owner's bytes, not a finish record".utf8)
        try otherBytes.write(to: foreign)
        // The real Body store participates only as independent protected
        // witness: paint must never mutate its durable body code/spare/revision.
        let body = NativeGarageKitFileStore(directory: base)
        let kit = NativeBodyKitCode.stock.fitting(5, at: .front).fitting(1, at: .wing)
        var equipped = NativeBodyKitState(equipped: kit)
        _ = equipped.toggleStock()
        let bodyRecord = try body.save(equipped, replacing: body.load(vehicleID: 31))
        let bodyFile = base.appendingPathComponent("Highway.BodyGarage.v1/body-31.kit")
        let bodyBytes = try Data(contentsOf: bodyFile)

        let storage = NativeFinishFileStore(directory: base), failing = FailingStore(storage), render = Presenter()
        let edit = NativeFinishEditSession(store: failing, present: render.present)
        try rejects(NativeGarageStoreError.invalidVehicle) { _ = try edit.open(vehicleID: -1) }
        try rejects(NativeGarageStoreError.invalidVehicle) { _ = try edit.open(vehicleID: 33) }

        let stock = try NativeVehicleFinish.stock(vehicleID: 31)
        let open = try edit.open(vehicleID: 31)
        try check(stock.paintRGB == 0xc2cbd8 && stock.coat == 0xc2cbd8 && open.saved == stock && open.draft == stock && !open.dirty, "ZXC factory finish")
        try check(!fm.fileExists(atPath: folder.path), "open is read-only")
        try rejects(NativeGarageEditError.alreadyOpen) { _ = try edit.open(vehicleID: 28) }
        try rejects(NativeGarageEditError.previewNotConfirmed) { _ = try edit.apply(using: open) }
        try check(!edit.canApply(using: open) && failing.attempts == 0, "upload is not actual display")
        let noop = try edit.previewRim(stock.rim, using: open)
        try check(noop == open && render.frames.count == 1, "same rim with custom factory paint is a no-op")
        let toA = try edit.previewCustom(0, using: open)
        let receiptA = render.generation
        let toB = try edit.previewPaint(6, using: toA)
        let toA2 = try edit.previewCustom(0, using: toB)
        try check(toA.draft == toA2.draft && toA2.draft.coat == 0 && toB.draft.coat == nil, "explicit black vs nil coat")
        render.receipt = receiptA
        try rejects(NativeGarageEditError.staleView) { _ = try edit.apply(using: toA) }
        try rejects(NativeGarageEditError.previewNotConfirmed) { _ = try edit.apply(using: toA2) }
        try check(!edit.canApply(using: toA2) && failing.attempts == 0 && !fm.fileExists(atPath: folder.path), "late A receipt cannot save newer A")
        try rejects(NativeVehicleFinish.Failure.invalidPaint) { _ = try edit.previewPaint(7, using: toA2) }
        try rejects(NativeVehicleFinish.Failure.invalidRim) { _ = try edit.previewRim(4, using: toA2) }
        try rejects(NativeVehicleFinish.Failure.invalidCoat) { _ = try edit.previewCustom(0x1000000, using: toA2) }
        let stripe = try toA2.draft.togglingStripe(), frameCount = render.frames.count
        try rejects(NativeVehicleFinish.Failure.unsupportedStripe) { _ = try edit.preview(finish: stripe, using: toA2) }
        let absent = try storage.load(vehicleID: 31)
        try rejects(NativeVehicleFinish.Failure.unsupportedStripe) { _ = try storage.save(stripe, replacing: absent) }
        try check(render.frames.count == frameCount && !fm.fileExists(atPath: folder.path), "stripe refused before render and persistence")
        render.failNext = true
        try rejects(TestError.refused) { _ = try edit.previewRim(2, using: toA2) }
        try check(render.frames.last?.1 == toA2.draft, "failed prepare preserves prior complete appearance")
        var reentered = false
        render.duringPresent = {
            do { _ = try edit.apply(using: toA2) }
            catch NativeGarageEditError.busy { reentered = true }
            catch {}
        }
        let rim = try edit.previewRim(2, using: toA2)
        try check(rim.draft.coat == 0 && rim.draft.rim == 2 && reentered, "rim selection preserves coat and nested Apply refuses")
        render.receipt = render.generation
        render.duringConfirm = { render.invalidate() }
        try rejects(NativeGarageEditError.stalePresentation) { _ = try edit.apply(using: rim) }
        try check(failing.attempts == 0 && !fm.fileExists(atPath: folder.path), "retirement during receipt inspection refuses")
        let cancelled = try edit.cancel(using: rim)
        try check(cancelled == stock && render.frames.last?.1 == stock && !fm.fileExists(atPath: folder.path), "Cancel restores factory even without a receipt")
        render.autoConfirm = true
        let open2 = try edit.open(vehicleID: 31)
        let custom = try edit.previewCustom(0xa14aff, using: open2)
        let gold = try edit.previewRim(2, using: custom)
        try check(gold.draft.paintRGB == 0xa14aff && gold.draft.rimRGB == 0xffbe5c, "custom+rims prepared")
        failing.refuseNext = true
        try rejects(TestError.noSpace) { _ = try edit.apply(using: gold) }
        try check(!fm.fileExists(atPath: file.path) && render.frames.last?.1 == gold.draft, "write failure retains draft")
        let committed = try edit.apply(using: gold)
        let first = try storage.load(vehicleID: 31), bytes = try Data(contentsOf: file)
        try check(first.revision == 1 && first.finish == committed && bytes.count == 24, "atomic finish-only record")
        try check(bytes[5] == 1 && bytes[18..<21].elementsEqual([0xa1,0x4a,0xff]), "serialized custom RGB exact")
        try rejects(NativeGarageEditError.staleView) { _ = try edit.apply(using: gold) }

        let renderer2 = Presenter(); renderer2.autoConfirm = true
        let storage2 = NativeFinishFileStore(directory: base)
        let edit2 = NativeFinishEditSession(store: storage2, present: renderer2.present)
        let restored = try edit2.open(vehicleID: 31)
        try check(restored.saved == committed && restored.draft == committed && !restored.dirty, "relaunch restores confirmed record")
        try rejects(NativeGarageEditError.staleView) { _ = try edit2.apply(using: gold) }
        let reset = try edit2.previewReset(using: restored)
        try check(reset.draft == stock && reset.dirty, "Reset paint restores factory custom color and rim")
        renderer2.failNext = true
        try rejects(TestError.refused) { _ = try edit2.cancel(using: reset) }
        try check(try Data(contentsOf: file) == bytes, "failed Cancel never writes")
        _ = try edit2.cancel(using: reset)
        try check(renderer2.frames.last?.1 == committed && (try Data(contentsOf: file)) == bytes, "Cancel returns original finish")
        let clean = try edit2.open(vehicleID: 31)
        _ = try edit2.apply(using: clean)
        try check(try Data(contentsOf: file) == bytes && storage2.load(vehicleID: 31).revision == 1, "clean Apply no change")

        let openA = try edit.open(vehicleID: 31), a = try edit.previewPaint(3, using: openA)
        let openB = try edit2.open(vehicleID: 31), b = try edit2.previewCustom(0, using: openB)
        _ = try edit2.apply(using: b)
        let black = try storage.load(vehicleID: 31), blackBytes = try Data(contentsOf: file)
        try check(black.revision == 2 && black.finish.coat == 0 && blackBytes[5] == 1 && blackBytes[18..<21].elementsEqual([0,0,0]),
                  "custom black durably distinct from nil")
        try rejects(NativeGarageStoreError.conflict) { _ = try edit.apply(using: a) }
        _ = try edit.cancel(using: a)
        try check(render.frames.last?.1 == b.draft, "stale session Cancel admits latest durable value")
        let staleABA = try edit.open(vehicleID: 31)
        let middle = try storage2.save(try black.finish.selectingPaint(3), replacing: black)
        let paletteBytes = try Data(contentsOf: file)
        try check(paletteBytes[5] == 0 && paletteBytes[18..<21].elementsEqual([0,0,0]), "canonical nil payload")
        let returned = try storage2.save(black.finish, replacing: middle)
        try check(returned.revision == 4 && returned.finish == black.finish, "durable ABA")
        try rejects(NativeGarageStoreError.conflict) { _ = try edit.apply(using: staleABA) }
        _ = try edit.cancel(using: staleABA)

        let abandonOpen = try edit.open(vehicleID: 31), abandoned = try edit.previewRim(1, using: abandonOpen)
        try edit.abandon(using: abandoned)
        try rejects(NativeGarageEditError.staleView) { _ = try edit.apply(using: abandoned) }
        try check(try storage.load(vehicleID: 31) == returned, "scene retirement writes nothing")

        // Real filesystem refusal where a directory cannot be established.
        let blocked = NativeFinishFileStore(directory: foreign)
        var blockedError = false
        do {
            let previous = try blocked.load(vehicleID: 31)
            _ = try blocked.save(black.finish, replacing: previous)
        } catch { blockedError = true }
        try check(blockedError && (try Data(contentsOf: foreign)) == otherBytes, "real I/O refusal leaves foreign bytes")

        // Direct disk corruption and unsupported stored stripe remain intact;
        // never normalize to Stock, run the renderer or overwrite the save.
        let good = try Data(contentsOf: file)
        func changed(_ i: Int, _ v: UInt8) -> Data { var d = good; d[i] = v; return d }
        var zeroRev = good; zeroRev.replaceSubrange(8..<16, with: [UInt8](repeating: 0, count: 8))
        var nilWithBytes = good; nilWithBytes[5] = 0; nilWithBytes[18] = 0x7f
        let invalid = [Data(), good.prefix(23), good + Data([0]), changed(0,0), changed(4,2), changed(5,0x80),
                       changed(6,1), changed(7,28), zeroRev, changed(16,7), changed(17,4), changed(21,1),
                       nilWithBytes, good + Data(repeating: 0, count: 65536)]
        let corruptFrameCount = render.frames.count
        for d in invalid {
            try d.write(to: file)
            try rejects(NativeGarageStoreError.invalidRecord) { _ = try edit.open(vehicleID: 31) }
            try check(try Data(contentsOf: file) == d && render.frames.count == corruptFrameCount, "invalid form remains untouched")
        }
        let stripeBytes = changed(5,3)
        try stripeBytes.write(to: file)
        let future = try storage.load(vehicleID: 31)
        try check(future.finish.stripe, "retain a valid typed stripe rather than silently dropping it")
        try rejects(NativeVehicleFinish.Failure.unsupportedStripe) { _ = try edit.open(vehicleID: 31) }
        try rejects(NativeVehicleFinish.Failure.unsupportedStripe) { _ = try storage.save(stock, replacing: future) }
        try check(try Data(contentsOf: file) == stripeBytes && render.frames.count == corruptFrameCount, "unsupported record remains intact and unrendered")
        var exhausted = good
        exhausted.replaceSubrange(8..<16, with: [UInt8](repeating: 255, count: 8))
        try exhausted.write(to: file)
        let over = try storage.load(vehicleID: 31)
        try rejects(NativeGarageStoreError.exhausted) { _ = try storage.save(stock, replacing: over) }
        try check(try Data(contentsOf: file) == exhausted, "revision exhaustion never wraps")
        try good.write(to: file)

        // Retry after a true permission-level atomic save refusal with an
        // existing valid record. CI runners execute as non-root; a privileged
        // invocation can't force this failure, but blocked path + injected
        // no-space refusal above remain unconditional.
        var permissionRefusals = 0
        if geteuid() != 0 {
            let pending = try edit.open(vehicleID: 31), draft = try edit.previewReset(using: pending)
            try fm.setAttributes([.posixPermissions: 0o400], ofItemAtPath: file.path)
            try fm.setAttributes([.posixPermissions: 0o500], ofItemAtPath: folder.path)
            do {
                defer {
                    try? fm.setAttributes([.posixPermissions: 0o700], ofItemAtPath: folder.path)
                    try? fm.setAttributes([.posixPermissions: 0o600], ofItemAtPath: file.path)
                }
                var refused = false
                do { _ = try edit.apply(using: draft) } catch { refused = true }
                try check(refused && (try Data(contentsOf: file)) == good, "real atomic write refusal preserves prior record")
                permissionRefusals += 1
            }
            _ = try edit.apply(using: draft)
            try check(try storage.load(vehicleID: 31).finish == stock, "same draft successful retry after real refusal")
        }

        // All 33 original IDs use exact factory finish and sparse writes.
        // Existing ZXC (possibly reset above) is durable and never aliases Bingo.
        let finalZxc = try storage.load(vehicleID: 31)
        let finalBytes = try Data(contentsOf: file)
        for id in 0..<NativeBodyGarage.vehicleCount {
            let expected = id == 31 ? finalZxc.finish : try NativeVehicleFinish.stock(vehicleID: id)
            let v = try edit.open(vehicleID: id)
            try check(v.vehicleID == id && v.saved == expected && !v.dirty, "stable car-specific finish")
            _ = try edit.apply(using: v)
        }
        try check(try NativeVehicleFinish.stock(vehicleID: 28).coat == 0x9954cd, "Bingo distinct authored factory coat")
        try check(try fm.contentsOfDirectory(atPath: folder.path) == ["finish-31.finish"], "all stock-only views write nothing")
        try check(try Data(contentsOf: file) == finalBytes && Data(contentsOf: bodyFile) == bodyBytes &&
                  body.load(vehicleID: 31) == bodyRecord && Data(contentsOf: foreign) == otherBytes, "body/spare, vinyl and tunes untouched")
        print("NATIVE_FINISH_EDIT_PASS vehicleIDs=33 recordBytes=24 invalidForms=\(invalid.count) staleDisplay=1 pendingDisplay=2 durableABA=1 stripePreviewRefused=1 stripeStoredRefused=1 explicitBlackRetained=1 resetFactory=1 reentrant=1 noOpWrites=0 cancelWrites=0 bodyBytesPreserved=\(bodyBytes.count) actualPermissionRefusals=\(permissionRefusals)")
    }
}
