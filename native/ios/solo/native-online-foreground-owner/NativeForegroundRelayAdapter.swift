#if canImport(CryptoKit)
import Foundation
import CryptoKit

/// Isolated Apple candidate. Not part of Native Lab's product/source roster.
/// All network effects are generation-gated through the foreground owner.
@MainActor final class NativeForegroundRelayAdapter {
    typealias Owner=NativeOnlineForegroundOwner
    let state=Owner()
    private let scope:NativeRelayScope
    private var relay:NativeEncryptedRelay?,relayRun:Owner.Run?
    private var queue:[Owner.Effect]=[],draining=false
    private var wake:Task<Void,Never>?,wakeEpoch:UUID?
    var changed:(()->Void)?
    private(set) var actualStartCalls=0,actualDialCalls=0,actualSendCalls=0,actualLeaveCalls=0,actualStopCalls=0
    init(explicitWorldGroup:String)throws{scope=try NativeRelayScope.explicit(group:explicitWorldGroup,world:true)}
    private static func now()->UInt64{DispatchTime.now().uptimeNanoseconds/1_000_000}
    func foreground(_ eligible:Bool){submit(state.foreground(eligible,now:Self.now()))}
    func pause(){submit(state.pause(now:Self.now()))}
    func stop(){submit(state.stop(now:Self.now()))}
    /// Nothing starts on focus or room-list callbacks. Caller explicitly selects
    /// this exact foreground ticket. The actual scope derives from the group.
    @discardableResult func begin(focus:Owner.Focus,local:RelayEndpoint,driver:NativeOnlineLobbyWire.Driver)->Bool{
        guard let selection=Owner.Selection(id:scope.id,tag:scope.tag,local:local,driver:driver)else{return false}
        let effects=state.begin(focus:focus,selection:selection,now:Self.now())
        submit(effects);return !effects.isEmpty
    }
    @discardableResult func select(_ room:RelayEndpoint,from directory:Owner.Directory,focus:Owner.Focus)->Bool{
        let effects=state.select(room,from:directory,focus:focus,now:Self.now())
        submit(effects);return !effects.isEmpty
    }
    @discardableResult func join(from card:Owner.Card,focus:Owner.Focus)->Bool{
        let effects=state.join(from:card,focus:focus,now:Self.now())
        submit(effects);return !effects.isEmpty
    }
    private func submit(_ effects:[Owner.Effect]){
        queue.append(contentsOf:effects)
        guard !draining else{return}
        draining=true
        while !queue.isEmpty{
            let effect=queue.removeFirst()
            if state.permits(effect){perform(effect)}
        }
        draining=false;changed?();schedule()
    }
    private func finish(_ effect:Owner.Effect,_ receipt:Owner.Completion){
        submit(state.complete(effect,result:receipt,now:Self.now()))
    }
    private func perform(_ e:Owner.Effect){
        let run=e.ticket.run
        switch e.command{
        case .start(let selection):
            guard relay==nil,relayRun==nil,selection.id==scope.id,selection.tag==scope.tag else{finish(e,.refused);return}
            actualStartCalls+=1
            let r=NativeEncryptedRelay(scope:scope,local:selection.local){[weak self] value in
                self?.receive(value,run:run)
            }
            relay=r;relayRun=run
            if r.start(){finish(e,.accepted)}
            else{
                // NativeEncryptedRelay.start(false) explicitly drops the
                // unconstructed/failed-start socket owner before returning.
                if relay===r,relayRun==run{relay=nil;relayRun=nil}
                finish(e,.notConstructed)
            }
        case .dial(let p):
            guard let r=relay,relayRun==run else{finish(e,.refused);return}
            actualDialCalls+=1;finish(e,r.dial(p) ? .accepted:.refused)
        case .send(let p,let text):
            guard let r=relay,relayRun==run else{finish(e,.refused);return}
            actualSendCalls+=1
            do{try r.send(text,to:p,urgent:true);finish(e,.accepted)}
            catch{finish(e,.refused)}
        case .leave(let p):
            guard let r=relay,relayRun==run else{finish(e,.refused);return}
            actualLeaveCalls+=1;r.leave(p)
            // App Bye is best-effort queued by the existing owner. That API
            // has no send-completion fence or remote Bye acknowledgement.
            finish(e,.accepted)
        case .stop:
            if let r=relay,relayRun==run{
                actualStopCalls+=1;r.stop()
                // Actual .ended callback, not this invocation, clears the run.
                finish(e,.accepted)
            }else if relay==nil,relayRun==nil{finish(e,.notConstructed)}
            else{finish(e,.refused)}
        }
    }
    private func receive(_ value:NativeEncryptedRelay.Event,run:Owner.Run){
        guard relayRun==run else{return}
        let event:Owner.Event
        switch value{
        case .directoryReady:event = .directoryReady
        case .directory(let d):
            guard case .rooms(let rooms)=d else{return}
            event = .directory(rooms)
        case .encryptedPeer(let peer):event = .encryptedPeer(peer)
        case .decryptedPacket(let peer,let text):event = .decrypted(peer,text)
        case .peerClosed(let peer):event = .peerClosed(peer)
        case .ended(let reason):
            // NativeEncryptedRelay.clear() has retired the local owner before
            // this event. Do not equate that to the RFC close handshake.
            relay=nil;relayRun=nil;event = .ended(reason)
        }
        submit(state.receive(run,event:event,now:Self.now()))
    }
    private func schedule(){
        wake?.cancel();wake=nil;wakeEpoch=nil
        guard let run=state.run,let deadline=state.nextDeadline else{return}
        let epoch=UUID();wakeEpoch=epoch;let now=Self.now()
        let delta=deadline>now ? deadline-now:0
        let (ns,overflow)=delta.multipliedReportingOverflow(by:1_000_000);guard !overflow else{return}
        wake=Task{[weak self] in
            do{try await Task.sleep(nanoseconds:ns)}catch{return}
            guard let self,!Task.isCancelled,self.wakeEpoch==epoch,self.state.run==run else{return}
            self.wake=nil;self.wakeEpoch=nil;self.submit(self.state.poll(now:Self.now()))
        }
    }
    deinit{wake?.cancel()}
}
#endif
