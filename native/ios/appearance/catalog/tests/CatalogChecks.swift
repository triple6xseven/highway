import Foundation

private struct Oracle: Decodable {
    let id, familyID, peakKmh, classicTopKmh, classicPowerPercent, classicGrip, classicSlideDegrees, hp: Int
    let name, title, drive, description, style, drift: String
    let secondsTo100, stopMetres, mass, torque, grip, driveFront, wheelbase, frontWeight, finalDrive: Double
    let gears: [Double]
    let paintRGB, rimRGB: UInt32
}
private func insist(_ b: Bool, _ why: String = #function) { precondition(b, why) }
private func refuses(_ expected: NativeGarageCatalogEditError? = nil, _ body: () throws -> Void) {
    do { try body(); preconditionFailure("expected refusal") }
    catch { if let expected { insist((error as? NativeGarageCatalogEditError) == expected, "\(error)") } }
}

@main struct CatalogChecks {
    @MainActor static func main() throws {
        let file = URL(fileURLWithPath: CommandLine.arguments[1]), fm = FileManager.default
        let truth = try JSONDecoder().decode([Oracle].self, from: Data(contentsOf: file))
        let all = try NativeGarageCatalog.all()
        insist(truth.count == 33 && all.count == truth.count)
        var rowChecks = 0, rejected = 0
        for (i,t) in truth.enumerated() {
            let card = try NativeGarageCatalog.vehicle(i), s = card.source, p = card.stock
            let checks = [s.id == i, t.id == i, s.name == t.name, s.title == t.title, t.familyID == s.familyID,
                p.drive == t.drive, p.description == t.description, p.style == t.style, p.drift == t.drift,
                s.secondsTo100 == t.secondsTo100, s.peakKmh == t.peakKmh, s.stopMetres == t.stopMetres,
                s.classicTopKmh == t.classicTopKmh, s.classicPowerPercent == t.classicPowerPercent,
                s.classicGrip == t.classicGrip, s.classicSlideDegrees == t.classicSlideDegrees,
                p.mass == t.mass, p.hp == t.hp, p.torque == t.torque, p.grip == t.grip, p.driveFront == t.driveFront,
                p.wheelbase == t.wheelbase, p.frontWeight == t.frontWeight, p.finalDrive == t.finalDrive,
                p.gears == t.gears, card.factoryFinish.paintRGB == t.paintRGB, card.factoryFinish.rimRGB == t.rimRGB,
                try NativeGarageCatalog.next(i, forward: true).id == (i+1)%33,
                try NativeGarageCatalog.next(i, forward: false).id == (i+32)%33]
            for (field,ok) in checks.enumerated() { insist(ok,"row \(i) field \(field)") }
            rowChecks += checks.count
        }
        let root = fm.temporaryDirectory.appendingPathComponent("garage-catalog-"+UUID().uuidString)
        defer { try? fm.removeItem(at: root) }
        let store = NativeGarageVehiclePreferenceStore(directory: root)
        let fileURL = root.appendingPathComponent("Highway.GarageCollection.v1/preferred-car.hgv")
        let empty = try store.read()
        insist(empty == .fresh && empty.vehicleID == 31 && empty.revision == 0)
        let noOp = try store.save(31, replacing: empty)
        insist(noOp == empty && !fm.fileExists(atPath: fileURL.path))
        let a = try NativeGarageCatalogSession(store: store)
        for id in [Int.min,-1,33,Int.max] { refuses { _ = try a.preview(id) }; rejected += 1 }
        let oldA = try a.preview(1), other = try NativeGarageCatalogSession(store: store)
        _ = try a.preview(32); let latestA = try a.preview(1)
        refuses(.staleSelection) { _ = try a.save(oldA) }
        refuses(.staleSelection) { _ = try a.save(other.choice) }; rejected += 2
        insist(!fm.fileExists(atPath: fileURL.path))
        let chosen = try a.save(latestA); insist(chosen.vehicleID == 1 && chosen.revision == 1)
        a.cancel(); insist(a.selectedID == 1, "late cancel must not roll back a completed editor")
        let sameFile = try Data(contentsOf: fileURL)
        insist(sameFile.count == 20)
        let relaunched = try NativeGarageVehiclePreferenceStore(directory: root).read()
        insist(relaunched == chosen)
        refuses(.closed) { _ = try a.preview(0) }
        refuses(.closed) { _ = try a.save(latestA) }
        refuses(.conflict) { _ = try other.save(other.choice) }; rejected += 3
        other.cancel(); insist(try Data(contentsOf:fileURL) == sameFile)
        let b = try NativeGarageCatalogSession(store: store)
        for i in 0..<33 { _ = try b.preview(i) }
        b.cancel(); insist(try Data(contentsOf:fileURL) == sameFile)
        // Disk ABA: two independent owners return to the same numeric variant.
        let stale = try NativeGarageCatalogSession(store: store)
        let second = try store.save(0, replacing: chosen)
        let third = try store.save(chosen.vehicleID, replacing: second)
        insist(third.revision == 3 && third.vehicleID == chosen.vehicleID)
        refuses(.conflict) { _ = try stale.save(stale.choice) }; rejected += 1

        func validChecksum(_ input: Data) -> Data {
            var out = Data(input.prefix(16)); var c: UInt32 = 0xffffffff
            for b in out { c ^= UInt32(b); for _ in 0..<8 { c = (c >> 1) ^ ((c & 1 == 0) ? 0 : 0xedb88320) } }
            c = ~c; for k in (0..<4).reversed() { out.append(UInt8(truncatingIfNeeded: c >> (k*8))) }; return out
        }
        var invalid = [Data(), Data(sameFile.dropLast()), sameFile+Data([0]), Data(repeating:0,count:2048)]
        // Every byte (including revision and checksum); strict semantic fields even if rechecksummed.
        for i in sameFile.indices { var d = sameFile; d[i] ^= 0x40; invalid.append(d) }
        for i in 0..<8 { var d = sameFile; d[i] = 255; invalid.append(validChecksum(d)) }
        var zero = sameFile; for k in 8..<16 { zero[k]=0 }; invalid.append(validChecksum(zero))
        for d in invalid {
            try d.write(to: fileURL); refuses(.invalidRecord) { _ = try store.read() }
            refuses(.invalidRecord) { _ = try store.save(31, replacing: empty) }
            insist(try Data(contentsOf: fileURL) == d); rejected += 2
        }
        var maxed=sameFile; for i in 8..<16 { maxed[i] = 255 }
        try validChecksum(maxed).write(to: fileURL)
        let maxRecord=try store.read()
        refuses(.exhausted) { _ = try store.save(2,replacing:maxRecord) }; rejected += 1
        try fm.removeItem(at:fileURL)
        let target = root.appendingPathComponent("unrelated")
        try sameFile.write(to: target)
        try fm.createSymbolicLink(at: fileURL,withDestinationURL:target)
        refuses(.invalidRecord) { _ = try store.read() }
        refuses(.invalidRecord) { _ = try store.save(4,replacing:empty) }; rejected += 2
        insist(try Data(contentsOf:target) == sameFile)
        print("GARAGE_CATALOG_SWIFT_PASS cars=\(all.count) sourceChecks=\(rowChecks) refusals=\(rejected) cancelWrites=0 persistedBytes=20 default=31 liveInstallations=0")
    }
}
