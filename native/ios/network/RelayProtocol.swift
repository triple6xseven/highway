import Foundation
import CoreFoundation

// Offline wire-codec boundary. This does not open sockets, create keys,
// transmit records or grant gameplay authority. JS Bridge/Worker remain canonical.
private func asciiLowerHex(_ byte: UInt8) -> Bool {
    (48...57).contains(byte) || (97...102).contains(byte)
}
private func asciiLowerAlnum(_ byte: UInt8) -> Bool {
    (48...57).contains(byte) || (97...122).contains(byte)
}
private func exactHex(_ value: String, length: Int) -> Bool {
    value.utf8.count == length && value.utf8.allSatisfy(asciiLowerHex)
}

struct RelayScopeID: Equatable {
    let rawValue: String
    init?(_ value: String) {
        guard exactHex(value, length: 32) else { return nil }
        rawValue = value
    }
}

struct RelayEndpoint: Equatable, Hashable {
    enum Role: Hashable { case room, guest, presence, count }

    let rawValue: String
    let role: Role

    init?(_ value: String) {
        guard value.utf8.count <= 37, let prefix = value.utf8.first else { return nil }
        let suffix = value.dropFirst()
        switch prefix {
        case 114: // r0 through r11, no zero padding
            guard let slot = Int(suffix), (0...11).contains(slot),
                  String(slot) == suffix else { return nil }
            role = .room
        case 103: // g + 4...36 lowercase ASCII alphanumerics
            guard (4...36).contains(suffix.utf8.count),
                  suffix.utf8.allSatisfy(asciiLowerAlnum) else { return nil }
            role = .guest
        case 112: // p, or p + 16 lowercase hex
            guard suffix.isEmpty || exactHex(String(suffix), length: 16) else { return nil }
            role = .presence
        case 117: // u + 16 lowercase hex
            guard exactHex(String(suffix), length: 16) else { return nil }
            role = .count
        default:
            return nil
        }
        rawValue = value
    }

    // Same role-pair topology as bridge/worker.js. No connection rights are
    // inferred from a valid endpoint string: the relay still owns contacts.
    func mayExchange(with other: RelayEndpoint) -> Bool {
        guard self != other else { return false }
        switch (role, other.role) {
        case (.room, .guest), (.guest, .room), (.presence, .presence): return true
        default: return false
        }
    }
}

struct RelayAddress: Equatable {
    let scope: RelayScopeID
    let endpoint: RelayEndpoint

    // Only the existing HTTPS-upgraded Worker route. Components are already
    // strict ASCII; no arbitrary host, path, query, credentials or origin.
    var url: URL? {
        var components = URLComponents()
        components.scheme = "wss"
        components.host = "highway-link.triple6xseven.workers.dev"
        components.path = "/v1/\(scope.rawValue)/\(endpoint.rawValue)"
        return components.url
    }
}

enum RelayOpcode: String {
    case hello = "hi"
    case acknowledgement = "ack"
    case data
    case goodbye = "bye"
}

struct RelayEnvelope: Equatable {
    // Sender for incoming frames, destination for outgoing frames.
    let peer: RelayEndpoint
    let key: String
    let opcode: RelayOpcode
    let payload: String

    init?(peer: RelayEndpoint, key: String, opcode: RelayOpcode, payload: String) {
        guard exactHex(key, length: 24) else { return nil }
        switch opcode {
        case .hello, .acknowledgement:
            // Canonical uncompressed P-256 public-key bytes. The curve point
            // itself must later be verified by the cryptography implementation.
            guard payload.utf8.count == 88, let keyBytes = Self.canonicalBase64(payload),
                  keyBytes.count == 65, keyBytes.first == 4 else { return nil }
        case .data:
            // JS Channel.accept limits ciphertext text to 47000. A GCM
            // authentication tag occupies 16 bytes even for empty plaintext.
            guard (24...47_000).contains(payload.utf8.count),
                  let sealed = Self.canonicalBase64(payload), sealed.count >= 16 else { return nil }
        case .goodbye:
            guard payload.isEmpty else { return nil }
        }
        self.peer = peer
        self.key = key
        self.opcode = opcode
        self.payload = payload
    }

    static func canonicalBase64(_ raw: String) -> Data? {
        guard let data = Data(base64Encoded: raw), data.base64EncodedString() == raw else { return nil }
        return data
    }

    fileprivate var fields: [String] {
        [peer.rawValue, key, opcode.rawValue, payload]
    }
}

struct RelayRecentVisit: Equatable {
    let id: String
    let sealedNickname: String
    let epochMilliseconds: Int64
}

enum RelayIncoming: Equatable {
    case ready, unavailableID, full, heartbeat
    case rooms([RelayEndpoint])
    case count(Int, recentSupported: Bool)
    case recent([RelayRecentVisit])
    case left(RelayEndpoint)
    case missing(RelayEndpoint, key: String)
    case envelope(RelayEnvelope)
}

