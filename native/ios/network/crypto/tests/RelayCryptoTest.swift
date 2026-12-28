import Foundation
import CryptoKit
import Dispatch

private struct Vectors: Decodable {
    let schema: Int
    let sourceBlob: String
    let cases: [VectorCase]
}
private struct VectorCase: Decodable {
    let scopeTag, channelKey, leftID, rightID, leftScalar, rightScalar, leftPublic, rightPublic: String
    let sharedLeadingZero: Bool
    let leftToRight, rightToLeft: [Packet]
    let finalLeft, finalRight: Packet
    let rawWitnesses: RawWitnesses?
}
private struct Packet: Decodable {
    let message, decoded, ciphertext: String
}
private struct RawWitnesses: Decodable {
    let oversize, afterOversize, invalidUTF8: String
}

private enum FixtureFailure: Error, CustomStringConvertible {
    case check(String)
    var description: String {
        switch self { case .check(let message): return message }
    }
}

@main
struct RelayCryptoTest {
    private static var checks = 0

    private static func check(_ condition: @autoclosure () throws -> Bool,
                              _ message: String) throws {
        checks += 1
        guard try condition() else { throw FixtureFailure.check(message) }
    }

    private static func rejects(_ expected: RelayCryptoError, _ note: String,
                                _ operation: () throws -> Void) throws {
        checks += 1
        do {
            try operation()
        } catch let error as RelayCryptoError {
            guard error == expected else { throw FixtureFailure.check("\(note): expected \(expected), received \(error)") }
            return
        }
        throw FixtureFailure.check("\(note): expected rejection \(expected)")
    }

    private static func bytes(_ hex: String) throws -> Data {
        let values = Array(hex.utf8)
        guard values.count % 2 == 0 else { throw FixtureFailure.check("odd hex fixture") }
        var result = Data()
        for i in stride(from: 0, to: values.count, by: 2) {
            func nibble(_ value: UInt8) -> UInt8? {
                if (48...57).contains(value) { return value - 48 }
                if (97...102).contains(value) { return value - 87 }
                return nil
            }
            guard let high = nibble(values[i]), let low = nibble(values[i+1]) else {
                throw FixtureFailure.check("bad hex fixture")
            }
            result.append((high << 4) | low)
        }
        return result
    }

    private static func context(_ vector: VectorCase, left: Bool, tag: String? = nil,
                                channel: String? = nil, peer: RelayEndpoint? = nil) -> RelayCryptoContext {
        RelayCryptoContext(scopeTag: tag ?? vector.scopeTag, channelKey: channel ?? vector.channelKey,
            local: RelayEndpoint(left ? vector.leftID : vector.rightID)!,
            peer: peer ?? RelayEndpoint(left ? vector.rightID : vector.leftID)!)!
    }

    // Only the fixture runner can construct deterministic key pairs.
    private static func key(_ vector: VectorCase, left: Bool) throws -> RelayEphemeralKey {
        try RelayEphemeralKey(fixtureScalar: bytes(left ? vector.leftScalar : vector.rightScalar))
    }

    private static func channel(_ vector: VectorCase, left: Bool,
                                tag: String? = nil, channelKey: String? = nil,
                                peer: RelayEndpoint? = nil, publicKey: String? = nil) throws -> RelayCryptoChannel {
        let owner = try key(vector, left: left)
        let expected = left ? vector.leftPublic : vector.rightPublic
        try check(owner.publicKeyBase64 == expected, "uncompressed public point equals WebCrypto export")
        return try owner.agree(peerPublicKeyBase64: publicKey ?? (left ? vector.rightPublic : vector.leftPublic),
                               context: context(vector, left: left, tag: tag, channel: channelKey, peer: peer))
    }

    private static func incoming(_ text: String, _ receiver: RelayCryptoChannel,
                                 peer: RelayEndpoint? = nil, key: String? = nil) -> RelayEnvelope {
        // Worker changes outbound destination into incoming source; all
        // ciphertext/tag bytes and the channel key remain unchanged.
        RelayEnvelope(peer: peer ?? receiver.context.peer, key: key ?? receiver.context.channelKey,
                      opcode: .data, payload: text)!
    }

