import Foundation
import CryptoKit

// These are the existing Bridge channel context fields, not player identity.
// No production socket, permission or game state is owned by this primitive.
struct RelayCryptoContext: Equatable {
    let scopeTag: String
    let channelKey: String
    let local: RelayEndpoint
    let peer: RelayEndpoint

    private static func hex(_ value: String, _ count: Int) -> Bool {
        value.utf8.count == count && value.utf8.allSatisfy {
            (48...57).contains($0) || (97...102).contains($0)
        }
    }

    init?(scopeTag: String, channelKey: String, local: RelayEndpoint, peer: RelayEndpoint) {
        // lanScope/networkKey produce 32 lowercase hex characters; the
        // existing device lab uses device-lab-v1:<32 hex>. Do not normalize
        // these strings, append the scope ID, or substitute user-facing IDs.
        let labPrefix = "device-lab-v1:"
        let tagAllowed = Self.hex(scopeTag, 32) ||
            (scopeTag.utf8.count == labPrefix.utf8.count + 32 && scopeTag.hasPrefix(labPrefix) &&
             Self.hex(String(scopeTag.dropFirst(labPrefix.count)), 32))
        guard tagAllowed, Self.hex(channelKey, 24), local.mayExchange(with: peer) else { return nil }
        self.scopeTag = scopeTag
        self.channelKey = channelKey
        self.local = local
        self.peer = peer
    }

    fileprivate var salt: Data { Data((scopeTag + "|" + channelKey).utf8) }
    fileprivate func info(for endpoint: RelayEndpoint) -> Data {
        Data(("hw1|" + endpoint.rawValue).utf8)
    }
}

enum RelayCryptoError: Error, Equatable {
    case keyAlreadyConsumed
    case invalidPeerKey
    case agreementFailed
    case closed
    case messageTooLong
    case counterExhausted
    case unexpectedEnvelope
    case authenticationFailed
    case invalidUTF8
    case encryptionFailed
}

enum RelayCleartext: Equatable {
    case message(String)
    // JS Channel.accept authenticates and consumes this frame without
    // delivering it; TextDecoder errors, in contrast, close the channel.
    case discardedOversize
}

// Fresh P-256 key agreement per channel, as in Channel.constructor. The
// private key is never exposed or serialized. An agreement attempt consumes
// it even if the peer key is invalid, so a failed lease cannot be reused.
final class RelayEphemeralKey {
    let publicKeyBase64: String
    private var privateKey: P256.KeyAgreement.PrivateKey?
    private let lock = NSLock()

    init() {
        let key = P256.KeyAgreement.PrivateKey(compactRepresentable: false)
        privateKey = key
        publicKeyBase64 = key.publicKey.x963Representation.base64EncodedString()
    }

    #if RELAY_CRYPTO_TESTS
    // Compiled exclusively into the offline fixture runner. No fixed scalar
    // path exists in an ordinary app build.
    init(fixtureScalar: Data) throws {
        let key = try P256.KeyAgreement.PrivateKey(rawRepresentation: fixtureScalar)
        privateKey = key
        publicKeyBase64 = key.publicKey.x963Representation.base64EncodedString()
    }
    #endif

    // Retire an unconsumed key. Once synchronous agree returns, the caller
    // owns the returned channel and must close that channel separately.
    func close() {
        lock.lock()
        privateKey = nil
        lock.unlock()
    }

    func agree(peerPublicKeyBase64: String, context: RelayCryptoContext) throws -> RelayCryptoChannel {
        lock.lock(); defer { lock.unlock() }
        let ownedKey = privateKey
        privateKey = nil
        guard let ownedKey = ownedKey else { throw RelayCryptoError.keyAlreadyConsumed }
        // WebCrypto exports a 65-byte uncompressed SEC1/X9.63 point. CryptoKit
        // verifies that the actual coordinates are a valid P-256 point.
        guard peerPublicKeyBase64.utf8.count == 88,
              let raw = RelayEnvelope.canonicalBase64(peerPublicKeyBase64),
              raw.count == 65, raw.first == 4,
              raw != ownedKey.publicKey.x963Representation
        else { throw RelayCryptoError.invalidPeerKey }

        let remote: P256.KeyAgreement.PublicKey
        do {
            remote = try P256.KeyAgreement.PublicKey(x963Representation: raw)
        } catch { throw RelayCryptoError.invalidPeerKey }

        do {
            let shared = try ownedKey.sharedSecretFromKeyAgreement(with: remote)
            // CryptoKit HKDF consumes the exact ECDH shared secret, including
            // any leading zero in the fixed-width 32-byte P-256 x coordinate.
            // Byte-for-byte parity with Channel.agree: salt=tag|key, info=hw1|wire.
            let transmit = shared.hkdfDerivedSymmetricKey(using: SHA256.self, salt: context.salt,
                sharedInfo: context.info(for: context.local), outputByteCount: 16)
            let receive = shared.hkdfDerivedSymmetricKey(using: SHA256.self, salt: context.salt,
                sharedInfo: context.info(for: context.peer), outputByteCount: 16)
            return RelayCryptoChannel(context: context, transmit: transmit, receive: receive)
        } catch { throw RelayCryptoError.agreementFailed }
    }
}

