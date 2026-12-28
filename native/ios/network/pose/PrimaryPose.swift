import Foundation
import CoreFoundation

// These are normalized *remote visual words*, never locally earned score,
// life, collision, destination or authority. No original packet is forwarded.
struct PrimaryRoadCar: Decodable, Equatable {
    let s, x, v, vx, yaw, steer, strut, airY, airPitch, pitch, roll: Double
    let brake, nitro, invulnerable, lives, impact, slip: Double
    let tumbleRoll, tumblePitch: Double?
    let airborne: Bool?
    let airV, flightGravity: Double?
}
struct PrimaryCityCar: Decodable, Equatable {
    let adrenaline: Bool
    let ridge: Int
    let climb: Double
    let prototype: Int
    let bank: Double
    let banked: Bool?
    let tumbleRoll, tumblePitch: Double
    let x, z, altitude, azimuth, mx, mz, slip, steer, pitch, roll, airPitch, airY, strut, airV: Double
    let brake, nitro, impact, afterglow: Double
}

enum PrimaryPoseError: Error, Equatable {
    case malformed, wrongMode, wrongRevision, invalidWords, invalidLocation, staleLease, staleSequence, missingHistory, splitCrossing, deferredFields
}
struct RoadPrimaryEvidence {
    let candidate: RoomMotionCandidate // receipt subject only; raw extras are UNVALIDATED
    let header: RoadMotionHeader
    let car: PrimaryRoadCar
    let deferredFields: [String]
    fileprivate init(candidate: RoomMotionCandidate, header: RoadMotionHeader, car: PrimaryRoadCar, deferredFields: [String]) {
        self.candidate = candidate; self.header = header; self.car = car; self.deferredFields = deferredFields
    }
}
struct CityPrimaryEvidence {
    let candidate: RoomMotionCandidate
    let header: CityMotionHeader
    let car: PrimaryCityCar
    let location: RidgePoseLocation?
    let deferredFields: [String]
    fileprivate let lease: RoomLease // same local owner generation, never on wire
    fileprivate init(candidate: RoomMotionCandidate, header: CityMotionHeader, car: PrimaryCityCar,
                     location: RidgePoseLocation?, deferredFields: [String], lease: RoomLease) {
        self.candidate = candidate; self.header = header; self.car = car; self.location = location; self.deferredFields = deferredFields; self.lease = lease
    }
}
enum PrimaryPoseEvidence {
    case road(RoadPrimaryEvidence)
    case city(CityPrimaryEvidence)
}

private func poseNumber(_ value: Any?) -> Double? {
    guard let n = value as? NSNumber, CFGetTypeID(n) != CFBooleanGetTypeID(), n.doubleValue.isFinite else { return nil }
    return n.doubleValue
}
private func poseTrue(_ value: Any?) -> Bool {
    guard let n = value as? NSNumber, CFGetTypeID(n) == CFBooleanGetTypeID() else { return false }
    return n.boolValue
}
private func poseInteger(_ value: Any?) -> Int64? {
    guard let n = poseNumber(value), n.rounded(.towardZero) == n, abs(n) <= 9_007_199_254_740_991 else { return nil }
    return Int64(n)
}
private func nonNull(_ value: Any?) -> Any? {
    guard let value = value, !(value is NSNull) else { return nil }; return value
}
private func clampPose(_ n: Double, _ lo: Double, _ hi: Double) -> Double { max(lo, min(hi, n)) }
private func clampWire(_ value: Any?, _ lo: Double, _ hi: Double) -> Double {
    // JS Number.isFinite: no coercion of strings or booleans.
    guard let value = poseNumber(value) else { return lo }; return clampPose(value, lo, hi)
}
private func jsRound(_ n: Double) -> Double {
    // JS ties toward +infinity, unlike Swift's default ties-away-from-zero.
    // Do not add .5 before floor: a representable value just below .5 may
    // round during that addition. JSON treats either signed zero as zero.
    let lo = floor(n); return n - lo >= 0.5 ? lo + 1 : lo
}

// Primary-car pose validator only. The caller must provide the match mode
// and the previously CONFIRMED primary City receipt from the *same admitted
// seat and current lease*. For a real ordering preflight the companion
// method below supplies its last accepted City sequence. This inspector
// neither mutates that owner nor acknowledges anything to the network.
struct RoomPrimaryPoseValidator {
    let geometry: RidgePoseGeometry

