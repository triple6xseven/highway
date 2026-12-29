import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif
#if canImport(UIKit)
import UIKit
#endif

/// Never follow an HTTP redirect outside the fixed trusted relay endpoint.
private final class RelayRedirectGuard:NSObject,URLSessionTaskDelegate {
    func urlSession(_ session:URLSession,task:URLSessionTask,willPerformHTTPRedirection response:HTTPURLResponse,
                    newRequest request:URLRequest,completionHandler:@escaping(URLRequest?)->Void){completionHandler(nil)}
}
/// One explicitly owned URLSession WebSocket, one receive loop, one write
/// in flight. No automatic reconnect, no arbitrary host, no plaintext game
/// admission or identity claims. Call stop when the native lobby retires.
@MainActor final class RelaySocketTransport {
    enum EndReason:Equatable {case cancelled,background,timeout,unavailableID,full,protocolError,socketFailure,backpressure}
    enum Event {case relayAdmitted, directory(RelayIncoming), opaque(RelayEnvelope), ended(EndReason)}
    private let address:RelayAddress
    private let deliver:(Event)->Void
    private var admission:RelayAdmission
    private var sends:RelaySendWindow
    private var hub:RelayHubPulse
    private var session:URLSession?,socket:URLSessionWebSocketTask?,run:UUID?
    private var receiver:Task<Void,Never>?,writer:Task<Void,Never>?,wake:Task<Void,Never>?
    private var channelCount=1,readyDeadline:UInt64?,writeDeadline:UInt64?
    private var wakeEpoch:UUID?
    private var backgroundObserver:NSObjectProtocol?
    init(address:RelayAddress,deliver:@escaping(Event)->Void){
        self.address=address;self.deliver=deliver
        admission=RelayAdmission(endpoint:address.endpoint)
        sends=RelaySendWindow(local:address.endpoint)
        hub=RelayHubPulse(endpoint:address.endpoint)
        #if canImport(UIKit)
        backgroundObserver=NotificationCenter.default.addObserver(forName:UIApplication.didEnterBackgroundNotification,object:nil,queue:.main){[weak self] _ in
            MainActor.assumeIsolated {self?.stop(.background)}
        }
        #endif
    }
    private static func now()->UInt64 {DispatchTime.now().uptimeNanoseconds/1_000_000}
    @discardableResult func start()->Bool {
        #if canImport(UIKit)
        guard UIApplication.shared.applicationState == .active else{return false}
        #endif
        guard run==nil,let url=address.url,admission.begin(at:Self.now()) else{return false}
        let token=UUID(),cfg=URLSessionConfiguration.ephemeral
        cfg.urlCache=nil;cfg.httpCookieStorage=nil;cfg.urlCredentialStorage=nil
        // Dedicated Native Lab origin, never pretend to be Pages or
        // Capacitor. Worker must explicitly qualify this separate origin.
        var request=URLRequest(url:url)
        request.setValue("highway-native://localhost",forHTTPHeaderField:"Origin")
        let s=URLSession(configuration:cfg,delegate:RelayRedirectGuard(),delegateQueue:nil),ws=s.webSocketTask(with:request)
        ws.maximumMessageSize=RelayWire.maxFrameBytes
        session=s;socket=ws;run=token;readyDeadline=Self.now()+RelayWire.readyTimeoutMilliseconds
        ws.resume()
        receiver=Task{[weak self,weak ws] in
            guard let ws else{return}
            while !Task.isCancelled {
                do {
                    let msg=try await ws.receive()
                    guard let self,self.run==token else{return}
                    guard case .string(let text)=msg else{self.stop(.protocolError);return}
                    self.received(text,token:token)
                } catch {if let self,self.run==token{self.stop(.socketFailure)};return}
            }
        }
        schedule(token);return true
    }
    private func received(_ text:String,token:UUID){
        guard run==token else{return}
        let now=Self.now()
        guard let frame=admission.receive(text,at:now) else {stop(admissionEnd());return}
        guard admission.state == .relayAdmitted else{stop(admissionEnd());return}
        if frame == .ready {
            readyDeadline=nil
            if hub.admitted(now:now) {do{try sends.heartbeat()}catch{stop(.backpressure);return}}
            deliver(.relayAdmitted)
        }else{
            hub.reply(frame,now:now)
            if case .envelope(let e)=frame{deliver(.opaque(e))}
            else if frame != .heartbeat{deliver(.directory(frame))}
        }
        guard run==token else{return}
        pump(token);schedule(token)
    }
    /// Only call with ciphertext/control envelopes from verified channel
    /// ownership. An admitted relay is not an authenticated game peer.
    func post(_ e:RelayEnvelope,urgent:Bool,channelCount:Int)throws {
        guard let token=run,admission.state == .relayAdmitted else{throw RelaySendWindow.Failure.closed}
        self.channelCount=channelCount
        do{try sends.post(e,urgent:urgent,channels:channelCount,now:Self.now())}
        catch{stop(.backpressure);throw error}
        pump(token);schedule(token)
    }
    var hubRTT:UInt64? {run != nil && admission.state == .relayAdmitted ? hub.hubRTT(now:Self.now()):nil}
    private func pump(_ token:UUID){
        guard run==token,writer==nil,let ws=socket,let item=sends.take() else{return}
        writeDeadline=Self.now()+8_500
        writer=Task{[weak self,weak ws] in
            guard let ws else{return}
            do{
                try await ws.send(.string(item.text))
                guard let self,self.run==token else{return}
                self.writer=nil;self.writeDeadline=nil
                guard self.sends.finished(item,success:true)else{self.stop(.protocolError);return}
                self.pump(token);self.schedule(token)
            }catch{if let self,self.run==token{self.stop(.socketFailure)}}
        }
    }
    private func schedule(_ token:UUID){
        guard run==token else{return}
        wake?.cancel();wake=nil;wakeEpoch=nil
        guard let due=[readyDeadline,writeDeadline,sends.flushAt,hub.nextDeadline].compactMap({$0}).min() else{return}
        let now=Self.now(),delay=due>now ? due-now:0
        let epoch=UUID();wakeEpoch=epoch
        wake=Task{[weak self] in
            do{try await Task.sleep(nanoseconds:delay*1_000_000)}catch{return}
            guard let self,self.run==token,self.wakeEpoch==epoch,!Task.isCancelled else{return}
            self.wake=nil;self.wakeEpoch=nil
            let now=Self.now();self.admission.expire(at:now)
            if case .terminated=self.admission.state{self.stop(self.admissionEnd());return}
            if let d=self.writeDeadline,now>=d{self.stop(.timeout);return}
            do{
                try self.sends.poll(channels:self.channelCount,now:now)
                switch self.hub.poll(now:now){
                case .timedOut:self.stop(.timeout);return
                case .probe:try self.sends.heartbeat()
                case .idle:break
                }
            }catch{self.stop(.backpressure);return}
            self.pump(token);self.schedule(token)
        }
    }
    private func admissionEnd()->EndReason {
        switch admission.state {
        case .terminated(.unavailableID):return .unavailableID
        case .terminated(.full):return .full
        case .terminated(.timedOut):return .timeout
        case .terminated(.cancelled):return .cancelled
        default:return .protocolError
        }
    }
    func stop(_ reason:EndReason = .cancelled){
        guard run != nil else{return}
        run=nil;admission.cancel();sends.close();readyDeadline=nil;writeDeadline=nil
        receiver?.cancel();writer?.cancel();wake?.cancel()
        receiver=nil;writer=nil;wake=nil;wakeEpoch=nil
        socket?.cancel(with:.goingAway,reason:nil);session?.invalidateAndCancel()
        socket=nil;session=nil;deliver(.ended(reason))
    }
    deinit{if let backgroundObserver{NotificationCenter.default.removeObserver(backgroundObserver)};receiver?.cancel();writer?.cancel();wake?.cancel();socket?.cancel(with:.goingAway,reason:nil);session?.invalidateAndCancel()}
}