    private static func compare(_ actual: RelayCleartext, _ expected: String, _ note: String) throws {
        // Compare UTF-8 bytes, not Swift's canonical Unicode string equality.
        guard case .message(let value) = actual else { throw FixtureFailure.check(note + ": expected message") }
        try check(value.utf8.elementsEqual(expected.utf8), note)
    }

    private static func interchange(_ vector: VectorCase) throws {
        let a = try channel(vector, left: true), b = try channel(vector, left: false)
        for i in vector.leftToRight.indices {
            let fromLeft = vector.leftToRight[i], fromRight = vector.rightToLeft[i]
            let aWire = try a.seal(fromLeft.message)
            try check(aWire.peer == b.context.local && aWire.key == vector.channelKey &&
                      aWire.opcode == .data, "left route context")
            try check(aWire.payload == fromLeft.ciphertext, "left packet \(i+1) exact JS ciphertext")
            try compare(try b.open(incoming(fromLeft.ciphertext,b)),fromLeft.decoded,"read exact JS left packet")
            let bWire = try b.seal(fromRight.message)
            try check(bWire.peer == a.context.local && bWire.key == vector.channelKey &&
                      bWire.opcode == .data, "right route context")
            try check(bWire.payload == fromRight.ciphertext, "right packet \(i+1) exact JS ciphertext")
            try compare(try a.open(incoming(fromRight.ciphertext,a)),fromRight.decoded,"read exact JS right packet")
        }
        try check(!a.isClosed && !b.isClosed, "both directions remain open")
        try check(a.fixtureCounters().0 == UInt32(vector.leftToRight.count) &&
                  a.fixtureCounters().1 == UInt32(vector.rightToLeft.count), "independent monotonically increasing counters")
        // The last permitted UInt32 value is inclusive, not a wraparound.
        a.setFixtureCounters(sent: UInt32.max-1, received: UInt32.max-1)
        b.setFixtureCounters(sent: UInt32.max-1, received: UInt32.max-1)
        let lastA = try a.seal(vector.finalLeft.message), lastB = try b.seal(vector.finalRight.message)
        try check(lastA.payload == vector.finalLeft.ciphertext && lastB.payload == vector.finalRight.ciphertext,
                  "ffffffff counter exact in both directions")
        try compare(try b.open(incoming(lastA.payload,b)),vector.finalLeft.decoded,"read final left nonce")
        try compare(try a.open(incoming(lastB.payload,a)),vector.finalRight.decoded,"read final right nonce")
        try rejects(.counterExhausted,"must not encrypt with wrapped counter") { _ = try a.seal("overflow") }
        try check(a.isClosed, "overflow closes transmitter")
        try rejects(.counterExhausted,"must not decrypt with wrapped counter") { _ = try b.open(incoming(lastA.payload,b)) }
        try check(b.isClosed, "overflow closes receiver")
        try rejects(.closed,"closed channel cannot encrypt") { _ = try a.seal("after close") }
        try rejects(.closed,"closed channel cannot decrypt") { _ = try b.open(incoming(lastA.payload,b)) }
    }

