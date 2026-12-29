import Foundation

/// Canonical relay frames already encrypted/handshaken by their own future
/// channel owner. Never skips/reorders an encrypted counter under pressure.
/// One socket write awaiting completion, bounded FIFO; no frame clock input.
struct RelaySendWindow {
    enum Failure:Error {case invalidClock,backpressure,invalidPeer,closed,staleCompletion}
    struct Write:Equatable {let id:UUID;let text:String}
    private let local:RelayEndpoint
    private var batch=[String](),batchBytes=0,ready=[Write](),flight:Write?
    private var buffered=0,next:UInt64=0,observed:UInt64=0
    private(set) var closed=false
    private(set) var flushAt:UInt64?
    static let maxBytes=131_072,maxFrames=64
    init(local:RelayEndpoint){self.local=local}
    var bufferedBytes:Int {buffered}
    var inFlight:Bool {flight != nil}
    var queuedFrames:Int {ready.count}
    private mutating func time(_ now:UInt64)throws {
        guard !closed else{throw Failure.closed}
        guard now>=observed,now<UInt64.max-60_000 else{close();throw Failure.invalidClock}
        observed=now
    }
    private mutating func fail() throws -> Never {close();throw Failure.backpressure}
    mutating func close(){closed=true;batch.removeAll();ready.removeAll();flight=nil;buffered=0;batchBytes=0;flushAt=nil}
    mutating func post(_ e:RelayEnvelope,urgent:Bool,channels:Int,now:UInt64)throws {
        try time(now)
        guard (1...12).contains(channels) else{close();throw Failure.invalidPeer}
        let raw:String
        do{raw=try RelayWire.encode([e],local:local)}catch{close();throw error}
        let n=raw.utf8.count
        if batchBytes+n+3>RelayWire.maxFrameBytes || batch.count>=24 {try flush(channels:channels,now:now)}
        // Reserve potential wrapping brackets before materializing any batch.
        guard buffered+n+3<=Self.maxBytes else{try fail()}
        batch.append(raw);batchBytes+=n+1;buffered+=n+1
        if e.opcode != .data || urgent || (channels==1 && now>=next) {try flush(channels:channels,now:now)}
        else if flushAt==nil {flushAt=max(now+1,next)}
    }
    mutating func poll(channels:Int,now:UInt64)throws {
        try time(now)
        if let due=flushAt,now>=due {try flush(channels:channels,now:now)}
    }
    private mutating func flush(channels:Int,now:UInt64)throws {
        flushAt=nil
        guard !batch.isEmpty else{return}
        let text=batch.count==1 ? batch[0]:"["+batch.joined(separator:",")+"]"
        let size=text.utf8.count
        guard size<=RelayWire.maxFrameBytes,ready.count<Self.maxFrames else{try fail()}
        buffered=buffered-batchBytes+size
        guard buffered<=Self.maxBytes else{try fail()}
        ready.append(.init(id:UUID(),text:text));batch.removeAll(keepingCapacity:true);batchBytes=0
        next=now+(channels>1 ? 46:6)
    }
    mutating func heartbeat()throws {
        guard !closed else{throw Failure.closed}
        guard buffered+1<=Self.maxBytes,ready.count<Self.maxFrames else{try fail()}
        ready.append(.init(id:UUID(),text:"?"));buffered+=1
    }
    mutating func take()->Write? {
        guard !closed,flight==nil,!ready.isEmpty else{return nil}
        let w=ready.removeFirst();flight=w;return w
    }
    @discardableResult mutating func finished(_ write:Write,success:Bool)->Bool {
        guard !closed,flight==write else{return false}
        guard success else{close();return true}
        buffered-=write.text.utf8.count;flight=nil;return true
    }
}

/// Hub liveness only; never reported as a driver's RTT.
struct RelayHubPulse {
    let endpoint:RelayEndpoint
    private var lastReply:UInt64?,nextPulse:UInt64?,probeAt:UInt64?,measuredAt:UInt64?,delay:UInt64?
    init(endpoint:RelayEndpoint){self.endpoint=endpoint}
    var nextDeadline:UInt64? {nextPulse}
    mutating func admitted(now:UInt64)->Bool {
        lastReply=now;nextPulse=now+(endpoint.role == .room ? 7_600:21_500)
        return endpoint.role == .room && probe(now:now)
    }
    mutating func reply(_ f:RelayIncoming,now:UInt64) {
        lastReply=now
        if f == .heartbeat {
            if let p=probeAt,now>=p,now-p<6_000{delay=max(1,now-p);measuredAt=now}
            probeAt=nil
        }
    }
    mutating func probe(now:UInt64)->Bool {
        if let p=probeAt,now>=p,now-p<30_000{return false}
        probeAt=now;return true
    }
    enum Pulse {case idle,probe,timedOut}
    mutating func poll(now:UInt64)->Pulse {
        guard let due=nextPulse,now>=due else{return .idle}
        guard let reply=lastReply,now>=reply,now-reply<=56_000 else{return .timedOut}
        nextPulse=now+(endpoint.role == .room ? 7_600:21_500)
        return probe(now:now) ? .probe:.idle
    }
    func hubRTT(now:UInt64)->UInt64? {
        guard let m=measuredAt,now>=m,now-m<17_500 else{return nil}
        return delay
    }
}
