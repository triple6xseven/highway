import Foundation
@main struct AdmissionChecks {
    static func main() throws {
        let local=RelayEndpoint("g1234")!,remote=RelayEndpoint("r0")!,key=String(repeating:"0",count:24)
        let pub=Data([4]+Array(repeating:1,count:64)).base64EncodedString()
        let ack=RelayEnvelope(peer:remote,key:key,opcode:.acknowledgement,payload:pub)!
        let data=RelayEnvelope(peer:remote,key:key,opcode:.data,payload:Data(repeating:1,count:16).base64EncodedString())!
        func fresh(_ caller:Bool=true)throws->RelayCryptoAdmission{
            try .init(local:caller ? local:remote,remote:caller ? remote:local,key:key,caller:caller,now:100)
        }
        var a=try fresh()
        try a.offer(now:100);precondition(a.phase == .awaitingAck)
        try a.acceptHandshake(ack,now:101);precondition(a.phase == .encrypted)
        for i in 1...1000 {
            let tx=try a.nextSend(now:UInt64(101+i)),rx=try a.nextReceive(data,now:UInt64(101+i))
            precondition(tx==UInt32(i)&&rx==UInt32(i))
        }
        a.close();precondition(a.phase == .closed)
        do{_=try a.nextSend(now:2000);fatalError("closed counter")}catch RelayCryptoFailure.closed{}
        var b=try fresh(false)
        let hi=RelayEnvelope(peer:local,key:key,opcode:.hello,payload:pub)!
        try b.acceptHandshake(hi,now:101);precondition(b.phase == .awaitingAckQueue)
        do{_=try b.nextSend(now:102);fatalError("before ACK admission")}catch RelayCryptoFailure.stale{}
        try b.ackQueued(now:103);precondition(b.phase == .encrypted)
        var timeout=try fresh();try timeout.offer(now:100)
        do{try timeout.acceptHandshake(ack,now:8600);fatalError("expired")}catch RelayCryptoFailure.expired{}
        precondition(timeout.phase == .closed)
        var invalid=try fresh();try invalid.offer(now:100)
        do{try invalid.acceptHandshake(data,now:101);fatalError("data before handshake")}catch RelayCryptoFailure.incompatible{}
        var backwards=try fresh();try backwards.offer(now:101)
        do{try backwards.checkTime(100);fatalError("reversed clock")}catch RelayCryptoFailure.invalidClock{}
        precondition(RelayScopeTag(String(repeating:"a",count:32)) != nil && RelayScopeTag("invalid")==nil)
        let doubleBOM=Data([0xef,0xbb,0xbf,0xef,0xbb,0xbf,65])
        let bom=try RelayUTF8.decode(doubleBOM)
        precondition(bom.unicodeScalars.map{$0.value} == [0xfeff,65])
        for bad in [Data([0xc0,0x80]),Data([0xe2,0x82]),Data([0xed,0xa0,0x80])]{
            do{_=try RelayUTF8.decode(bad);fatalError("invalid UTF8")}catch RelayCryptoFailure.invalidPacket{}
        }
        let replacement=try RelayUTF8.decode(Data([0xef,0xbf,0xbd]));precondition(replacement=="�")
        print("NATIVE_RELAY_CRYPTO_ADMISSION_PASS monotonicCounters=2000 ackQueue=true expiredAndMalformedRefused=true")
    }
}
