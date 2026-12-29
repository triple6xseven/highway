#if canImport(CryptoKit) || (HIGHWAY_RELAY_CRYPTO_TEST && canImport(Crypto))
import Foundation
#if canImport(CryptoKit)
import CryptoKit
#else
import Crypto
#endif

/// One actual transport owner with at most twelve ephemeral per-peer
/// channels. Relay ready, encrypted packet, and authenticated player are
/// three different events. This transport has no player/game authority.
@MainActor final class NativeEncryptedRelay {
    enum Event {
        case directoryReady
        case directory(RelayIncoming)
        case encryptedPeer(RelayEndpoint)
        case decryptedPacket(RelayEndpoint,String)
        case peerClosed(RelayEndpoint)
        case ended(RelaySocketTransport.EndReason)
    }
    private let scope:NativeRelayScope,local:RelayEndpoint
    private let deliver:(Event)->Void
    private var transport:RelaySocketTransport?
    private var peers:[RelayEndpoint:RelayCryptoChannel]=[:]
    private var ready=false,closed=false
    private var expiry:Task<Void,Never>?,expiryEpoch:UUID?
    init(scope:NativeRelayScope,local:RelayEndpoint,deliver:@escaping(Event)->Void){
        self.scope=scope;self.local=local;self.deliver=deliver
    }
    private static func now()->UInt64{DispatchTime.now().uptimeNanoseconds/1_000_000}
    @discardableResult func start()->Bool{
        guard transport==nil,!closed else{return false}
        let socket=RelaySocketTransport(address:.init(scope:scope.id,endpoint:local),deliver:{[weak self] event in self?.receive(event)})
        transport=socket
        guard socket.start() else{transport=nil;closed=true;return false}
        return true
    }
    private func receive(_ value:RelaySocketTransport.Event) {
        guard !closed else{return}
        switch value{
        case .relayAdmitted:ready=true;deliver(.directoryReady)
        case .directory(let d):
            switch d{
            case .left(let peer):drop(peer,sendBye:false)
            case .missing(let peer,let key):
                if peers[peer]?.key==key{drop(peer,sendBye:false)}
            default:deliver(.directory(d))
            }
        case .opaque(let e):route(e)
        case .ended(let reason):
            clear();deliver(.ended(reason))
        }
    }
    private func randomKey()->String{
        var rng=SystemRandomNumberGenerator()
        return (0..<12).map{_ in String(format:"%02x",UInt8.random(in:0...255,using:&rng))}.joined()
    }
    @discardableResult func dial(_ peer:RelayEndpoint)->Bool {
        guard ready,!closed,let transport,peers.count<12,peers[peer]==nil else{return false}
        do{
            let now=Self.now()
            let c=try RelayCryptoChannel(local:local,remote:peer,key:randomKey(),scope:scope.tag,caller:true,now:now)
            let hi=try c.offer(now:now);peers[peer]=c
            try transport.post(hi,urgent:true,channelCount:peers.count)
            scheduleExpiry();return true
        }catch{drop(peer,sendBye:false);return false}
    }
    private func route(_ e:RelayEnvelope){
        guard ready,!closed,let transport else{return}
        if e.opcode == .hello {
            guard peers[e.peer]==nil,peers.count<12 else{return}
            do{peers[e.peer]=try RelayCryptoChannel(local:local,remote:e.peer,key:e.key,scope:scope.tag,caller:false,now:Self.now())}
            catch{return}
        }
        guard let c=peers[e.peer],c.key==e.key else{return}
        do{
            let event=try c.receive(e,now:Self.now())
            switch event{
            case .ignored:break
            case .acknowledgement(let offer):
                try transport.post(offer.envelope,urgent:true,channelCount:peers.count)
                guard !closed,peers[e.peer]===c else{return}
                try c.acknowledgementQueued(offer,now:Self.now())
                deliver(.encryptedPeer(e.peer))
            case .encrypted:deliver(.encryptedPeer(e.peer))
            case .packet(let text):deliver(.decryptedPacket(e.peer,text))
            case .closed:drop(e.peer,sendBye:false)
            }
        }catch{drop(e.peer,sendBye:true)}
        scheduleExpiry()
    }
    /// Do not expose keys or bypass the game-specific packet validator.
    func send(_ text:String,to peer:RelayEndpoint,urgent:Bool)throws {
        guard ready,!closed,let c=peers[peer],let transport else{throw RelayCryptoFailure.stale}
        do{
            let wire=try c.seal(text,now:Self.now())
            try transport.post(wire,urgent:urgent,channelCount:peers.count)
        }catch{drop(peer,sendBye:true);throw error}
    }
    func leave(_ peer:RelayEndpoint){drop(peer,sendBye:true);scheduleExpiry()}
    private func drop(_ peer:RelayEndpoint,sendBye:Bool){
        guard let c=peers.removeValue(forKey:peer)else{return}
        c.close()
        if sendBye,!closed,ready,let e=RelayEnvelope(peer:peer,key:c.key,opcode:.goodbye,payload:""){
            try? transport?.post(e,urgent:true,channelCount:max(1,peers.count))
        }
        if !closed{deliver(.peerClosed(peer))}
    }
    private func scheduleExpiry(){
        expiry?.cancel();expiry=nil;expiryEpoch=nil
        guard !closed,let deadline=peers.values.compactMap({$0.handshakeDeadline}).min()else{return}
        let epoch=UUID();expiryEpoch=epoch
        let now=Self.now(),delay=deadline>now ? deadline-now:0
        expiry=Task{[weak self] in
            do{try await Task.sleep(nanoseconds:delay*1_000_000)}catch{return}
            guard let self,!self.closed,self.expiryEpoch==epoch,!Task.isCancelled else{return}
            self.expiry=nil;self.expiryEpoch=nil
            let now=Self.now(),due=self.peers.filter{($0.value.handshakeDeadline ?? UInt64.max)<=now}.map{$0.key}
            for peer in due{self.drop(peer,sendBye:true)}
            self.scheduleExpiry()
        }
    }
    var hubRTT:UInt64?{transport?.hubRTT}
    func stop(){
        guard !closed else{return}
        let t=transport
        if let t{
            t.stop()
            if !closed{clear();deliver(.ended(.cancelled))}
        }else{clear();deliver(.ended(.cancelled))}
    }
    private func clear(){
        closed=true;ready=false
        expiry?.cancel();expiry=nil;expiryEpoch=nil
        for c in peers.values{c.close()}
        peers.removeAll();transport=nil
    }
    deinit{expiry?.cancel()}
}
#endif