    private func inspectCurrent(_ candidate: RoomMotionCandidate, packet: RoomPacket, mode: RoomMatchMode,
                                lease: RoomLease, lastCitySequence: Int64, priorCity: CityPrimaryEvidence?) throws -> PrimaryPoseEvidence {
        // Re-decode the exact raw candidate with the existing bounded JSON
        // recognizer. Never pair an approved header with another raw payload.
        guard let typed = try? packet.typed(),
              let object = try? JSONSerialization.jsonObject(with: Data(candidate.raw.utf8)),
              let fields = object as? [String: Any] else { throw PrimaryPoseError.malformed }
        switch (candidate.header, typed) {
        case (.road(let h), .roadHeader(let rawHeader)):
            guard h == rawHeader else { throw PrimaryPoseError.malformed }
            guard case .road(_, let arcade) = mode else { throw PrimaryPoseError.wrongMode }
            guard let car = fields["car"] as? [String: Any] else { throw PrimaryPoseError.malformed }
            // done/alive, reported travel/points/value/hits/jumps, recovery,
            // mate and every extra field have no consumer in this port.
            let known: Set<String> = ["type", "id", "time", "warps", "car"]
            return .road(RoadPrimaryEvidence(candidate: candidate, header: h, car: Self.readRoad(car, arcade: arcade),
                deferredFields: fields.keys.filter { !known.contains($0) }.sorted()))
        case (.city(let h), .cityHeader(let rawHeader)):
            guard h == rawHeader else { throw PrimaryPoseError.malformed }
            guard case .city(let version) = mode else { throw PrimaryPoseError.wrongMode }
            guard version == GeneratedRidgeContract.version, h.version == version else { throw PrimaryPoseError.wrongRevision }
            guard h.seq > lastCitySequence, lastCitySequence >= 0 else { throw PrimaryPoseError.staleSequence }
            // No missing-history shortcut past the Cathedral branch gate.
            if lastCitySequence == 0 {
                guard case nil = priorCity else { throw PrimaryPoseError.missingHistory }
            } else {
                guard let prior = priorCity, prior.header.id == h.id, prior.header.version == h.version,
                      prior.header.seq == lastCitySequence, prior.lease == lease else { throw PrimaryPoseError.missingHistory }
            }
            guard let words = fields["car"] as? [Any] else { throw PrimaryPoseError.invalidWords }
            let (car, location) = try readCity(words)
            if let prior = priorCity, prior.header.warp == h.warp, prior.car.ridge == car.ridge,
               let old = prior.location?.corridor, let next = location?.corridor,
               old.splitID >= 0, old.splitID == next.splitID, old.lane != next.lane {
                throw PrimaryPoseError.splitCrossing
            }
            let known: Set<String> = ["type", "id", "version", "seq", "warp", "via", "car"]
            return .city(CityPrimaryEvidence(candidate: candidate, header: h, car: car, location: location,
                deferredFields: fields.keys.filter { !known.contains($0) }.sorted(), lease: lease))
        default: throw PrimaryPoseError.malformed
        }
    }

    // Always use the actual local watermark, bound to the existing owner.
    // Re-preflight the exact candidate against the current seat/lease. This
    // read of a primary header does not advance any order or create effects;
    // equality includes its private lease, so a replay cannot migrate after
    // disconnect even if all visible wire fields are identical.
    fileprivate func inspect(_ candidate: RoomMotionCandidate, mode: RoomMatchMode, inbox: RoomInboundOrder,
                 priorCity: CityPrimaryEvidence?) throws -> PrimaryPoseEvidence {
        guard let lease = inbox.lease else { throw PrimaryPoseError.staleLease }
        guard let packet = try? RoomPacket(candidate.raw), packet.type == "state" || packet.type == "cityPose" else {
            throw PrimaryPoseError.malformed
        }
        switch inbox.read(lease, packet: packet, now: 0) {
        case .needsPoseValidation(let current):
            guard current == candidate else { throw PrimaryPoseError.staleLease }
        case .ignored(.staleSequence): throw PrimaryPoseError.staleSequence
        case .ignored(.staleLease): throw PrimaryPoseError.staleLease
        default: throw PrimaryPoseError.malformed
        }
        return try inspectCurrent(candidate, packet: packet, mode: mode, lease: lease,
            lastCitySequence: inbox.lastCitySequence, priorCity: priorCity)
    }

