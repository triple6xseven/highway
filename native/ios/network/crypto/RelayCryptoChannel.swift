#if canImport(CryptoKit) || (HIGHWAY_RELAY_CRYPTO_TEST && canImport(Crypto))
import Foundation
#if canImport(CryptoKit)
import CryptoKit
#else
import Crypto
#endif

struct NativeRelayScope:Equatable {
    let id:RelayScopeID
    let tag:RelayScopeTag
    let world:Bool
    // Exactly the original explicit world/home derivation. Nearby via
    // public-network hints is not emulated, nor is an invalid home name
    // silently redirected into a public world.
    static func explicit(group:String?,world:Bool)throws->Self {
        let input=(group ?? "").trimmingCharacters(in:.whitespacesAndNewlines).uppercased()
        let valid=(3...16).contains(input.utf8.count) && input.utf8.allSatisfy{(65...90).contains($0)||(48...57).contains($0)}
        guard valid || (world && input.isEmpty) else{throw RelayCryptoFailure.incompatible}
        let domain=world ? "highway:world:v1|":"highway:home:v1|"
        let bytes=SHA256.hash(data:Data((domain+input).utf8))
        let hex=bytes.map{String(format:"%02x",$0)}.joined()
        return .init(id:RelayScopeID(String(hex.prefix(32)))!,tag:RelayScopeTag(String(hex.suffix(32)))!,world:world)
    }
}