enum RelayWireError: Error, Equatable {
    case frameTooLarge, malformed, incompatibleRole, invalidEnvelope, tooManyEnvelopes
}

enum RelayWire {
    static let maxFrameBytes = 49_152
    static let maxBatchEnvelopes = 24
    static let readyTimeoutMilliseconds: UInt64 = 8_900

    // Number.isInteger semantics, excluding JSON booleans. Bounds are small
    // or within the JS exact-integer timestamp range.
    private static func integer(_ value: Any, minimum: Int64, maximum: Int64) -> Int64? {
        guard let number = value as? NSNumber,
              CFGetTypeID(number) != CFBooleanGetTypeID() else { return nil }
        let n = number.doubleValue
        guard n.isFinite, n.rounded(.towardZero) == n,
              n >= Double(minimum), n <= Double(maximum) else { return nil }
        return Int64(n)
    }

    private static func peer(_ value: Any, local: RelayEndpoint) throws -> RelayEndpoint {
        guard let raw = value as? String, let other = RelayEndpoint(raw) else { throw RelayWireError.malformed }
        guard local.mayExchange(with: other) else { throw RelayWireError.incompatibleRole }
        return other
    }

    private static func list(_ value: Any, maximum: Int) throws -> [Any] {
        guard let elements = value as? [Any], elements.count <= maximum else { throw RelayWireError.malformed }
        return elements
    }

    // All supported frames have at most three nested arrays (recent list
    // and row). Bound the input before handing it to Foundation; strings
    // and escapes can contain bracket characters without adding nesting.
    private static func shallowJSON(_ text: String) -> Bool {
        var depth = 0, quoted = false, escaped = false
        for byte in text.utf8 {
            if quoted {
                if escaped { escaped = false }
                else if byte == 92 { escaped = true }
                else if byte == 34 { quoted = false }
            } else {
                if byte == 34 { quoted = true }
                else if byte == 91 || byte == 123 {
                    depth += 1
                    if depth > 3 { return false }
                } else if byte == 93 || byte == 125 {
                    depth -= 1
                    if depth < 0 { return false }
                }
            }
        }
        return depth == 0 && !quoted
    }

    // Worker -> client frames are one event, never an outbound batch.
    // Unknown/noncanonical inputs fail closed rather than becoming actions.
    // Parsed envelopes are still UNAUTHENTICATED until future key agreement.
    static func decode(_ text: String, local: RelayEndpoint) throws -> RelayIncoming {
        guard text.utf8.count <= maxFrameBytes else { throw RelayWireError.frameTooLarge }
        switch text {
        case "ready": return .ready
        case "taken": return .unavailableID
        case "full": return .full
        case "!": return .heartbeat
        default: break
        }
        guard shallowJSON(text),
              let object = try? JSONSerialization.jsonObject(with: Data(text.utf8)),
              let frame = object as? [Any], let name = frame.first as? String else {
            throw RelayWireError.malformed
        }
        switch name {
        case "rooms":
            guard local.role == .guest else { throw RelayWireError.incompatibleRole }
            guard frame.count == 2 else { throw RelayWireError.malformed }
            let values = try list(frame[1], maximum: 12)
            var found = Set<RelayEndpoint>()
            let rooms = try values.map { entry -> RelayEndpoint in
                guard let text = entry as? String, let room = RelayEndpoint(text), room.role == .room,
                      found.insert(room).inserted else { throw RelayWireError.malformed }
                return room
            }
            return .rooms(rooms)
        case "count":
            guard local.role == .count else { throw RelayWireError.incompatibleRole }
            // Current Worker emits the third capability bit; legacy count
            // frames lacking it leave recent-visit support disabled.
            guard (2...3).contains(frame.count),
                  let count = integer(frame[1], minimum: 0, maximum: 96) else { throw RelayWireError.malformed }
            var supported = false
            if frame.count == 3 {
                guard let flag = integer(frame[2], minimum: 0, maximum: 1) else { throw RelayWireError.malformed }
                supported = flag == 1
            }
            return .count(Int(count), recentSupported: supported)
        case "recent":
            guard local.role == .count else { throw RelayWireError.incompatibleRole }
            guard frame.count == 2 else { throw RelayWireError.malformed }
            let rows = try list(frame[1], maximum: 24)
            let visits = try rows.map { value -> RelayRecentVisit in
                let row = try list(value, maximum: 3)
                guard row.count == 3, let id = row[0] as? String,
                      exactHex(id, length: 32), let sealed = row[1] as? String,
                      sealed.utf8.count <= 116,
                      let blob = RelayEnvelope.canonicalBase64(sealed), blob.count >= 28,
                      let time = integer(row[2], minimum: 1, maximum: 8_640_000_000_000_000)
                else { throw RelayWireError.malformed }
                return RelayRecentVisit(id: id, sealedNickname: sealed, epochMilliseconds: time)
            }
            return .recent(visits)
        case "left":
            guard frame.count == 2 else { throw RelayWireError.malformed }
            return .left(try peer(frame[1], local: local))
        case "missing":
            guard frame.count == 3, let key = frame[2] as? String, exactHex(key, length: 24)
            else { throw RelayWireError.malformed }
            return .missing(try peer(frame[1], local: local), key: key)
        default:
            guard frame.count == 4, let key = frame[1] as? String,
                  let op = frame[2] as? String, let opcode = RelayOpcode(rawValue: op),
                  let payload = frame[3] as? String else { throw RelayWireError.malformed }
            let sender = try peer(frame[0], local: local)
            // Rooms cannot initiate a contact under the existing Worker rule.
            guard !(sender.role == .room && opcode == .hello) else { throw RelayWireError.incompatibleRole }
            guard let envelope = RelayEnvelope(peer: sender, key: key, opcode: opcode, payload: payload)
            else { throw RelayWireError.invalidEnvelope }
            return .envelope(envelope)
        }
    }

