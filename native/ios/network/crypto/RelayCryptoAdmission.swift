import Foundation

/// Public group hints do not authenticate a driver. The caller must pass
/// the actual scope tag paired with the relay ID, not guess it from a peer.
struct RelayScopeTag:Equatable {
    let value:String
    init?(_ value:String){
        guard value.utf8.count==32,value.utf8.allSatisfy({(48...57).contains($0)||(97...102).contains($0)})else{return nil}
        self.value=value
    }
}
enum RelayCryptoFailure:Error,Equatable {case incompatible,closed,stale,expired,invalidClock,invalidKey,invalidPacket,counterExhausted}
struct RelayCryptoAdmission {
    enum Phase:Equatable {case idle,awaitingHello,awaitingAck,awaitingAckQueue,encrypted,closed}
    let local,remote:RelayEndpoint
    let key:String
    let caller:Bool
    private(set) var phase:Phase
    private var expires:UInt64?,observed:UInt64
    var handshakeDeadline:UInt64? {expires}
    private(set) var sent:UInt32=0,received:UInt32=0
    init(local:RelayEndpoint,remote:RelayEndpoint,key:String,caller:Bool,now:UInt64)throws {
        guard local.mayExchange(with:remote),key.utf8.count==24,
              key.utf8.allSatisfy({(48...57).contains($0)||(97...102).contains($0)}),
              !(caller && local.role == .room),!(!caller && remote.role == .room),
              now<=UInt64.max-8_500 else{throw RelayCryptoFailure.incompatible}
        self.local=local;self.remote=remote;self.key=key;self.caller=caller
        observed=now;expires=now+8_500;phase=caller ? .idle:.awaitingHello
    }
    mutating func checkTime(_ now:UInt64)throws {
        guard phase != .closed else{throw RelayCryptoFailure.closed}
        guard now>=observed else{close();throw RelayCryptoFailure.invalidClock}
        observed=now
        if let expires,now>=expires{close();throw RelayCryptoFailure.expired}
    }
    mutating func offer(now:UInt64)throws {
        try checkTime(now);guard phase == .idle,caller else{throw RelayCryptoFailure.stale};phase = .awaitingAck
    }
    func matches(_ inbound:RelayEnvelope)->Bool {inbound.peer==remote && inbound.key==key}
    mutating func acceptHandshake(_ envelope:RelayEnvelope,now:UInt64)throws {
        try checkTime(now)
        guard matches(envelope)else{throw RelayCryptoFailure.stale}
        switch (phase,envelope.opcode) {
        case (.awaitingAck,.acknowledgement):phase = .encrypted;expires=nil
        case (.awaitingHello,.hello):phase = .awaitingAckQueue
        default:close();throw RelayCryptoFailure.incompatible
        }
    }
    mutating func ackQueued(now:UInt64)throws {
        try checkTime(now)
        guard !caller,phase == .awaitingAckQueue else{throw RelayCryptoFailure.stale}
        phase = .encrypted;expires=nil
    }
    mutating func nextSend(now:UInt64)throws->UInt32 {
        try checkTime(now);guard phase == .encrypted else{throw RelayCryptoFailure.stale}
        guard sent<UInt32.max else{close();throw RelayCryptoFailure.counterExhausted}
        sent+=1;return sent
    }
    mutating func nextReceive(_ e:RelayEnvelope,now:UInt64)throws->UInt32 {
        try checkTime(now)
        guard matches(e)else{throw RelayCryptoFailure.stale}
        guard phase == .encrypted,e.opcode == .data else{close();throw RelayCryptoFailure.incompatible}
        guard received<UInt32.max else{close();throw RelayCryptoFailure.counterExhausted}
        received+=1;return received
    }
    mutating func close(){phase = .closed;expires=nil}
}


/// Web TextDecoder('utf-8',{fatal:true}) strips exactly ONE leading BOM.
/// Do not rely on Foundation String(data:,encoding:), whose BOM handling
/// differs across SDKs. Validate decoded bytes before the explicit cut.
enum RelayUTF8 {
    static func decode(_ bytes:Data)throws->String {
        let text=String(decoding:bytes,as:UTF8.self)
        guard text.utf8.elementsEqual(bytes)else{throw RelayCryptoFailure.invalidPacket}
        let result=text.unicodeScalars.first?.value==0xfeff ? String(text.unicodeScalars.dropFirst()):text
        guard result.utf16.count<=8_192 else{throw RelayCryptoFailure.invalidPacket}
        return result
    }
}