    private static func failures(_ vector: VectorCase) throws {
        let first = vector.leftToRight[0], second = vector.leftToRight[1]
        let reference = try channel(vector,left:false)

        // Authentication failure is terminal: no plaintext and no retry on
        // the next nonce after a malformed, tampered or reordered frame.
        var modified=Data(base64Encoded:first.ciphertext)!
        modified[0] ^= 1
        try rejects(.authenticationFailed,"tampered ciphertext") {
            _ = try reference.open(incoming(modified.base64EncodedString(),reference))
        }
        try check(reference.isClosed, "tamper closes channel")
        try rejects(.closed,"must not retry valid frame after tamper") { _ = try reference.open(incoming(first.ciphertext,reference)) }

        let tagTamper=try channel(vector,left:false)
        var changedTag=Data(base64Encoded:first.ciphertext)!
        changedTag[changedTag.count-1] ^= 0x80
        try rejects(.authenticationFailed,"tampered tag") {
            _ = try tagTamper.open(incoming(changedTag.base64EncodedString(),tagTamper))
        }
        try check(tagTamper.isClosed,"tag failure closes channel")

        let replay=try channel(vector,left:false)
        try compare(try replay.open(incoming(first.ciphertext,replay)),first.decoded,"first receive")
        try rejects(.authenticationFailed,"replayed exact ciphertext") { _ = try replay.open(incoming(first.ciphertext,replay)) }
        try check(replay.isClosed,"replay closes channel")
        let order=try channel(vector,left:false)
        try rejects(.authenticationFailed,"out-of-order nonce") { _ = try order.open(incoming(second.ciphertext,order)) }
        try check(order.isClosed,"out-of-order closes channel")

        let wrongTag=try channel(vector,left:false,tag:String(repeating:"c",count:32))
        try rejects(.authenticationFailed,"scope tag is part of HKDF salt") { _ = try wrongTag.open(incoming(first.ciphertext,wrongTag)) }
        let wrongKey=try channel(vector,left:false,channelKey:String(repeating:"5",count:24))
        try rejects(.authenticationFailed,"channel key is part of HKDF salt even with a matching altered header") {
            _ = try wrongKey.open(incoming(first.ciphertext,wrongKey))
        }
        let wrongPeer=try channel(vector,left:false,peer:RelayEndpoint("gother9"))
        try rejects(.authenticationFailed,"wire endpoint is part of directional HKDF info") {
            _ = try wrongPeer.open(incoming(first.ciphertext,wrongPeer))
        }
        var distinctScalar=Data(repeating:0,count:32);distinctScalar[31]=4
        let wrongPointOwner=try RelayEphemeralKey(fixtureScalar:distinctScalar)
        let wrongPoint=try channel(vector,left:false,publicKey:wrongPointOwner.publicKeyBase64)
        try rejects(.authenticationFailed,"different public point derives different key") {
            _ = try wrongPoint.open(incoming(first.ciphertext,wrongPoint))
        }
        wrongPointOwner.close()
        try check(wrongTag.isClosed&&wrongKey.isClosed&&wrongPeer.isClosed&&wrongPoint.isClosed,"all context failures terminal")

        let forged=try channel(vector,left:false)
        try rejects(.unexpectedEnvelope,"wrong sender header not admitted") {
            _ = try forged.open(incoming(first.ciphertext,forged,peer:RelayEndpoint("gother9")))
        }
        let forgedKey=try channel(vector,left:false)
        try rejects(.unexpectedEnvelope,"wrong channel header not admitted") {
            _ = try forgedKey.open(incoming(first.ciphertext,forgedKey,key:String(repeating:"5",count:24)))
        }
        try check(forged.isClosed&&forgedKey.isClosed,"incorrect envelope association terminal")

        let keyOwner=try key(vector,left:true)
        var invalidPoint=Data(repeating:0,count:65);invalidPoint[0]=4
        try rejects(.invalidPeerKey,"off-curve point") {
            _ = try keyOwner.agree(peerPublicKeyBase64:invalidPoint.base64EncodedString(),context:context(vector,left:true))
        }
        try rejects(.keyAlreadyConsumed,"do not reuse key after failed agreement") {
            _ = try keyOwner.agree(peerPublicKeyBase64:vector.rightPublic,context:context(vector,left:true))
        }
        let reflected=try key(vector,left:true)
        try rejects(.invalidPeerKey,"reflected own public key") {
            _ = try reflected.agree(peerPublicKeyBase64:reflected.publicKeyBase64,context:context(vector,left:true))
        }
        let reusable=try key(vector,left:true)
        let agreement=try reusable.agree(peerPublicKeyBase64:vector.rightPublic,context:context(vector,left:true))
        try rejects(.keyAlreadyConsumed,"no fresh channel with the same ephemeral key") {
            _ = try reusable.agree(peerPublicKeyBase64:vector.rightPublic,context:context(vector,left:true))
        }
        agreement.close()
        try rejects(.closed,"explicit close") { _ = try agreement.seal("closed") }
        let cancelled=try key(vector,left:true)
        cancelled.close()
        try rejects(.keyAlreadyConsumed,"cancelled ephemeral owner cannot agree") {
            _ = try cancelled.agree(peerPublicKeyBase64:vector.rightPublic,context:context(vector,left:true))
        }

        // JS counts UTF-16 code units: 4097 emoji >8192, 4096 fits.
        let oversend=try channel(vector,left:true)
        try rejects(.messageTooLong,"UTF-16 send bound") { _ = try oversend.seal(String(repeating:"🚗",count:4097)) }
        try check(!oversend.isClosed&&oversend.fixtureCounters().0==0,"oversize outgoing input consumes no nonce")
        try check((try oversend.seal(first.message)).payload==first.ciphertext,"first nonce unchanged after rejected input")
        let boundaryA=try channel(vector,left:true),boundaryB=try channel(vector,left:false)
        let edge=String(repeating:"🚗",count:4096)
        let wire=try boundaryA.seal(edge)
        try compare(try boundaryB.open(incoming(wire.payload,boundaryB)),edge,"UTF-16 boundary round trip")
        let dense=String(repeating:"ࠀ",count:8192)
        let denseWire=try boundaryA.seal(dense)
        try compare(try boundaryB.open(incoming(denseWire.payload,boundaryB)),dense,"three-byte UTF-8 boundary")
        if let raw=vector.rawWitnesses {
            let receiver=try channel(vector,left:false)
            try check(try receiver.open(incoming(raw.oversize,receiver)) == .discardedOversize,
                      "authenticated oversized plaintext discarded as in JS")
            try check(!receiver.isClosed&&receiver.fixtureCounters().1==1,"discard consumes authenticated nonce")
            try compare(try receiver.open(incoming(raw.afterOversize,receiver)),"next authenticated frame",
                        "after valid oversized discard")
            let badUTF8=try channel(vector,left:false)
            try rejects(.invalidUTF8,"fatal UTF8, not lossy replacement") { _ = try badUTF8.open(incoming(raw.invalidUTF8,badUTF8)) }
            try check(badUTF8.isClosed,"invalid UTF8 terminal")
        }
    }

