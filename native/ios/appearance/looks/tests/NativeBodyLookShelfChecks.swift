import Foundation

private enum TestError: Error { case failed(String) }
private func check(_ condition: @autoclosure () throws -> Bool, _ why: String) throws {
    guard try condition() else { throw TestError.failed(why) }
}
@MainActor private func rejects<E: Error & Equatable>(_ expected: E, _ body: () throws -> Void) throws {
    do { try body() } catch let e as E where e == expected { return }
    throw TestError.failed("Expected \(expected)")
}

@main private struct NativeBodyLookShelfChecks {
    @MainActor static func main() throws {
        let fm = FileManager.default
        let base = fm.temporaryDirectory.appendingPathComponent("Highway.Looks.\(UUID().uuidString)", isDirectory: true)
        try fm.createDirectory(at: base, withIntermediateDirectories: true); defer { try? fm.removeItem(at: base) }
        let folder = base.appendingPathComponent("Highway.BodyLooks.v1", isDirectory: true)
        let file = folder.appendingPathComponent("looks-31.shelf")
        let foreign = base.appendingPathComponent("finish-vinyl-tune-separate")
        let otherBytes = Data("a different owner's bytes".utf8)
        try otherBytes.write(to: foreign)
        // Save Equipped derives its code from the actual body record,
        // never the private Stock spare or a proposed renderer preview.
        let body = NativeGarageKitFileStore(directory: base)
        let tuned = NativeBodyKitCode.stock.fitting(5, at: .front).fitting(1, at: .wing)
        var state = NativeBodyKitState(equipped: tuned)
        _ = state.toggleStock()
        let bodyRecord = try body.save(state, replacing: body.load(vehicleID: 31))
        let equipped = try NativeBodyAppearanceDescriptor(vehicleID: 31, equipped: bodyRecord.state.equipped)
        let bodyFile = base.appendingPathComponent("Highway.BodyGarage.v1/body-31.kit")
        let bodyBytes = try Data(contentsOf: bodyFile)
        let shelf = NativeBodyLookShelfStore(directory: base)
        let absent = try shelf.load(vehicleID: 31)
        try check(absent.vehicleID == 31 && absent.rows.isEmpty && absent.revision == 0 &&
                  !fm.fileExists(atPath: folder.path), "read only first open")
        try rejects(NativeGarageStoreError.invalidVehicle) { _ = try shelf.load(vehicleID: 33) }
        let wrongCar = try NativeBodyAppearanceDescriptor(vehicleID: 30, equipped: .stock)
        try rejects(NativeGarageStoreError.invalidVehicle) { _ = try shelf.append(name: "Wrong car", equipped: wrongCar, replacing: absent) }
        for name in ["", "   ", "a\u{0001}", "a\u{202e}", String(repeating: "a", count: 25), String(repeating: " ", count: 101)] {
            try rejects(NativeBodyLookError.invalidName) { _ = try shelf.append(name: name, equipped: equipped, replacing: absent) }
        }
        try check(!fm.fileExists(atPath: folder.path), "invalid choices never write")
        let first = try shelf.append(name: "  Cafe\u{301}\u{2003} Night ", equipped: equipped, replacing: absent)
        let row1 = first.rows[0]
        try check(first.revision == 1 && row1.name == "Café Night" && NativeBodyLook.validID(row1.id) &&
                  row1.kit == .stock && bodyRecord.state.spare == tuned, "source normalization, actual equipped not spare")
        let firstBytes = try Data(contentsOf: file)
        try check(firstBytes.count == 16 + 17 + row1.name.utf8.count, "exact compact shelf length")
        let shelf2 = NativeBodyLookShelfStore(directory: base)
        try check(try shelf2.load(vehicleID: 31) == first, "relaunch retains identity")
        for _ in 0..<32 { try check(try shelf2.look(rowID: row1.id, in: first) == row1, "lookup by stable ID") }
        try check(try Data(contentsOf: file) == firstBytes, "repeated preview lookup performs no writes")
        try rejects(NativeBodyLookError.duplicate) {
            _ = try shelf.append(name: "ＣＡＦÉ  NIGHT", equipped: equipped, replacing: first)
        }
        try rejects(NativeBodyLookError.invalidID) { _ = try shelf.delete(rowID: "ABCDEFABCDEFABCDEFABCDEF", replacing: first) }
        try rejects(NativeBodyLookShelfError.rowMissing) { _ = try shelf.look(rowID: "abcdefabcdefabcdefabcdef", in: first) }
        let secondDesc = try NativeBodyAppearanceDescriptor(vehicleID: 31, equipped: tuned)
        let second = try shelf.append(name: "ΟΣ", equipped: secondDesc, replacing: first)
        let row2 = second.rows[1]
        try check(second.revision == 2 && row2.kit == tuned, "complete stable kit stored")
        try rejects(NativeBodyLookError.duplicate) {
            _ = try shelf2.append(name: "ος", equipped: equipped, replacing: second)
        }
        // Old displayed shelf cannot select or delete even an unchanged row.
        try rejects(NativeGarageStoreError.conflict) { _ = try shelf2.delete(rowID: row1.id, replacing: first) }
        try rejects(NativeGarageStoreError.conflict) { _ = try shelf2.look(rowID: row1.id, in: first) }
        try rejects(NativeGarageStoreError.conflict) { _ = try shelf2.append(name: "Stale", equipped: equipped, replacing: first) }
        let third = try shelf2.append(name: "Road", equipped: equipped, replacing: second)
        let fourth = try shelf.append(name: "Ice", equipped: equipped, replacing: third)
        let fifth = try shelf.append(name: String(repeating: "🛣", count: 24), equipped: equipped, replacing: fourth)
        let sixth = try shelf.append(name: "Aurora", equipped: equipped, replacing: fifth)
        let good = try Data(contentsOf: file)
        try check(sixth.rows.count == 6 && Set(sixth.rows.map(\.id)).count == 6 &&
                  sixth.rows[4].name.utf8.count == 96 && good.count <= NativeBodyLookShelfStore.maximumRecordBytes, "max looks and bounded Unicode")
        try rejects(NativeBodyLookError.limit) { _ = try shelf.append(name: "Seventh", equipped: equipped, replacing: sixth) }
        try check(try Data(contentsOf: file) == good, "limit failure preserves shelf")
        let missing: String = "000000000000000000000000"
        try rejects(NativeBodyLookShelfError.rowMissing) { _ = try shelf.delete(rowID: missing, replacing: sixth) }

        // Real on-disk corruption: use exact validated row bytes and then
        // change header, identity, code/UTF-8/name normalization or duplicates.
        func changed(_ i: Int, _ value: UInt8) -> Data { var d = good; d[i] = value; return d }
        var zeroRev = good; zeroRev.replaceSubrange(8..<16, with: [UInt8](repeating: 0, count: 8))
        let secondStart = 16 + 17 + row1.name.utf8.count
        var duplicatedID = good
        duplicatedID.replaceSubrange(secondStart..<(secondStart+12), with: good[16..<28])
        var duplicatedName = good
        let originalNameCount = Int(good[secondStart+12])
        duplicatedName[secondStart+12] = UInt8(row1.name.utf8.count)
        duplicatedName.replaceSubrange((secondStart+17)..<(secondStart+17+originalNameCount), with: row1.name.utf8)
        // Noncanonical but otherwise valid decomposed UTF8 must not be
        // normalized and silently re-saved by a durable record decoder.
        var decomposed = good
        let decomposedName = Array("Cafe\u{301} Night".utf8)
        decomposed[28] = UInt8(decomposedName.count)
        decomposed.replaceSubrange(33..<(33 + row1.name.utf8.count), with: decomposedName)
        let invalid = [Data(), good.prefix(15), good.prefix(good.count-1), good+Data([0]), changed(0,0), changed(4,2),
                       changed(5,1), changed(6,7), changed(7,28), zeroRev, changed(28,0), changed(28,97),
                       changed(29,0xff), changed(33,0xff), duplicatedID, duplicatedName, decomposed,
                       good + Data(repeating: 0, count: 65536)]
        for bytes in invalid {
            try bytes.write(to: file)
            try rejects(NativeGarageStoreError.invalidRecord) { _ = try shelf.load(vehicleID: 31) }
            try rejects(NativeGarageStoreError.invalidRecord) { _ = try shelf.delete(rowID: row1.id, replacing: sixth) }
            try check(try Data(contentsOf: file) == bytes, "corruption untouched")
        }
        var exhausted = good
        exhausted.replaceSubrange(8..<16, with: [UInt8](repeating: 255, count: 8))
        try exhausted.write(to: file)
        let over = try shelf.load(vehicleID: 31)
        try rejects(NativeGarageStoreError.exhausted) { _ = try shelf.delete(rowID: row2.id, replacing: over) }
        try check(try Data(contentsOf: file) == exhausted, "revision exhaustion never wraps")
        try good.write(to: file)

        // Real I/O failure: no possible directory at the unrelated file.
        let blocked = NativeBodyLookShelfStore(directory: foreign)
        var blockedError = false
        do {
            let previous = try blocked.load(vehicleID: 31)
            _ = try blocked.append(name: "Blocked", equipped: equipped, replacing: previous)
        } catch { blockedError = true }
        try check(blockedError && (try Data(contentsOf: foreign)) == otherBytes, "filesystem refusal preserves unrelated owner")

        // Existing save write refusal must leave its exact row IDs/revision
        // intact. Non-root host can guarantee this using permissions.
        var permissionRefusals = 0
        if geteuid() != 0 {
            try fm.setAttributes([.posixPermissions: 0o400], ofItemAtPath: file.path)
            try fm.setAttributes([.posixPermissions: 0o500], ofItemAtPath: folder.path)
            do {
                defer {
                    try? fm.setAttributes([.posixPermissions: 0o700], ofItemAtPath: folder.path)
                    try? fm.setAttributes([.posixPermissions: 0o600], ofItemAtPath: file.path)
                }
                var refused = false
                do { _ = try shelf.delete(rowID: row2.id, replacing: sixth) } catch { refused = true }
                try check(refused && (try Data(contentsOf: file)) == good, "real atomic refusal left old record")
                permissionRefusals += 1
            }
        }
        let deleted = try shelf.delete(rowID: row2.id, replacing: sixth)
        try check(deleted.rows == sixth.rows.filter { $0.id != row2.id } && deleted.revision == 7, "retry exact row deletion; other order and IDs intact")
        try rejects(NativeBodyLookShelfError.rowMissing) { _ = try shelf.look(rowID: row2.id, in: deleted) }
        let reAdded = try shelf.append(name: row2.name, equipped: secondDesc, replacing: deleted)
        try check(reAdded.rows.last?.id != row2.id && reAdded.rows.last?.kit == row2.kit, "name reuse receives new row identity")
        try rejects(NativeGarageStoreError.conflict) { _ = try shelf.delete(rowID: row2.id, replacing: sixth) }
        var empty = reAdded
        for row in reAdded.rows { empty = try shelf.delete(rowID: row.id, replacing: empty) }
        try check(empty.rows.isEmpty && empty.revision == 14 && (try Data(contentsOf: file)).count == 16 && (try shelf2.load(vehicleID: 31)) == empty,
                  "empty-shelf revision tombstone rejects ABA after deletion of last row")
        try rejects(NativeGarageStoreError.conflict) { _ = try shelf.append(name: "Old empty token", equipped: equipped, replacing: absent) }

        // Cross-car save and absolute worst-case encoded byte count.
        let bingo = try shelf.load(vehicleID: 28), bingoDesc = try NativeBodyAppearanceDescriptor(vehicleID: 28, equipped: .stock)
        var maxShelf = bingo
        for i in 0..<6 {
            let scalar = UnicodeScalar(0x1f600 + i)!
            let name = String(repeating: String(scalar), count: 24)
            maxShelf = try shelf.append(name: name, equipped: bingoDesc, replacing: maxShelf)
        }
        let maxFile = folder.appendingPathComponent("looks-28.shelf")
        try check(try Data(contentsOf: maxFile).count == 694 && NativeBodyLookShelfStore.maximumRecordBytes == 694,
                  "absolute Unicode bound exactly 694 bytes")
        try check(try shelf2.load(vehicleID: 28) == maxShelf && shelf.load(vehicleID: 31) == empty,
                  "independent original vehicle storage")
        for id in 0..<NativeBodyGarage.vehicleCount {
            let r = try shelf.load(vehicleID: id)
            try check(r.vehicleID == id && (id == 28 || id == 31 || (r.revision == 0 && r.rows.isEmpty)), "sparse original IDs")
        }
        try check(Set(try fm.contentsOfDirectory(atPath: folder.path)) == ["looks-31.shelf", "looks-28.shelf"], "other look reads created no files")
        try check(try body.load(vehicleID: 31) == bodyRecord && Data(contentsOf: bodyFile) == bodyBytes &&
                  Data(contentsOf: foreign) == otherBytes, "body/spare, finish, vinyl and tunes untouched")
        print("NATIVE_BODY_LOOK_SHELF_PASS vehicleIDs=33 maxRows=6 maxRecordBytes=694 stableIDs=1 UnicodeDuplicatesRejected=2 previewReadsNoWrite=32 invalidForms=\(invalid.count) durableABARejected=1 exactDelete=1 emptyTombstoneBytes=16 atomicPermissionRefusals=\(permissionRefusals) bodyBytesPreserved=\(bodyBytes.count)")
    }
}