    // A Road primary pose may be inspected independently. Its reported
    // completion and all other authority remain deferred; no commit method.
    func inspectRoad(_ candidate: RoomMotionCandidate, mode: RoomMatchMode, inbox: RoomInboundOrder) throws -> RoadPrimaryEvidence {
        guard case .road = mode else { throw PrimaryPoseError.wrongMode }
        guard case .road(let evidence) = try inspect(candidate, mode: mode, inbox: inbox, priorCity: nil) else {
            throw PrimaryPoseError.wrongMode
        }
        return evidence
    }

    private static func readRoad(_ p: [String: Any], arcade: Bool) -> PrimaryRoadCar {
        func q(_ field: String, _ lo: Double, _ hi: Double) -> Double {
            jsRound(clampWire(nonNull(p[field]) ?? 0, lo, hi) * 1000) * 0.001
        }
        func tumble(_ field: String) -> Double? {
            guard let n = poseNumber(p[field]), n != 0 else { return nil }
            // Source rounds first and clamps second (including a small
            // nonzero input quantizing to exactly zero as an optional word).
            let rounded = jsRound(n * 1000) * 0.001
            return rounded.isFinite ? clampPose(rounded, -Double.pi, Double.pi) : -Double.pi
        }
        let d = p["dynamics"] as? [String: Any]
        let strut = nonNull(d?["deflection"]).map { clampWire($0, -0.14, 0.09) } ?? q("strut", -0.14, 0.09)
        let airV: Double? = arcade && poseTrue(p["airborne"]) ? poseNumber(p["airV"]).map { clampPose($0, -80, 80) } : nil
        let g = poseNumber(nonNull(d?["flightGravity"]) ?? p["flightGravity"])
        let gravity: Double? = airV != nil && (g ?? 0) > 0 ? g.map { clampPose($0, 9.81, 30) } : nil
        return PrimaryRoadCar(s: clampWire(p["s"], 0, arcade ? 1e12 : 1e8),
            x: arcade ? clampWire(p["x"], -15.1, 15.1) : q("x", -8, 8),
            v: q("v", 0, 140), vx: q("vx", -140, 140), yaw: q("yaw", -Double.pi, Double.pi),
            steer: q("steer", -1, 1), strut: strut, airY: q("airY", 0, 16), airPitch: q("airPitch", -0.65, 0.65),
            pitch: q("pitch", -0.5, 0.5), roll: q("roll", -0.6, 0.6), brake: q("brake", 0, 1), nitro: q("nitro", 0, 1),
            invulnerable: q("invulnerable", 0, 3), lives: q("lives", 0, 3), impact: q("impact", 0, 1),
            slip: q("slip", -Double.pi, Double.pi), tumbleRoll: tumble("tumbleRoll"), tumblePitch: tumble("tumblePitch"),
            airborne: airV != nil ? true : nil, airV: airV, flightGravity: gravity)
    }

