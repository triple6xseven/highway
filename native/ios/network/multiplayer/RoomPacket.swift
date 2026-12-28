import Foundation
import CoreFoundation

// The transport classification is not a game-message validation. Keep the
// existing raw JSON and classify exactly as party.js/peer.js before delivery.
enum RoomTraffic: String, Codable, Equatable { case motion, control, printSlice = "print" }
enum RoomWireError: Error, Equatable { case malformed, tooLarge, unsupportedType }

private func wireBoolean(_ value: Any?) -> Bool? {
    guard let n = value as? NSNumber, CFGetTypeID(n) == CFBooleanGetTypeID() else { return nil }
    return n.boolValue
}
private func wireNumber(_ value: Any?) -> Double? {
    guard let n = value as? NSNumber, CFGetTypeID(n) != CFBooleanGetTypeID(), n.doubleValue.isFinite else { return nil }
    return n.doubleValue
}
private func wireInteger(_ value: Any?, _ low: Int64 = 0, _ high: Int64 = 9_007_199_254_740_991) -> Int64? {
    guard let n = wireNumber(value), n.rounded(.towardZero) == n, n >= Double(low), n <= Double(high) else { return nil }
    return Int64(n)
}
private func truthy(_ value: Any?) -> Bool {
    guard let value = value, !(value is NSNull) else { return false }
    if let b = wireBoolean(value) { return b }
    if let n = wireNumber(value) { return n != 0 }
    if let s = value as? String { return !s.isEmpty }
    return true // JSON arrays/objects, including empty ones, are truthy in JS.
}

struct RoomPacket {
    static let maxCharacters = 8192 // JS string.length, UTF-16 code units.
    let raw: String
    let type: String
    let traffic: RoomTraffic
    private let fields: [String: Any]

    init(_ raw: String) throws {
        guard raw.utf16.count <= Self.maxCharacters else { throw RoomWireError.tooLarge }
        // This first slice covers the authored room packets, not arbitrary
        // deeply nested JSON or a top-level array. Limit Foundation's work.
        guard Self.shallow(raw), let object = try? JSONSerialization.jsonObject(with: Data(raw.utf8)),
              let fields = object as? [String: Any], let type = fields["type"] as? String,
              !type.isEmpty else { throw RoomWireError.malformed }
        self.raw = raw
        self.fields = fields
        self.type = type
        if type == "print" { traffic = .printSlice }
        else if type == "state" && wireBoolean(fields["done"]) == false ||
                type == "cityPose" && !truthy(fields["street"]) { traffic = .motion }
        else { traffic = .control }
    }

    private static func shallow(_ raw: String) -> Bool {
        var depth = 0, quote = false, escape = false
        for byte in raw.utf8 {
            if quote {
                if escape { escape = false }
                else if byte == 92 { escape = true }
                else if byte == 34 { quote = false }
            } else if byte == 34 { quote = true }
            else if byte == 91 || byte == 123 {
                depth += 1
                if depth > 16 { return false }
            } else if byte == 93 || byte == 125 {
                depth -= 1
                if depth < 0 { return false }
            }
        }
        return depth == 0 && !quote
    }

    private func matchID() throws -> UInt32 {
        // New IDs are exactly the UInt32 from crypto.getRandomValues.
        guard let id = wireInteger(fields["id"], 0, Int64(UInt32.max)) else { throw RoomWireError.malformed }
        return UInt32(id)
    }
    private func revision() throws -> String {
        guard let v = fields["version"] as? String, !v.isEmpty, v.utf8.count <= 256 else { throw RoomWireError.malformed }
        return v
    }