// One mutable counter owner per agreed channel. Class ownership + the lock
// prevent value-copy/concurrent-call nonce reuse. Nothing here manages socket
// ordering, queues, admission, or authenticated game identity.
final class RelayCryptoChannel {
    let context: RelayCryptoContext
    private var transmit: SymmetricKey?
    private var receive: SymmetricKey?
    private var encrypted: UInt32 = 0
    private var decrypted: UInt32 = 0
    private let lock = NSLock()

    fileprivate init(context: RelayCryptoContext, transmit: SymmetricKey, receive: SymmetricKey) {
        self.context = context
        self.transmit = transmit
        self.receive = receive
    }

    var isClosed: Bool {
        lock.lock(); defer { lock.unlock() }
        return transmit == nil || receive == nil
    }

    private func closeLocked() {
        transmit = nil
        receive = nil
    }

    func close() {
        lock.lock(); defer { lock.unlock() }
        closeLocked()
    }

    private static func nonce(for counter: UInt32) throws -> AES.GCM.Nonce {
        // Channel.seal uses DataView.setUint32(8,n), default big endian,
        // over a zero-filled 12-byte IV. Nonce is NOT part of the wire value.
        let bytes: [UInt8] = [0,0,0,0,0,0,0,0,
            UInt8(truncatingIfNeeded: counter >> 24), UInt8(truncatingIfNeeded: counter >> 16),
            UInt8(truncatingIfNeeded: counter >> 8), UInt8(truncatingIfNeeded: counter)]
        return try AES.GCM.Nonce(data: Data(bytes))
    }

    func seal(_ message: String) throws -> RelayEnvelope {
        lock.lock(); defer { lock.unlock() }
        guard let key = transmit, receive != nil else { throw RelayCryptoError.closed }
        // JS string.length counts UTF-16 code units, not Swift Characters
        // or bytes. Invalid outbound length is rejected before counter use.
        guard message.utf16.count <= 8_192 else { throw RelayCryptoError.messageTooLong }
        guard encrypted < UInt32.max else {
            closeLocked(); throw RelayCryptoError.counterExhausted
        }
        encrypted += 1
        do {
            let box = try AES.GCM.seal(Data(message.utf8), using: key, nonce: Self.nonce(for: encrypted))
            // WebCrypto AES-GCM encrypt returns ciphertext followed by its
            // 16-byte authentication tag, not CryptoKit's nonce+combined.
            var raw = box.ciphertext
            raw.append(box.tag)
            guard let frame = RelayEnvelope(peer: context.peer, key: context.channelKey,
                                           opcode: .data, payload: raw.base64EncodedString())
            else { throw RelayCryptoError.encryptionFailed }
            return frame
        } catch {
            closeLocked()
            throw RelayCryptoError.encryptionFailed
        }
    }

    func open(_ envelope: RelayEnvelope) throws -> RelayCleartext {
        lock.lock(); defer { lock.unlock() }
        guard let key = receive, transmit != nil else { throw RelayCryptoError.closed }
        // Incoming RelayEnvelope.peer is the Worker-asserted sender. This
        // is only contextual association, not additional peer authentication.
        guard envelope.peer == context.peer, envelope.key == context.channelKey,
              envelope.opcode == .data else {
            closeLocked(); throw RelayCryptoError.unexpectedEnvelope
        }
        guard decrypted < UInt32.max else {
            closeLocked(); throw RelayCryptoError.counterExhausted
        }
        // The wire codec bounds canonical base64. Still validate the type
        // boundary and tag size; never attempt an unbounded allocation.
        guard envelope.payload.utf8.count <= 47_000,
              let raw = RelayEnvelope.canonicalBase64(envelope.payload),
              raw.count >= 16 else {
            closeLocked(); throw RelayCryptoError.authenticationFailed
        }
        decrypted += 1
        let clear: Data
        do {
            let box = try AES.GCM.SealedBox(nonce: Self.nonce(for: decrypted),
                ciphertext: raw.dropLast(16), tag: raw.suffix(16))
            clear = try AES.GCM.open(box, using: key)
        } catch {
            closeLocked(); throw RelayCryptoError.authenticationFailed
        }

        // TextDecoder('utf-8', {fatal:true}) removes one initial UTF-8 BOM.
        // Swift's repairing UTF-8 decoder plus exact round-trip validation
        // avoids lossy replacement of illegal sequences with U+FFFD.
        let bytes = clear.starts(with: [0xef,0xbb,0xbf]) ? clear.dropFirst(3) : clear[...]
        let packet = String(decoding: bytes, as: UTF8.self)
        guard packet.utf8.elementsEqual(bytes) else {
            closeLocked(); throw RelayCryptoError.invalidUTF8
        }
        guard packet.utf16.count <= 8_192 else { return .discardedOversize }
        return .message(packet)
    }

    #if RELAY_CRYPTO_TESTS
    // Explicit, fixture-only counter boundary probes. Not compiled into
    // app code, where counters cannot be set, rewound, or restored.
    func setFixtureCounters(sent: UInt32, received: UInt32) {
        lock.lock(); defer { lock.unlock() }
        encrypted = sent
        decrypted = received
    }

    func fixtureCounters() -> (UInt32, UInt32) {
        lock.lock(); defer { lock.unlock() }
        return (encrypted, decrypted)
    }
    #endif
}
