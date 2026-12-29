import Foundation
#if canImport(CryptoKit)
import CryptoKit
#else
import Crypto
#endif
private struct Scenario:Decodable {
    let a,b,group,id,tag,key,privateA,privateB,hi,ack:String
    let world:Bool
    let packets:[Packet]
    struct Packet:Decodable {let text,clear,fromA,fromB:String}
}
@main struct CryptoChecks {
    @MainActor static func main()throws{
        let scenarios=try JSONDecoder().decode([Scenario].self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        var checked=0
        for f in scenarios {
            let scope=try NativeRelayScope.explicit(group:f.group,world:f.world)
            precondition(scope.id.rawValue==f.id && scope.tag.value==f.tag)
            let a=RelayEndpoint(f.a)!,b=RelayEndpoint(f.b)!
            func channels()throws->(RelayCryptoChannel,RelayCryptoChannel) {
                let x=try RelayCryptoChannel(local:a,remote:b,key:f.key,scope:scope.tag,caller:true,now:0,testPrivate:Data(base64Encoded:f.privateA)!)
                let y=try RelayCryptoChannel(local:b,remote:a,key:f.key,scope:scope.tag,caller:false,now:0,testPrivate:Data(base64Encoded:f.privateB)!)
                let hi=try x.offer(now:1);precondition(hi.payload==f.hi)
                let wireHi=RelayEnvelope(peer:a,key:f.key,opcode:.hello,payload:hi.payload)!
                guard case .acknowledgement(let offer)=try y.receive(wireHi,now:2)else{fatalError("no ACK")}
                precondition(offer.envelope.payload==f.ack && y.phase == .awaitingAckQueue)
                try y.acknowledgementQueued(offer,now:3)
                let wireAck=RelayEnvelope(peer:b,key:f.key,opcode:.acknowledgement,payload:offer.envelope.payload)!
                guard case .encrypted=try x.receive(wireAck,now:4)else{fatalError("no encrypted channel")}
                return (x,y)
            }
            let (x,y)=try channels()
            for (i,p) in f.packets.enumerated(){
                let now=UInt64(10+i)
                let fromX=try x.seal(p.text,now:now),fromY=try y.seal(p.text,now:now)
                precondition(fromX.payload==p.fromA && fromY.payload==p.fromB)
                let ax=RelayEnvelope(peer:b,key:f.key,opcode:.data,payload:p.fromB)!
                let by=RelayEnvelope(peer:a,key:f.key,opcode:.data,payload:p.fromA)!
                guard case .packet(let axText)=try x.receive(ax,now:now),axText==p.clear else{fatalError("Web to native A case \(i)")}
                guard case .packet(let byText)=try y.receive(by,now:now),byText==p.clear else{fatalError("Web to native B case \(i)")}
                checked+=2
            }
            // Replay after correct sequence consumes a new counter and must
            // terminate the channel, never emit data or roll back the count.
            let replay=RelayEnvelope(peer:b,key:f.key,opcode:.data,payload:f.packets[0].fromB)!
            do{_=try x.receive(replay,now:100);fatalError("replay accepted")}catch{}
            precondition(x.phase == .closed)
            let (u,_)=try channels()
            let bad=RelayEnvelope(peer:b,key:f.key,opcode:.data,payload:f.packets[1].fromB)!
            do{_=try u.receive(bad,now:10);fatalError("skipped counter accepted")}catch{}
            precondition(u.phase == .closed)
            let (v,_)=try channels()
            var corrupt=Data(base64Encoded:f.packets[0].fromB)!;corrupt[corrupt.count-1]^=1
            let tampered=RelayEnvelope(peer:b,key:f.key,opcode:.data,payload:corrupt.base64EncodedString())!
            do{_=try v.receive(tampered,now:10);fatalError("bad tag accepted")}catch{}
            precondition(v.phase == .closed)
            let malformed=RelayEnvelope(peer:a,key:f.key,opcode:.hello,payload:Data([4]+Array(repeating:0,count:64)).base64EncodedString())!
            let receiver=try RelayCryptoChannel(local:b,remote:a,key:f.key,scope:scope.tag,caller:false,now:0)
            do{_=try receiver.receive(malformed,now:1);fatalError("invalid point accepted")}catch{}
            precondition(receiver.phase == .closed)
        }
        #if canImport(CryptoKit)
        let backend="CryptoKit"
        #else
        let backend="AppleSwiftCrypto"
        #endif
        print("NATIVE_RELAY_ACTUAL_CRYPTO_PASS backend=\(backend) scenarios=\(scenarios.count) exactBidirectionalPackets=\(checked) forgedPointTagReplayAndSkipRefused=true liveServer=false")
    }
}
