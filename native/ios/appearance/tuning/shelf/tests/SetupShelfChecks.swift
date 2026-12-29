import Foundation

private struct Witness: Decodable {
    let car: Int
    let name: String
    let renamed: String
    let tuning: TuningSelection
    struct Label: Decodable { let label: String; let accepted: Bool }
    let nameCases: [Label]
}
private struct TestFailure: Error, CustomStringConvertible { let description: String }
@main struct ShelfChecks {
    @MainActor static func main() throws {
        let cases = try JSONDecoder().decode([Witness].self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("hwy-setup-shelf-" + UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: dir) }
        let fitted = NativeGarageTuningFileStore(directory: dir)
        let shelf = NativeGarageSetupShelf(directory: dir, tuning: fitted)
        var assertions = 0, rejected = 0
        func check(_ condition: @autoclosure () throws -> Bool,_ message: String) throws {
            guard try condition() else { throw TestFailure(description: message) }; assertions += 1
        }
        func refuses(_ message: String, _ op: () throws -> Void) throws {
            do { try op() } catch { rejected += 1; return }
            throw TestFailure(description: "did not reject: " + message)
        }
        for w in cases {
            let car = w.car
            let session = NativeGarageTuningEditSession(store: fitted)
            let active = try session.open(vehicleID: car)
            let before = try shelf.read(car)
            try check(before.revision == 0 && before.rows.isEmpty, "fresh")
            let uncommitted = try session.select(.highway, using: active)
            let snapshot = try shelf.add(name: "Factory", from: uncommitted.saved)
            let factory = snapshot.rows[0]
            try check(factory.tuning == active.saved.selection && factory.tuning != uncommitted.draft, "never save a draft as equipped")
            try session.cancel(using: uncommitted)
            let equipped = try fitted.save(w.tuning,replacing: active.saved)
            let added = try shelf.add(name: "  Café   Ｘ  ", from: equipped)
            let chosen = added.rows.last!
            try check(chosen.name == w.name && chosen.tuning == w.tuning && NativeBodyLook.validID(chosen.id), "source row")
            let c = try shelf.preview(id: chosen.id, in: added)
            try check(c.calculated == NativeTuning.setup(vehicleID: car, tuning: w.tuning), "source calculation")
            try check(shelf.read(car) == added && fitted.load(vehicleID: car) == equipped,"choice/cancel has no writes")
            try refuses("source duplicate") { _ = try shelf.add(name:"cafe\u{301} x", from:equipped) }
            let old = try shelf.preview(id: factory.id, in: added)
            _ = try shelf.confirm(.rename("  👀\u{feff} pass  "), choice:c)
            _ = try shelf.confirm(.delete, choice:old) // original row-based rebase for unrelated deletion
            let merged = try shelf.read(car)
            try check(merged.rows.count == 1 && merged.rows[0].name == w.renamed &&
                      merged.rows[0].id == chosen.id && merged.rows[0].tuning == w.tuning, "source merged bank")
            try refuses("stale rename even if target same") { _ = try shelf.confirm(.rename(w.renamed), choice:c) }
            try refuses("deleted row apply") { _ = try shelf.confirm(.saveForFutureDrive, choice:old) }
            try refuses("displaced active tune") { _ = try shelf.add(name:"Stale", from:active.saved) }
            let updated = try shelf.preview(id:chosen.id, in:merged)
            _ = try shelf.confirm(.rename(w.name), choice:updated)
            try refuses("same-value ABA") { _ = try shelf.confirm(.replaceWithEquipped, choice:c) }
            let bank = try shelf.read(car)
            let same = try shelf.preview(id: chosen.id, in:bank)
            _ = try shelf.confirm(.saveForFutureDrive, choice:same)
            try check(fitted.load(vehicleID: car) == equipped && shelf.read(car) == bank, "no-op apply")
            let different = try fitted.save(active.saved.selection, replacing:equipped)
            try refuses("old active on replace") { _ = try shelf.confirm(.replaceWithEquipped, choice:same) }
            try refuses("old active on apply") { _ = try shelf.confirm(.saveForFutureDrive, choice:same) }
            let fresh = try shelf.preview(id:chosen.id, in:bank)
            _ = try shelf.confirm(.saveForFutureDrive, choice:fresh)
            let restored = try shelf.equipped(car)
            try check(restored.revision == different.revision+1 && restored.selection == chosen.tuning,"applies stored value only")
            // Replacement captures the actual equipped record at request time,
            // not a later edit or an arbitrary value supplied by the UI.
            let street = try fitted.save(active.saved.selection, replacing: restored)
            let replace = try shelf.preview(id:chosen.id, in:bank)
            _ = try shelf.confirm(.replaceWithEquipped, choice:replace)
            let replaced = try shelf.read(car)
            try check(replaced.rows[0].id == chosen.id && replaced.rows[0].name == chosen.name &&
                      replaced.rows[0].tuning == street.selection, "replace only captured equipment")
            try check(fitted.load(vehicleID: car) == street && replaced.rows[0].stamp > chosen.stamp, "replace no fit")
            try refuses("replacement invalidates captured old row") { _ = try shelf.confirm(.delete, choice:replace) }
            let restoredAgain = try fitted.save(w.tuning, replacing:street)
            for n in w.nameCases {
                if n.accepted {
                    let s = try shelf.add(name:n.label, from:restoredAgain)
                    let last = try shelf.preview(id:s.rows.last!.id, in:s)
                    _ = try shelf.confirm(.delete, choice:last)
                } else {
                    try refuses("source name") { _ = try shelf.add(name:n.label, from:restoredAgain) }
                }
            }
            let reopen = NativeGarageSetupShelf(directory:dir, tuning:NativeGarageTuningFileStore(directory:dir))
            try check(reopen.read(car) == shelf.read(car), "relaunch")
            try refuses("wrong presenter") { _ = try reopen.confirm(.delete, choice:fresh) }
        }
        let car = 31, active = try shelf.equipped(car)
        let sigma = try shelf.add(name:"ΣΟΣ", from:active)
        try refuses("unicode final sigma") { _ = try shelf.add(name:"σος", from:active) }
        let sigmaRow = try shelf.preview(id:sigma.rows.last!.id,in:sigma)
        _ = try shelf.confirm(.delete,choice:sigmaRow)
        while try shelf.read(car).rows.count < 8 {
            let count = try shelf.read(car).rows.count
            _ = try shelf.add(name:"Build \(count)", from:active)
        }
        let full = try shelf.read(car)
        try refuses("full bank") { _ = try shelf.add(name:"ninth", from:active) }
        try check(shelf.read(car) == full, "limit unchanged")
        for car in [-1,33,Int.max] { try refuses("invalid car") { _ = try shelf.read(car) } }
        let url = dir.appendingPathComponent("Highway.NamedSetups.v1/bank-31.hgss")
        let bytes = try Data(contentsOf:url), raw = String(decoding: bytes.dropFirst(8), as:UTF8.self)
        func sealed(_ text: String) -> Data {
            var c: UInt32 = .max
            for b in text.utf8 {
                c ^= UInt32(b)
                for _ in 0..<8 { c = (c >> 1) ^ ((c & 1 == 1) ? 0xedb88320 : 0) }
            }
            c = ~c
            var data = Data("HGSS".utf8)
            data.append(contentsOf: [24,16,8,0].map { UInt8(truncatingIfNeeded:c >> $0) })
            data.append(contentsOf:text.utf8)
            return data
        }
        try check(sealed(raw) == bytes,"independent format oracle")
        var validLooking = bytes; validLooking[8 + raw.utf8.distance(from: raw.utf8.startIndex, to: raw.range(of: "Build")!.lowerBound)] ^= 1
        let mutations = [Data(), Data(repeating:32,count:NativeGarageSetupShelf.maxRecordBytes+1), bytes.dropLast(1),
                         validLooking, sealed(raw + "\n"), sealed(raw.replacingOccurrences(of:"\"version\":1",with:"\"version\":3")),
                         sealed(raw.replacingOccurrences(of:"\"car\":31",with:"\"car\":1")),
                         sealed(raw.replacingOccurrences(of:"\"car\":31",with:"\"car\":31,\"car\":31")),
                         sealed(raw.replacingOccurrences(of:"\"car\":31",with:"\"extra\":true,\"car\":31")),
                         sealed(raw.replacingOccurrences(of:"Build 2",with:"Build 1"))]
        for broken in mutations {
            try broken.write(to:url,options:.atomic)
            try refuses("broken bank") { _ = try shelf.read(car) }
            try refuses("don't overwrite corrupt bank") { _ = try shelf.add(name:"no",from:active) }
            try check(try Data(contentsOf:url) == broken, "corruption preserved")
        }
        try bytes.write(to:url,options:.atomic)
        for r in full.rows {
            let latest = try shelf.read(car)
            _ = try shelf.confirm(.delete,choice:shelf.preview(id:r.id,in:latest))
        }
        let empty = try shelf.read(car)
        try check(empty.rows.isEmpty && empty.revision > full.revision, "durable tombstone")
        try FileManager.default.removeItem(at:url); try FileManager.default.createSymbolicLink(at:url, withDestinationURL:dir.appendingPathComponent("missing"))
        try refuses("dangling link") { _ = try shelf.read(car) }
        try check(cases.count == 33, "whole original fleet")
        print("NATIVE_SETUP_SHELF_PASS cars=\(cases.count) sourceNames=\(cases.count*10) assertions=\(assertions) rejected=\(rejected) fitOwnerInstalls=0")
    }
}
