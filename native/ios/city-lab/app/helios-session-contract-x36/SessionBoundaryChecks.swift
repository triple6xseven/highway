import Foundation

// Host-only cross-owner regression on real production code. Deliberately
// no setters, fixture owner, fabricated stage token, or wider runtime scope.
private struct Failure: Error, CustomStringConvertible {
    let description: String
    init(_ message: String) { description = message }
}
private func require(_ value: Bool, _ why: String) throws {
    guard value else { throw Failure(why) }
}
@main private enum Checks {
    @MainActor static func main() {
        do {try check()} catch {
            FileHandle.standardError.write(Data(("X36_SESSION_FAIL: "+String(describing:error)+"\n").utf8))
            exit(1)
        }
    }
    @MainActor private static func check() throws {
        guard CommandLine.arguments.count == 3 else { throw Failure("need west & traffic source packages") }
        let west = try CityTileArchive.load(from: URL(fileURLWithPath: CommandLine.arguments[1]), scope: .qualifiedWest)
        let registry = try CityTrafficRegistry(data: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[2])))
        let east = [170,171,188,189], left = [169,170,187,188]
        let wanted = [133,134,135,136,151,154,169,170,171,187,188,189,190]
        let holes = [152,153,172]
        try require(east == CityTileGrid.scopeIDs && west.tileIDs == [169,170,171,187,188,189], "existing source domain changed; re-audit")
        func open() throws -> CityVehicleSession {
            try CityVehicleSession(archive: west, start: .recoverArmedAcross, tiles: east, capacity: 4,
                referenceTrig: .node24LinuxX64, wallPolicy: .qualifiedTowerFaces,
                streetPolicy: .qualifiedLocalProps, trafficPolicy: .qualifiedLocal(registry),
                greenStartPolicy: .qualifiedLocalStock, checkpointPolicy: .qualifiedLocalStock, recoverPolicy: .qualifiedLocalStock)
        }
        let subject = try open(), control = try open()
        let token = subject.lease, s0 = subject.snapshot, w0 = try subject.wheelHistory(lease: token)
        guard let r0 = try subject.recoveryPoint(lease: token) else { throw Failure("initial original safe point missing") }
        let cut = try subject.admit(east, lease: token)
        func unchanged() throws {
            try require(subject.snapshot == s0 && subject.tileIDs == east && subject.residentHeightBytes == 4*CityTileGrid.tileBytes,
                        "refusal altered committed owner/world")
            try require(try subject.wheelHistory(lease: token) == w0 && subject.acceptsRecovery(r0, lease: token),
                        "refusal invalidated patch or current recovery receipt")
        }
        let unavailable = wanted.filter { !west.tileIDs.contains($0) }
        try require(unavailable == [133,134,135,136,151,154,190], "new/old set mismatch")
        for id in unavailable + holes {
            // One invalid member last, otherwise valid within capacity.
            do { _ = try subject.admit([170,171,188,id], lease: token); throw Failure("outside tile accepted: "+String(id)) }
            catch CityTileError.invalidWindow {}
            try unchanged()
        }
        for ids in [wanted, [170,170], []] {
            do { _ = try subject.admit(ids, lease: token); throw Failure("oversize/duplicate/empty window accepted") }
            catch CityTileError.invalidWindow {}
            try unchanged()
        }
        do { _ = try subject.admit(east, lease: control.lease); throw Failure("foreign lease admitted") }
        catch CitySessionError.unavailableOwner {}
        try unchanged()
        let reordered = try subject.admit(Array(east.reversed()), lease: token)
        try require(cut?.revision == reordered?.revision, "idempotent permutation revoked a receipt")
        try unchanged()

        // Window transaction and physics transaction are DISTINCT. Successful
        // removal of current pose followed by refusal leaves newer residency,
        // zero changes to physics, and NO authority from the previous window.
        let moved = try subject.admit(left, lease: token)
        try require(moved?.revision != cut?.revision && !subject.acceptsRecovery(r0, lease: token), "cache ABA on switch")
        let command = PassAssistCommand(steer:0, throttle:0, brake:0, handbrake:0, nitro:false)
        do { _ = try subject.step(command, lease: token); throw Failure("tick without body tile committed") }
        catch CityTileError.unavailableTile {}
        try require(subject.tileIDs == left && subject.snapshot == s0, "failed tick reversed window or mutated physics")
        try require(try subject.wheelHistory(lease: token) == w0, "failed tick mutated wheel authority")
        _ = try subject.admit(east, lease: token)
        try require(!subject.acceptsRecovery(r0, lease: token), "identical IDs revived stale Recover")
        do { _ = try subject.recover(r0, lease: token); throw Failure("stale receipt consumed on returned tile set") }
        catch CityRecoverError.staleReceipt {}
        guard let r1 = try subject.recoveryPoint(lease: token) else {throw Failure("fresh recovery probe unavailable")}
        try require(r0.selection == r1.selection && r0 != r1, "same safe answer must have fresh window identity")
        try require(!control.acceptsRecovery(r1, lease: control.lease), "identical owner state shared a capability")
        try subject.pause(lease: token); try subject.resume(lease: token)
        try require(!subject.acceptsRecovery(r1, lease: token), "pause/resume revived same-tick receipt")
        try require(try subject.step(command, lease: token) == control.step(command, lease: control.lease),
                    "retry diverged from untouched owner")
        _ = try subject.retire(lease: token)
        try require(subject.tileIDs.isEmpty && subject.residentHeightBytes == 0, "retired window retained")
        do { _ = try subject.admit(east, lease: token); throw Failure("retired owner accepted") }
        catch CitySessionError.unavailableOwner {}
        _ = try control.retire(lease: control.lease)
        print("X36_SESSION_BOUNDARY_PASS outside=7 holes=3 residentCap=4 foreign/duplicate/overflow/empty refused; committed-window vs refused-tick distinguished; ABA/recover/pause/retire denied; retry equals independent control. Old qualified host scope only.")
    }
}