    // Serialization only, not a way to send or invent ciphertext. Keep the
    // one-envelope flat shape and multi-envelope array used by Bridge.flush.
    static func encode(_ batch: [RelayEnvelope], local: RelayEndpoint) throws -> String {
        guard (1...maxBatchEnvelopes).contains(batch.count) else { throw RelayWireError.tooManyEnvelopes }
        for frame in batch {
            guard local.mayExchange(with: frame.peer), !(local.role == .room && frame.opcode == .hello)
            else { throw RelayWireError.incompatibleRole }
        }
        // Every validated field is ASCII without JSON escapes (slashes
        // are not escaped). Reject an oversized batch before serializing it.
        var bytes = batch.count > 1 ? batch.count + 1 : 0
        for frame in batch {
            bytes += 13 + frame.peer.rawValue.utf8.count + frame.key.utf8.count +
                frame.opcode.rawValue.utf8.count + frame.payload.utf8.count
            guard bytes <= maxFrameBytes else { throw RelayWireError.frameTooLarge }
        }
        let value: Any
        if batch.count == 1 { value = batch[0].fields }
        else { value = batch.map { $0.fields } }
        // JSON.stringify does not slash-escape canonical base64.
        let data = try JSONSerialization.data(withJSONObject: value, options: [.withoutEscapingSlashes])
        guard data.count <= maxFrameBytes else { throw RelayWireError.frameTooLarge }
        return String(decoding: data, as: UTF8.self)
    }
}

// One explicit, one-shot relay admission. A ready receipt means only that
// the socket obtained a relay slot; it does not prove a peer, encryption,
// game connection or application permission. This object never starts I/O.
struct RelayAdmission {
    enum Termination: Equatable { case cancelled, unavailableID, full, timedOut, protocolError }
    enum State: Equatable { case idle, awaitingReady, relayAdmitted, terminated(Termination) }

    let endpoint: RelayEndpoint
    private(set) var state: State = .idle
    private var deadline: UInt64 = 0
    private var observedTime: UInt64 = 0

    init(endpoint: RelayEndpoint) { self.endpoint = endpoint }

    mutating func begin(at milliseconds: UInt64) -> Bool {
        guard state == .idle else { return false }
        let (expires, overflow) = milliseconds.addingReportingOverflow(RelayWire.readyTimeoutMilliseconds)
        guard !overflow else { state = .terminated(.timedOut); return false }
        deadline = expires
        observedTime = milliseconds
        state = .awaitingReady
        return true
    }

    mutating func expire(at milliseconds: UInt64) {
        guard state == .awaitingReady || state == .relayAdmitted else { return }
        guard milliseconds >= observedTime else { state = .terminated(.protocolError); return }
        observedTime = milliseconds
        if state == .awaitingReady && milliseconds >= deadline { state = .terminated(.timedOut) }
    }

    mutating func cancel() {
        if case .terminated = state { return }
        state = .terminated(.cancelled)
    }

    // No stale callback after cancellation or timeout can authorize a slot.
    // A caller must explicitly create a new admission for a future attempt.
    mutating func receive(_ text: String, at milliseconds: UInt64) -> RelayIncoming? {
        expire(at: milliseconds)
        guard state == .awaitingReady || state == .relayAdmitted else { return nil }
        guard let frame = try? RelayWire.decode(text, local: endpoint) else {
            state = .terminated(.protocolError)
            return nil
        }
        switch (state, frame) {
        case (.awaitingReady, .ready): state = .relayAdmitted
        case (.awaitingReady, .unavailableID): state = .terminated(.unavailableID)
        case (.awaitingReady, .full): state = .terminated(.full)
        case (.relayAdmitted, .ready), (.relayAdmitted, .unavailableID), (.relayAdmitted, .full):
            state = .terminated(.protocolError); return nil
        case (.relayAdmitted, _): break
        default:
            state = .terminated(.protocolError); return nil
        }
        return frame
    }
}