/// One fresh CryptoKit P-256 private key per ephemeral channel. AES-128-GCM
/// wire bytes are ciphertext||tag (no nonce prefix), separate directional
/// keys HKDF-SHA256, big-endian message counter. A bad tag, skipped counter,
/// malformed value, expiry or denial terminates. No persistent key or fallback.
/// Encryption alone is not friendship/identity, room rules, or gameplay.
@MainActor final class RelayCryptoChannel {
    struct AckOffer:Equatable {let envelope:RelayEnvelope;fileprivate let token:UUID}
    enum Reception {case ignored,acknowledgement(AckOffer),encrypted,packet(String),closed}
    private var state:RelayCryptoAdmission
    private let scope:RelayScopeTag
    private var privateKey:P256.KeyAgreement.PrivateKey?
    private var tx:SymmetricKey?,rx:SymmetricKey?
    private var pendingAck:AckOffer?
    var handshakeDeadline:UInt64? {state.handshakeDeadline}
    var phase:RelayCryptoAdmission.Phase {state.phase}
    var peer:RelayEndpoint {state.remote}
    var key:String {state.key}
    init(local:RelayEndpoint,remote:RelayEndpoint,key:String,scope:RelayScopeTag,caller:Bool,now:UInt64)throws {
        state=try RelayCryptoAdmission(local:local,remote:remote,key:key,caller:caller,now:now)
        self.scope=scope;privateKey=P256.KeyAgreement.PrivateKey()
    }
    #if HIGHWAY_RELAY_CRYPTO_TEST
    /// Deterministic independent WebCrypto interoperability fixture only.
    convenience init(local:RelayEndpoint,remote:RelayEndpoint,key:String,scope:RelayScopeTag,caller:Bool,now:UInt64,testPrivate:Data)throws {
        try self.init(local:local,remote:remote,key:key,scope:scope,caller:caller,now:now)
        privateKey=try P256.KeyAgreement.PrivateKey(rawRepresentation:testPrivate)
    }
    #endif
    private func handshake(_ op:RelayOpcode)throws->RelayEnvelope {
        guard let privateKey,let envelope=RelayEnvelope(peer:state.remote,key:state.key,opcode:op,payload:privateKey.publicKey.x963Representation.base64EncodedString())else{throw RelayCryptoFailure.invalidKey}
        return envelope
    }
    func offer(now:UInt64)throws->RelayEnvelope {
        do{try state.offer(now:now);return try handshake(.hello)}catch{close();throw error}
    }
    private func derive(_ text:String)throws {
        guard let privateKey,let raw=RelayEnvelope.canonicalBase64(text)else{throw RelayCryptoFailure.invalidKey}
        let remote=try P256.KeyAgreement.PublicKey(x963Representation:raw)
        // Reject accidental self exchange and malformed/non-curve points.
        guard remote.x963Representation != privateKey.publicKey.x963Representation else{throw RelayCryptoFailure.invalidKey}
        let secret=try privateKey.sharedSecretFromKeyAgreement(with:remote)
        let salt=Data((scope.value+"|"+state.key).utf8)
        tx=secret.hkdfDerivedSymmetricKey(using:SHA256.self,salt:salt,sharedInfo:Data(("hw1|"+state.local.rawValue).utf8),outputByteCount:16)
        rx=secret.hkdfDerivedSymmetricKey(using:SHA256.self,salt:salt,sharedInfo:Data(("hw1|"+state.remote.rawValue).utf8),outputByteCount:16)
    }
    private func nonce(_ n:UInt32)throws->AES.GCM.Nonce {
        var big=n.bigEndian
        var bytes=Data(repeating:0,count:8)
        withUnsafeBytes(of:&big){bytes.append(contentsOf:$0)}
        return try AES.GCM.Nonce(data:bytes)
    }
    func receive(_ e:RelayEnvelope,now:UInt64)throws->Reception {
        guard state.matches(e)else{return .ignored}
        do{
            try state.checkTime(now)
            if e.opcode == .goodbye{close();return .closed}
            if state.phase != .encrypted {
                try state.acceptHandshake(e,now:now)
                try derive(e.payload)
                if state.phase == .awaitingAckQueue {
                    let ack=AckOffer(envelope:try handshake(.acknowledgement),token:UUID())
                    pendingAck=ack;privateKey=nil
                    return .acknowledgement(ack)
                }
                privateKey=nil
                return .encrypted
            }
            guard let rx,let raw=RelayEnvelope.canonicalBase64(e.payload),raw.count>=16 else{throw RelayCryptoFailure.invalidPacket}
            let count=try state.nextReceive(e,now:now)
            let box=try AES.GCM.SealedBox(nonce:nonce(count),ciphertext:raw.dropLast(16),tag:raw.suffix(16))
            let clear=try AES.GCM.open(box,using:rx)
            // Web TextDecoder(fatal:true) ignores one leading UTF-8 BOM.
            let body=clear.starts(with:[0xef,0xbb,0xbf]) ? Data(clear.dropFirst(3)):clear
            guard let message=String(data:body,encoding:.utf8),message.utf16.count<=8_192 else{throw RelayCryptoFailure.invalidPacket}
            return .packet(message)
        }catch{close();throw error}
    }
    /// Must be called only after the actual relay FIFO admitted the matching
    /// ACK for sending, not merely after generating the bytes.
    func acknowledgementQueued(_ offer:AckOffer,now:UInt64)throws {
        guard pendingAck==offer else{throw RelayCryptoFailure.stale}
        do{try state.ackQueued(now:now);pendingAck=nil}catch{close();throw error}
    }
    func seal(_ message:String,now:UInt64)throws->RelayEnvelope {
        do{
            guard let tx,message.utf16.count<=8_192 else{throw RelayCryptoFailure.invalidPacket}
            let counter=try state.nextSend(now:now)
            let box=try AES.GCM.seal(Data(message.utf8),using:tx,nonce:nonce(counter))
            var bytes=box.ciphertext;bytes.append(box.tag)
            guard let e=RelayEnvelope(peer:state.remote,key:state.key,opcode:.data,payload:bytes.base64EncodedString())else{throw RelayCryptoFailure.invalidPacket}
            return e
        }catch{close();throw error}
    }
    func expire(now:UInt64)throws{do{try state.checkTime(now)}catch{close();throw error}}
    func close(){state.close();pendingAck=nil;privateKey=nil;tx=nil;rx=nil}
}
#endif