    private static func concurrentCounters(_ vector: VectorCase) throws {
        let c=try channel(vector,left:true)
        let resultLock=NSLock()
        var payloads=[String](),errors=[String]()
        // Even a mistaken concurrent caller cannot produce two AES-GCM
        // boxes using one directional nonce. This is not a socket send-order
        // test (ordered delivery still belongs to the transport).
        DispatchQueue.concurrentPerform(iterations:32) { _ in
            do {
                let payload=try c.seal("same plaintext").payload
                resultLock.lock();payloads.append(payload);resultLock.unlock()
            } catch {
                resultLock.lock();errors.append(String(describing:error));resultLock.unlock()
            }
        }
        try check(errors.isEmpty&&payloads.count==32&&Set(payloads).count==32,"32 unique concurrent ciphertexts")
        try check(c.fixtureCounters().0==32&&c.fixtureCounters().1==0,"serialized transmit counter only")
        c.close()
    }

    static func main() throws {
        guard CommandLine.arguments.count == 2 else { throw FixtureFailure.check("Pass Vectors.json") }
        let vectors = try JSONDecoder().decode(Vectors.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
        try check(vectors.schema==1&&vectors.cases.count==2,"two pinned fixture contexts")
        try check(vectors.sourceBlob.count==40&&vectors.cases[0].sharedLeadingZero,"source provenance and leading-zero shared ECDH witness")
        for vector in vectors.cases {
            try interchange(vector)
            try failures(vector)
            try concurrentCounters(vector)
        }
        print("Native CryptoKit relay parity: \(checks) assertions passed (offline)")
    }
}
