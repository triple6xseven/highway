import Foundation

/// Original bounded peer RTT estimator. Hub/WebSocket heartbeat is a
/// different observation. One admitted-seat sample for each party member,
/// 11 probe IDs, bounded cheapest-clock window, no change of drive physics.
struct NativeRoomProbes {
    struct Clock:Equatable,Codable {let ms,at,offset:Double}
    struct Sample:Equatable,Codable {
        let t,ms,at,offset:Double
        let clocks:[Clock]
        let priorMs,priorAt,motion:Double
    }
    static let freshMs=8500.0,intervalMs=3000.0,maxRoundTrip=30000.0
    static let windowSize=11
    private var sent=[Double?](repeating:nil,count:11),next=0
    private var samples:[Int:Sample]=[:],heard:[Int:Double]=[:]
    private var foregroundAt = -Double.infinity
    mutating func foreground(now:Double){
        guard now.isFinite else{return}
        samples.removeAll(keepingCapacity:true);sent=Array(repeating:nil,count:Self.windowSize);next=0;foregroundAt=now
    }
    mutating func heard(seat:Int,now:Double){guard (1...3).contains(seat),now.isFinite else{return};heard[seat]=now}
    mutating func drop(_ seat:Int){samples.removeValue(forKey:seat);heard.removeValue(forKey:seat)}
    func quiet(seats:[Int],now:Double)->Int {
        seats.reduce(0){$0+(now-max(foregroundAt,heard[$1] ?? now)>6000 ? 1:0)}
    }
    mutating func issue(_ t:Double){
        guard t.isFinite,t>=foregroundAt else{return}
        sent[next]=t;next=(next+1)%Self.windowSize
    }
    private func fresh(_ sample:Sample?,now:Double)->Bool {
        guard let sample else{return false}
        return now>=sample.at && now-sample.at<Self.freshMs
    }
    @discardableResult mutating func reply(seat:Int,t:Double,clock:Double,now:Double)->Sample? {
        guard (0...3).contains(seat),t.isFinite,clock.isFinite,now.isFinite,now>=foregroundAt else{return nil}
        let ms=now-t,previous=samples[seat]
        guard ms>=0,ms<=Self.maxRoundTrip,sent.contains(t),t>(previous?.t ?? -.infinity)else{return nil}
        var clocks=previous?.clocks ?? []
        while let first=clocks.first,now-first.at>=Self.freshMs || clocks.count>=Self.windowSize {clocks.removeFirst()}
        while let last=clocks.last,last.ms>=ms{clocks.removeLast()}
        clocks.append(.init(ms:ms,at:now,offset:clock-t-ms*0.5))
        let last=fresh(previous,now:now) ? previous:nil
        let priorMs=last?.ms ?? ms,priorAt=last?.at ?? -.infinity
        let older=last.flatMap{now-$0.priorAt<Self.freshMs ? $0.priorMs:nil} ?? priorMs
        let motion=max(min(priorMs,older),min(ms,max(priorMs,older)))
        let sample=Sample(t:t,ms:ms,at:now,offset:clocks[0].offset,clocks:clocks,priorMs:priorMs,priorAt:priorAt,motion:motion)
        samples[seat]=sample;return sample
    }
    func startDelay(at:Double,now:Double)->Double {
        guard let host=samples[0]?.clocks.first(where:{now >= $0.at && now-$0.at<Self.freshMs})else{return 2900}
        return max(300,min(3500,at-host.offset-now))
    }
    private func sample(seat:Int,host:Bool,now:Double)->Sample? {
        let s=samples[host ? seat:0]
        return fresh(s,now:now) ? s:nil
    }
    func peerRTT(seat:Int,host:Bool,now:Double)->Double {sample(seat:seat,host:host,now:now)?.ms ?? 0}
    func motionRTT(seat:Int,host:Bool,now:Double)->Double {
        guard let s=sample(seat:seat,host:host,now:now)else{return 0}
        return now-s.priorAt<Self.freshMs ? s.motion:s.ms
    }
    mutating func clear(){samples.removeAll(keepingCapacity:true);heard.removeAll(keepingCapacity:true);sent=Array(repeating:nil,count:Self.windowSize);next=0;foregroundAt = -.infinity}
}
