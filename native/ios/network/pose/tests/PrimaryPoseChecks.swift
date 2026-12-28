import Foundation

private struct PoseVectors: Decodable {
    let source, sha256: String
    let byteCount: Int
    let blobs: [String: String]
    let geometry: GeometrySummary
    let road: [RoadCase]
    let city: [CityCase]
    let cityOrder: [OrderedCity]
}
private struct GeometrySummary: Decodable {
    let routes, rowCount, stride, routeProbes, wrapped, seamProbes: Int
    let validByRoute: [String: Int]
}
private struct RoadCase: Decodable {
    let arcade: Bool
    let raw: String
    let expected: PrimaryRoadCar
    let deferred: [String]?
}
private struct CityCase: Decodable {
    let label, raw: String
    let expected: PrimaryCityCar?
    let location: RidgePoseLocation?
    let deferred: [String]?
}
private struct OrderedCity: Decodable {
    let name: String; let host: Bool; let seat: Int; let rows: [OrderedRow]
}
private struct OrderedRow: Decodable {
    let raw: String; let accepted: Bool; let previousSeq: Int64; let expected: PrimaryCityCar?
}
private struct PoseCheckFailure: Error, CustomStringConvertible { let description: String; init(_ s: String) { description = s } }

@main
struct PrimaryPoseChecks {
    private static let cityMode = RoomMatchMode.city(version: GeneratedRidgeContract.version)
    private static var checks = 0
    private static func check(_ test: @autoclosure () throws -> Bool, _ why: String) throws {
        checks += 1
        guard try test() else { throw PoseCheckFailure(why) }
    }
    private static func near(_ a: Double, _ b: Double) -> Bool { abs(a - b) <= 1e-10 }
    private static func inbox(_ mode: RoomMatchMode, host: Bool = true, seat: Int = 1,
                              id: UInt32 = 52) -> (RoomOutboundQueue, RoomLease, RoomInboundOrder) {
        let queue = RoomOutboundQueue(), token = queue.attach()!, order = RoomInboundOrder()
        precondition(order.attach(token, binding: RoomSeatBinding(host: host, remoteSeat: seat,
            match: RoomMatchBinding(id: id, mode: mode))!, queue: queue))
        return (queue, token, order)
    }
    private static func candidate(_ raw: String, _ token: RoomLease, _ order: RoomInboundOrder) -> RoomMotionCandidate? {
        guard let packet = try? RoomPacket(raw) else { return nil }
        if case .needsPoseValidation(let candidate) = order.read(token, packet: packet, now: 1000) { return candidate }
        return nil
    }
    private static func expectError<T>(_ error: PrimaryPoseError, _ operation: () throws -> T) throws {
        checks += 1
        do { _ = try operation() }
        catch let e as PrimaryPoseError { if e == error { return }; throw PoseCheckFailure("expected \(error), got \(e)") }
        throw PoseCheckFailure("expected \(error), got primary evidence")
    }
    private static func cityEqual(_ a: PrimaryCityCar, _ b: PrimaryCityCar) -> Bool {
        // Every integer-derived field is exact (only the analytic orbital
        // bank depends on host libm evaluation). No px/render or score claim.
        guard a.adrenaline == b.adrenaline, a.ridge == b.ridge, a.prototype == b.prototype,
              a.climb == b.climb, a.banked == b.banked, a.tumbleRoll == b.tumbleRoll, a.tumblePitch == b.tumblePitch,
              (b.banked == true ? near(a.bank, b.bank) : a.bank == b.bank) else { return false }
        return [a.x,a.z,a.altitude,a.azimuth,a.mx,a.mz,a.slip,a.steer,a.pitch,a.roll,a.airPitch,a.airY,a.strut,a.airV,a.brake,a.nitro,a.impact,a.afterglow] ==
               [b.x,b.z,b.altitude,b.azimuth,b.mx,b.mz,b.slip,b.steer,b.pitch,b.roll,b.airPitch,b.airY,b.strut,b.airV,b.brake,b.nitro,b.impact,b.afterglow]
    }
    private static func locationEqual(_ a: RidgePoseLocation?, _ b: RidgePoseLocation?) -> Bool {
        guard let a = a, let b = b else { return a == nil && b == nil }
        guard near(a.along,b.along), near(a.side,b.side), near(a.floor,b.floor) else { return false }
        if let ab = a.bank, let bb = b.bank { if !near(ab, bb) { return false } }
        else if a.bank != nil || b.bank != nil { return false }
        if let x = a.corridor, let y = b.corridor {
            return x.splitID == y.splitID && x.lane == y.lane && near(x.min,y.min) && near(x.max,y.max)
        }
        return a.corridor == nil && b.corridor == nil
    }