    private func readCity(_ words: [Any]) throws -> (PrimaryCityCar, RidgePoseLocation?) {
        let size = 19 // one mask + 18 millimetre/milliradian words
        guard let raw = words.first, let mask = poseInteger(raw), (0...7).contains(mask) else { throw PrimaryPoseError.invalidWords }
        let rolling = mask & 2 != 0, pitching = mask & 4 != 0
        let length = words.count - (rolling ? 1 : 0) - (pitching ? 1 : 0)
        guard length == size || length == size + 2 || length == size + 3 else { throw PrimaryPoseError.invalidWords }
        let testRide = length == size + 3
        guard !(testRide && (rolling || pitching)) else { throw PrimaryPoseError.invalidWords }
        let rollWord: Int64? = rolling ? poseInteger(words[length]) : 0
        let pitchWord: Int64? = pitching ? poseInteger(words[length + (rolling ? 1 : 0)]) : 0
        guard let rw = rollWord, let pw = pitchWord, abs(rw) <= 3142, abs(pw) <= 3142 else { throw PrimaryPoseError.invalidWords }
        var prototype = 0, ridge = 0, climb = 0.0, bank = 0.0, banked: Bool? = nil
        if testRide {
            guard poseInteger(words[size]) == 0, let ride = poseInteger(words[size + 1]), (1...3).contains(ride),
                  let bankWord = poseInteger(words[size + 2]), abs(bankWord) <= 3142 else { throw PrimaryPoseError.invalidWords }
            prototype = Int(ride); bank = Double(bankWord) / 1000
        }
        // Exactly the authored codec bounds; ordinary City (ridge zero) has
        // no floor/collision legality gate in readPose and is not world-authority.
        let ranges: [(Double, Double)] = [(-1080, 1080), (-1080, 1080), (-15, 205), (-3.15, 3.15), (-145, 145), (-145, 145),
            (-3.15, 3.15), (-1, 1), (-0.8, 0.8), testRide ? (-1.06, 1.06) : (-0.8, 0.8), (-1, 1), (0, 140), (-0.14, 0.09),
            (-110, 110), (0, 1), (0, 1), (0, 1), (0, 1)]
        var values: [Double] = []; values.reserveCapacity(size - 1)
        for (i, range) in ranges.enumerated() {
            guard let word = poseInteger(words[i + 1]) else { throw PrimaryPoseError.invalidWords }
            let v = Double(word) / 1000
            guard v >= range.0, v <= range.1 else { throw PrimaryPoseError.invalidWords }
            values.append(v)
        }
        var location: RidgePoseLocation? = nil
        if !testRide && length > size {
            guard let route = poseInteger(words[size]), (1...17).contains(route), let mm = poseInteger(words[size + 1]) else {
                throw PrimaryPoseError.invalidLocation
            }
            ridge = Int(route); climb = Double(mm) / 1000
            guard let located = geometry.validate(pose: ridge, climb: climb, x: values[0], z: values[1], altitude: values[2], azimuth: values[3]) else {
                throw PrimaryPoseError.invalidLocation
            }
            location = located
            if let derived = located.bank { banked = true; bank = derived }
        }
        let car = PrimaryCityCar(adrenaline: mask & 1 != 0, ridge: ridge, climb: climb, prototype: prototype,
            bank: bank, banked: banked, tumbleRoll: clampPose(Double(rw) / 1000, -Double.pi, Double.pi),
            tumblePitch: clampPose(Double(pw) / 1000, -Double.pi, Double.pi),
            x: values[0], z: values[1], altitude: values[2], azimuth: values[3], mx: values[4], mz: values[5],
            slip: values[6], steer: values[7], pitch: values[8], roll: values[9], airPitch: values[10], airY: values[11],
            strut: values[12], airV: values[13], brake: values[14], nitro: values[15], impact: values[16], afterglow: values[17])
        return (car, location)
    }
}

// Optional *offline* primary-only City order owner. Do not retain a guessed
// prior pose from a separate same-sequence validation: only this owner's
// exact successful local ordering receipt supplies the branch history.
// A real client must still validate/defer every ancillary field independently
// and implement the existing contact/race/transport paths. This journal will
// refuse commit whenever such a field is present, even if benign or null.
final class PrimaryCityPoseJournal {
    private let validator: RoomPrimaryPoseValidator
    private let inbox: RoomInboundOrder
    private let lease: RoomLease
    private let mode: RoomMatchMode
    private(set) var prior: CityPrimaryEvidence?

    init(validator: RoomPrimaryPoseValidator, inbox: RoomInboundOrder, lease: RoomLease, mode: RoomMatchMode) throws {
        guard case .city(let version) = mode else { throw PrimaryPoseError.wrongMode }
        guard version == GeneratedRidgeContract.version else { throw PrimaryPoseError.wrongRevision }
        guard inbox.lease == lease else { throw PrimaryPoseError.staleLease }
        guard inbox.lastCitySequence == 0 else { throw PrimaryPoseError.missingHistory }
        self.validator = validator; self.inbox = inbox; self.lease = lease; self.mode = mode
    }
    func inspect(_ candidate: RoomMotionCandidate) throws -> CityPrimaryEvidence {
        guard inbox.lease == lease else { throw PrimaryPoseError.staleLease }
        guard case .city(let evidence) = try validator.inspect(candidate, mode: mode, inbox: inbox, priorCity: prior) else {
            throw PrimaryPoseError.wrongMode
        }
        return evidence
    }
    // Only the local primary-car order marker changes, no game/world state,
    // transport, remote ack, destination, clock or forwarded packet.
    func confirmPrimaryOnly(_ evidence: CityPrimaryEvidence) throws {
        guard evidence.deferredFields.isEmpty else { throw PrimaryPoseError.deferredFields }
        let current = try inspect(evidence.candidate)
        guard current.deferredFields.isEmpty else { throw PrimaryPoseError.deferredFields }
        guard inbox.confirmExternallyValidatedMotion(current.candidate) else { throw PrimaryPoseError.staleLease }
        prior = current
    }
}