    func typed() throws -> RoomMessage {
        switch type {
        case "ping":
            guard let t = wireNumber(fields["t"]) else { throw RoomWireError.malformed }
            return .ping(t)
        case "pong":
            guard let t = wireNumber(fields["t"]), let clock = wireNumber(fields["clock"]) else { throw RoomWireError.malformed }
            return .pong(t: t, clock: clock)
        case "away":
            guard wireInteger(fields["version"], 1, 1) != nil,
                  let seq = wireInteger(fields["seq"], 1, 100_000_000),
                  let away = wireBoolean(fields["away"]) else { throw RoomWireError.malformed }
            return .away(AwayWord(id: try matchID(), seq: seq, away: away, via: WireSeat(fields["via"])))
        case "tandem":
            guard let from = wireInteger(fields["from"]), let ack = wireInteger(fields["ack"]),
                  let words = fields["inputs"] as? [Any], words.count <= 60 else { throw RoomWireError.malformed }
            let inputs = try words.map { value -> UInt32 in
                guard let bits = wireInteger(value, 0, Int64(UInt32.max)) else { throw RoomWireError.malformed }
                return UInt32(bits)
            }
            return .tandem(TandemWords(id: try matchID(), version: try revision(), from: from, ack: ack,
                inputs: inputs, end: wireBoolean(fields["end"]) == true))
        case "state":
            guard let time = wireNumber(fields["time"]), (fields["car"] as? [String: Any]) != nil else { throw RoomWireError.malformed }
            // Only the header. Duel.pose performs mode-specific clamping;
            // it and nested passenger, recovery/contact/finish data are not ported here.
            let warp = Int64(max(0, min(1e12, wireNumber(fields["warps"]) ?? 0)).rounded(.down))
            return .roadHeader(RoadMotionHeader(id: try matchID(), time: time, warp: warp,
                done: wireBoolean(fields["done"]) == true))
        case "cityPose":
            guard let seq = wireInteger(fields["seq"], 1), let warp = wireInteger(fields["warp"], 0, 100_000_000),
                  (fields["car"] as? [Any]) != nil else { throw RoomWireError.malformed }
            // Do not touch the pose array: readPose, City geometry, passenger,
            // branches, street, halo and tread validators are separate gates.
            return .cityHeader(CityMotionHeader(id: try matchID(), version: try revision(),
                seq: seq, warp: warp, via: WireSeat(fields["via"])))
        default: throw RoomWireError.unsupportedType
        }
    }
}

// Host binds sender from its admitted transport seat, never m.via. Guests
// receive the host's forwarded seat number (null/omitted defaults to zero).
enum WireSeat: Equatable {
    case absent, seat(Int), invalid
    fileprivate init(_ value: Any?) {
        guard let value = value, !(value is NSNull) else { self = .absent; return }
        if let n = wireInteger(value, 0, 3) { self = .seat(Int(n)) }
        else { self = .invalid }
    }
    func matches(host: Bool, transportSeat: Int) -> Bool {
        if host { return (1...3).contains(transportSeat) }
        switch self {
        case .absent: return transportSeat == 0
        case .seat(let value): return transportSeat == value
        case .invalid: return false
        }
    }
}

struct AwayWord: Equatable { let id: UInt32; let seq: Int64; let away: Bool; let via: WireSeat }
struct RoadMotionHeader: Equatable { let id: UInt32; let time: Double; let warp: Int64; let done: Bool }
struct CityMotionHeader: Equatable { let id: UInt32; let version: String; let seq: Int64; let warp: Int64; let via: WireSeat }
struct TandemWords: Equatable {
    let id: UInt32
    let version: String
    let from: Int64
    let ack: Int64
    let inputs: [UInt32]
    let end: Bool

    static let awayBrake: UInt32 = 0x4000007f | (127 << 15)
    static let returnToLane: UInt32 = 0x4000007f
    static let returnToStart: UInt32 = 0x4000017f

    static func valid(_ bits: UInt32, versusPractice: Bool) -> Bool {
        bits == awayBrake || bits < 0x40000000 && (bits & 255) != 255 ||
          versusPractice && (bits == returnToLane || bits == returnToStart)
    }
}

enum RoomMessage: Equatable {
    case ping(Double)
    case pong(t: Double, clock: Double)
    case away(AwayWord)
    case tandem(TandemWords)
    // Explicit header-only variants. Never interpret these as validated car
    // poses or gameplay effects; unported world/pose validators are required.
    case roadHeader(RoadMotionHeader)
    case cityHeader(CityMotionHeader)
}