    private static func roadParity(_ rows: [RoadCase], validator: RoomPrimaryPoseValidator) throws {
        for (i,row) in rows.enumerated() {
            let mode = RoomMatchMode.road(roam: row.arcade, arcade: row.arcade)
            let (queue, token, order) = inbox(mode)
            defer { _ = queue.disconnect(token) }
            guard let c = candidate(row.raw, token, order) else { throw PoseCheckFailure("road preflight \(i)") }
            let e = try validator.inspectRoad(c, mode: mode, inbox: order)
            try check(e.car == row.expected, "JS Duel.pose #\(i): \(row.raw) got \(e.car), expected \(row.expected)")
            try check(e.candidate.raw == row.raw && order.lastRoadTime == 0 && queue.count == 0,
                      "primary evidence is not a new order or write")
            if let deferred = row.deferred { try check(e.deferredFields == deferred, "source effect fields are not ported") }
        }
    }
    private static func cityParity(_ rows: [CityCase], validator: RoomPrimaryPoseValidator) throws {
        let (queue, token, order) = inbox(cityMode)
        defer { _ = queue.disconnect(token) }
        let journal = try PrimaryCityPoseJournal(validator:validator,inbox:order,lease:token,mode:cityMode)
        var accepted = 0, rejected = 0, ridgeCount = 0, bankCount = 0, splitCount = 0
        for row in rows {
            guard let c = candidate(row.raw, token, order) else { throw PoseCheckFailure("City array header: " + row.label) }
            var sample: CityPrimaryEvidence?
            do {
                sample = try journal.inspect(c)
            } catch let reason as PrimaryPoseError {
                try check(reason == .invalidWords || reason == .invalidLocation, "expected primary validation rejection: \(reason)")
            }
            if let expected = row.expected {
                guard let e = sample else { throw PoseCheckFailure("JS valid / native rejected " + row.label + ": " + row.raw) }
                accepted += 1
                try check(cityEqual(e.car, expected), "City car mismatch \(row.label): got \(e.car), expected \(expected)")
                try check(locationEqual(e.location,row.location), "City exact geometry mismatch \(row.label): got \(String(describing:e.location)), expected \(String(describing:row.location))")
                if e.car.ridge != 0 { ridgeCount += 1 }
                if e.car.banked == true { bankCount += 1 }
                if (e.location?.corridor?.splitID ?? -1) >= 0 { splitCount += 1 }
                if let deferred = row.deferred {
                    try check(e.deferredFields == deferred, "no side-effect payload is approved")
                    try expectError(.deferredFields) { try journal.confirmPrimaryOnly(e) }
                }
                try check(e.candidate.raw == row.raw, "receipt refers to exact input")
            } else {
                rejected += 1
                try check(sample == nil, "JS rejected / native accepted " + row.label)
            }
            try check(order.lastCitySequence == 0 && queue.count == 0, "primary inspection unchanged ordering/queue")
        }
        try check(accepted > 1000 && rejected > 300 && ridgeCount > 1000 && bankCount > 30 && splitCount > 20,
                  "not just trivial or straight-road positive samples")
        print("City primary: \(accepted) accepted / \(rejected) refused; \(ridgeCount) ridge, \(bankCount) banked, \(splitCount) split receipts")
    }
    private static func orderedParity(_ rows: [OrderedCity], validator: RoomPrimaryPoseValidator) throws {
        for group in rows {
            let (queue, token, order) = inbox(cityMode, host:group.host, seat:group.seat)
            defer { _ = queue.disconnect(token) }
            let journal = try PrimaryCityPoseJournal(validator:validator,inbox:order,lease:token,mode:cityMode)
            for row in group.rows {
                var accepted = false
                if let c = candidate(row.raw,token,order) {
                    do {
                        let e = try journal.inspect(c)
                        try check(e.deferredFields.isEmpty, "fixture never promotes an unported effect")
                        // Test-only ordering receipt for a packet with just
                        // its complete validated primary-car data. No live
                        // contact, move, score, passenger or forward action.
                        try journal.confirmPrimaryOnly(e)
                        try check(journal.prior?.candidate == e.candidate,"exact current primary receipt")
                        accepted = true
                        try check(row.expected.map { cityEqual(e.car,$0) } == true, "ordered car data")
                    } catch let reason as PrimaryPoseError {
                        try check(reason == .splitCrossing || reason == .invalidWords || reason == .invalidLocation,
                                  "expected ordered rejection: \(reason)")
                    }
                }
                try check(row.accepted == accepted && row.previousSeq == order.lastCitySequence,
                          group.name + ": wrong source ordering for " + row.raw)
            }
        }
    }
    private static func negativeBoundary(_ data: Data, validator: RoomPrimaryPoseValidator, vectors: PoseVectors) throws {
        var corrupt = data; let firstByte = corrupt.startIndex; corrupt[firstByte] ^= 1
        for bad in [corrupt, Data(data.dropLast()), Data()] {
            do { _ = try RidgePoseGeometry(data: bad); throw PoseCheckFailure("corrupt resource accepted") }
            catch RidgeGeometryError.wrongResource { checks += 1 }
        }
        let group = vectors.cityOrder[0].rows
        let (queue, token, order) = inbox(cityMode)
        let first = candidate(group[0].raw,token,order)!
        try expectError(.wrongMode) { try PrimaryCityPoseJournal(validator:validator,inbox:order,lease:token,mode:.road(roam:true,arcade:true)) }
        try expectError(.wrongRevision) { try PrimaryCityPoseJournal(validator:validator,inbox:order,lease:token,mode:.city(version:"cg4-a40")) }
        let journal = try PrimaryCityPoseJournal(validator:validator,inbox:order,lease:token,mode:cityMode)
        let competingJournal = try PrimaryCityPoseJournal(validator:validator,inbox:order,lease:token,mode:cityMode)
        let prior = try journal.inspect(first)
        try check(prior.location?.corridor?.splitID == 0 && order.lastCitySequence == 0, "exact first branch, before confirmation")
        // Two independently legal proposals share one sequence; only the
        // confirmed packet supplies history. Never use a guessed sibling.
        let alternativeRaw = group[4].raw.replacingOccurrences(of:"\"seq\":3",with:"\"seq\":1")
            .replacingOccurrences(of:"\"warp\":1",with:"\"warp\":0")
        let alternate = try competingJournal.inspect(candidate(alternativeRaw,token,order)!)
        try check(alternate.location?.corridor?.lane != prior.location?.corridor?.lane && alternate.header.seq == prior.header.seq,
                  "distinct independently valid same-sequence branch proposals")
        try journal.confirmPrimaryOnly(prior)
        try check(order.lastCitySequence == 1 && journal.prior?.candidate == prior.candidate,"fixture first exact order receipt")
        try expectError(.staleSequence) { try journal.confirmPrimaryOnly(alternate) }
        try expectError(.missingHistory) { try competingJournal.inspect(candidate(group[2].raw,token,order)!) }
        try expectError(.missingHistory) { try PrimaryCityPoseJournal(validator:validator,inbox:order,lease:token,mode:cityMode) }
        let bad = candidate(group[1].raw,token,order)!
        try expectError(.splitCrossing) { try journal.inspect(bad) }
        try check(order.lastCitySequence == 1, "invalid lane did not consume future sequence")
        let valid = try journal.inspect(candidate(group[2].raw,token,order)!)
        try journal.confirmPrimaryOnly(valid)
        try check(order.lastCitySequence == 2,"same-lane exact sequence commit")
        try expectError(.staleSequence) { try journal.inspect(first) }
        try check(!order.confirmExternallyValidatedMotion(prior.candidate), "late old primary cannot overwrite newer accepted sequence")
        let pending = try journal.inspect(candidate(group[4].raw,token,order)!)
        try check(queue.disconnect(token) && !order.confirmExternallyValidatedMotion(pending.candidate), "late evidence ignored even before cleanup")
        try expectError(.staleLease) { try journal.inspect(pending.candidate) }
        try check(order.disconnect(token), "old inbox cleanup")
        let replacement = queue.attach()!
        try check(order.attach(replacement,binding:RoomSeatBinding(host:true,remoteSeat:1,match:RoomMatchBinding(id:52,mode:cityMode))!,queue:queue), "fresh lease")
        let freshJournal = try PrimaryCityPoseJournal(validator:validator,inbox:order,lease:replacement,mode:cityMode)
        try check(!order.confirmExternallyValidatedMotion(pending.candidate) && order.lastCitySequence == 0, "stale prior cannot affect new lease")
        try expectError(.staleLease) { try journal.inspect(pending.candidate) }
        try expectError(.staleLease) { try freshJournal.inspect(pending.candidate) }
        let fresh = try freshJournal.inspect(candidate(group[0].raw,replacement,order)!)
        try check(fresh.candidate != prior.candidate && freshJournal.prior == nil && order.lastCitySequence == 0,"new owner doesn't retain prior")
        // Malformed/non-primary instructions must not even reach POSE decoder.
        for raw in [#"{"type":"state","id":52,"time":1,"car":true}"#,
                    #"{"type":"cityPose","version":"cg4-a41","id":52,"seq":1,"warp":0,"car":{}}"#,
                    #"{"type":"cityMove","version":"cg4-a41","id":52,"seq":1,"dest":{"x":0,"z":0}}"#,
                    #"{"type":"cityPose","version":"cg4-a41","id":52,"seq":true,"warp":0,"car":[0]}"#] {
            try check(candidate(raw,replacement,order) == nil,"non-primary command/refused outer shape")
        }
        try check(order.lastCitySequence == 0 && queue.count == 0,"no world/control writes after rejected effects")
    }
    static func main() throws {
        guard CommandLine.arguments.count == 3 else { throw PoseCheckFailure("vectors and ridge rows required") }
        let vectors = try JSONDecoder().decode(PoseVectors.self, from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        let data = try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2]))
        try check(vectors.source == "2bb35b1ea71b80acae63d5effbf8e616adc08274" && vectors.blobs.count == 26,
            "identified original source")
        try check(vectors.sha256 == GeneratedRidgeContract.sha256 && vectors.byteCount == GeneratedRidgeContract.byteCount,
                  "resource pin and oracle agree")
        let summary = vectors.geometry
        try check(summary.routes == 17 && summary.rowCount == 1284 && summary.stride == 5 && summary.routeProbes > 2000 &&
                  summary.validByRoute.count == 17 && summary.validByRoute.values.allSatisfy{$0 > 0} && summary.wrapped > 1000 && summary.seamProbes > 100,
                  "every original City ridge and nontrivial seam samples")
        let validator = RoomPrimaryPoseValidator(geometry:try RidgePoseGeometry(data:data))
        try roadParity(vectors.road,validator:validator)
        try cityParity(vectors.city,validator:validator)
        try orderedParity(vectors.cityOrder,validator:validator)
        try negativeBoundary(data,validator:validator,vectors:vectors)
        print("\(checks) offline primary road/City pose checks; no game/world authority or production transport")
    }
}
