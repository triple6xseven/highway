import Foundation

private enum TestFailure: Error, CustomStringConvertible {
    case check(String)
    var description: String {
        switch self { case .check(let message): return message }
    }
}

@main
struct RelayContractTest {
    private static var checks = 0

    private static func check(_ condition: @autoclosure () throws -> Bool,
                              _ message: String) throws {
        checks += 1
        guard try condition() else { throw TestFailure.check(message) }
    }

    private static func rejects(_ message: String, _ operation: () throws -> Void) throws {
        checks += 1
        do {
            try operation()
        } catch is RelayWireError { return }
        throw TestFailure.check("Expected rejection: " + message)
    }

    static func main() throws {
        let scope = RelayScopeID(String(repeating: "a", count: 32))!
        let room = RelayEndpoint("r0")!, guest = RelayEndpoint("gnative1")!
        let presence = RelayEndpoint("p0123456789abcdef")!, count = RelayEndpoint("u0123456789abcdef")!
        let key = String(repeating: "7", count: 24)

        // Endpoint vocabulary is the existing bridge/worker.js role regex,
        // with a frozen production host and no raw user-controlled URL parts.
        for index in 0...11 { try check(RelayEndpoint("r\(index)")?.role == .room, "room slot") }
        for raw in ["r", "r00", "r01", "r12", "r-1", "g123", "g" + String(repeating: "x", count: 37),
                    "g123A", "g123/", "r0?x", "r0#x", "p123", "p0123456789abcdeg",
                    "u", "u0123456789abcdef0", "p%2F", "g🦊xxx", "r０", "R0"] {
            try check(RelayEndpoint(raw) == nil, "bad endpoint " + raw)
        }
        try check(RelayEndpoint("p")?.role == .presence, "presence scope default")
        try check(RelayEndpoint("g" + String(repeating: "z", count: 36))?.role == .guest, "last guest length")
        for value in ["", String(repeating: "a", count: 31), String(repeating: "a", count: 33),
                      String(repeating: "A", count: 32), String(repeating: "b", count: 31) + "/"] {
            try check(RelayScopeID(value) == nil, "bad scope " + value)
        }
        try check(RelayAddress(scope: scope, endpoint: guest).url?.absoluteString ==
                  "wss://highway-link.triple6xseven.workers.dev/v1/" + scope.rawValue + "/gnative1",
                  "exact unchanged production URI")
        try check(guest.mayExchange(with: room) && room.mayExchange(with: guest), "room pair")
        try check(presence.mayExchange(with: RelayEndpoint("p")!), "presence pair")
        try check(!guest.mayExchange(with: count) && !room.mayExchange(with: room), "forbidden pairs")

        // Literal frames emitted by the original Worker and web Bridge.
        for (text, expected) in [("ready", RelayIncoming.ready), ("taken", .unavailableID),
                                 ("full", .full), ("!", .heartbeat)] {
            try check(try RelayWire.decode(text, local: guest) == expected, "literal " + text)
        }
        try check(try RelayWire.decode(#"["rooms",["r0","r11"]]"#, local: guest) ==
                  .rooms([room, RelayEndpoint("r11")!]), "room directory")
        try check(try RelayWire.decode(#"["rooms",[]]"#, local: guest) == .rooms([]), "empty directory")
        try check(try RelayWire.decode(#"["count",96,1]"#, local: count) ==
                  .count(96, recentSupported: true), "current count")
        try check(try RelayWire.decode(#"["count",0]"#, local: count) ==
                  .count(0, recentSupported: false), "legacy count")
        try check(try RelayWire.decode(#"["left","r0"]"#, local: guest) == .left(room), "left event")
        try check(try RelayWire.decode("[\"missing\",\"r0\",\"\(key)\"]", local: guest) ==
                  .missing(room, key: key), "missing contact")

        // Deterministic opaque blobs, not credentials or real cryptographic
        // results. Match existing JSON.stringify spelling and outer shapes.
        var rawPublicPoint = Data(repeating: 0x11, count: 65)
        rawPublicPoint[0] = 4
        let pub = rawPublicPoint.base64EncodedString()
        let sealed = Data(repeating: 0xff, count: 16).base64EncodedString()
        let hello = RelayEnvelope(peer: room, key: key, opcode: .hello, payload: pub)!
        let ack = RelayEnvelope(peer: guest, key: key, opcode: .acknowledgement, payload: pub)!
        let data = RelayEnvelope(peer: room, key: key, opcode: .data, payload: sealed)!
        let bye = RelayEnvelope(peer: room, key: key, opcode: .goodbye, payload: "")!
        let encodedHello = "[\"r0\",\"\(key)\",\"hi\",\"\(pub)\"]"
        let encodedData = "[\"r0\",\"\(key)\",\"data\",\"\(sealed)\"]"
        try check(try RelayWire.encode([hello], local: guest) == encodedHello, "one envelope")
        try check(try RelayWire.encode([data], local: guest) == encodedData, "canonical slash base64")
        try check(try RelayWire.encode([hello, data, bye], local: guest) ==
                  "[\(encodedHello),\(encodedData),[\"r0\",\"\(key)\",\"bye\",\"\"]]",
                  "one batched write")
        try check(try RelayWire.decode("[\"gnative1\",\"\(key)\",\"hi\",\"\(pub)\"]", local: room) ==
                  .envelope(RelayEnvelope(peer: guest, key: key, opcode: .hello, payload: pub)!),
                  "incoming guest hello")
        try check(try RelayWire.decode("[\"r0\",\"\(key)\",\"ack\",\"\(pub)\"]", local: guest) ==
                  .envelope(RelayEnvelope(peer: room, key: key, opcode: .acknowledgement, payload: pub)!),
                  "incoming room acknowledgement")
        try check(try RelayWire.decode(encodedData, local: guest) == .envelope(data), "opaque incoming ciphertext")
        try rejects("outbound room hello") { _ = try RelayWire.encode(
            [RelayEnvelope(peer: guest, key: key, opcode: .hello, payload: pub)!], local: room) }
        try rejects("wrong peer direction") { _ = try RelayWire.encode([ack], local: count) }

        let visitID = String(repeating: "b", count: 32)
        let visitPayload = Data(repeating: 0x22, count: 29).base64EncodedString()
        let recent = "[\"recent\",[[\"\(visitID)\",\"\(visitPayload)\",12345]]]"
        try check(try RelayWire.decode(recent, local: count) ==
                  .recent([RelayRecentVisit(id: visitID, sealedNickname: visitPayload, epochMilliseconds: 12345)]),
                  "opaque recent nickname")
        try rejects("oversize recent list") { _ = try RelayWire.decode(
            "[\"recent\",[" + Array(repeating: "[\"\(visitID)\",\"\(visitPayload)\",12345]", count: 25).joined(separator: ",") + "]]",
            local: count) }

        for (text, target) in [
            ("garbage", guest), (#"{}"#, guest), (#"[]"#, guest), (#"["rooms",["r12"]]"#, guest),
            (#"["rooms",["r0","r0"]]"#, guest), (#"["rooms",[]]"#, room),
            (#"["count",true,1]"#, count), (#"["count",97,1]"#, count), (#"["count",1.5,1]"#, count),
            (#"["count",1,true]"#, count), (#"["count",1,2]"#, count), (#"["count",1,1]"#, guest),
            (#"["left","gwrong"]"#, guest), ("[\"missing\",\"r0\",\"short\"]", guest),
            (encodedHello, guest), (encodedData, count), ("[" + encodedData + "]", guest),
            (encodedData + "garbage", guest),
            ("[\"r0\",\"\(key)\",\"data\",\"not-base64\"]", guest),
            ("[\"r0\",\"\(key)\",\"bye\",\"oops\"]", guest)
        ] {
            try rejects(text) { _ = try RelayWire.decode(text, local: target) }
        }
        try check(RelayEnvelope(peer: room, key: key, opcode: .hello,
                  payload: Data(repeating: 0, count: 65).base64EncodedString()) == nil, "point format")
        try check(RelayEnvelope(peer: room, key: key, opcode: .data, payload: "AAAA") == nil, "missing GCM tag")
        try rejects("input depth bound") { _ = try RelayWire.decode(
            String(repeating: "[", count: 100) + String(repeating: "]", count: 100), local: guest) }
        try rejects("input length bound") { _ = try RelayWire.decode(
            String(repeating: "a", count: RelayWire.maxFrameBytes + 1), local: guest) }
        try rejects("empty output") { _ = try RelayWire.encode([], local: guest) }
        try rejects("count bound") { _ = try RelayWire.encode(Array(repeating: data, count: 25), local: guest) }
        let maxData = RelayEnvelope(peer: room, key: key, opcode: .data,
                                    payload: Data(repeating: 1, count: 35_250).base64EncodedString())!
        try check((try RelayWire.encode([maxData], local: guest)).utf8.count <= RelayWire.maxFrameBytes, "large single")
        try rejects("combined length bound") { _ = try RelayWire.encode([maxData, maxData], local: guest) }

        // Ready is relay admission, not peer authentication. No user/peer
        // data or sends occur; stale receipts cannot revive a stopped attempt.
        var admission = RelayAdmission(endpoint: guest)
        try check(admission.receive("ready", at: 1) == nil && admission.state == .idle, "not implicitly armed")
        try check(admission.begin(at: 100) && admission.state == .awaitingReady, "explicit attempt")
        try check(!admission.begin(at: 101), "no duplicate attempts")
        try check(admission.receive("ready", at: 8_999) == .ready && admission.state == .relayAdmitted,
                  "receipt before deadline")
        try check(admission.receive(#"["rooms",["r0"]]"#, at: 9_000) == .rooms([room]), "admitted directory")
        admission.cancel()
        try check(admission.receive(encodedData, at: 9_001) == nil && admission.state == .terminated(.cancelled),
                  "late data ignored")
        try check(admission.receive("ready", at: 9_002) == nil && !admission.begin(at: 9_003), "no revival")
        var expired = RelayAdmission(endpoint: room)
        try check(expired.begin(at: 1_000), "arm timeout fixture")
        expired.expire(at: 9_900)
        try check(expired.receive("ready", at: 9_900) == nil && expired.state == .terminated(.timedOut),
                  "deadline wins")
        for (text, reason) in [("taken", RelayAdmission.Termination.unavailableID), ("full", .full)] {
            var denied = RelayAdmission(endpoint: room)
            try check(denied.begin(at: 1), "arm denial")
            try check(denied.receive(text, at: 2) != nil && denied.state == .terminated(reason), "explicit refusal")
            denied.cancel()
            try check(denied.state == .terminated(reason), "terminal reason retained")
        }
        var invalid = RelayAdmission(endpoint: guest)
        try check(invalid.begin(at: 5), "arm malformed")
        try check(invalid.receive(encodedData, at: 6) == nil && invalid.state == .terminated(.protocolError),
                  "frame before slot admission")
        var backwards = RelayAdmission(endpoint: guest)
        try check(backwards.begin(at: 5), "arm backwards time")
        try check(backwards.receive("ready", at: 4) == nil && backwards.state == .terminated(.protocolError),
                  "reject backwards time")
        print("Native relay wire/admission contract: \(checks) assertions passed (offline)")
    }
}
