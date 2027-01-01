import Foundation

/// Pure token ledger used verbatim by actual Apple probe ring. Actual GPU
/// terminal callback (not encoding, commit, time elapsed or CPU frame) is
/// the only release for a submitted lease. No product context.
struct ShoalProbeRingLedger {
    struct Lease:Equatable {
        fileprivate let owner:UUID,generation:UInt64
        let slot,count:Int
        var generationID:UInt64{generation}
    }
    enum Phase:Equatable {case reserved,encoded,submitted(UUID)}
    private struct Slot {var lease:Lease?;var phase:Phase?}
    static let capacity=160,rowBytes=64,slotBytes=capacity*rowBytes,slots=3
    private let owner=UUID()
    private var slots=[Slot](repeating:.init(lease:nil,phase:nil),count:Self.slots)
    private var generation:UInt64=0,next=0
    var occupied:Int{slots.reduce(0){$0+($1.lease==nil ? 0:1)}}
    private func exact(_ l:Lease)->Bool{l.owner==owner&&slots.indices.contains(l.slot)&&slots[l.slot].lease==l}
    mutating func reserve(count:Int,byteCount:Int)->Lease?{
        guard (1...Self.capacity).contains(count),byteCount==count*Self.rowBytes,generation<UInt64.max else{return nil}
        for n in 0..<Self.slots{
            let at=(next+n)%Self.slots
            if slots[at].lease==nil{
                generation+=1;next=(at+1)%Self.slots
                let l=Lease(owner:owner,generation:generation,slot:at,count:count)
                slots[at] = .init(lease:l,phase:.reserved);return l
            }
        }
        return nil
    }
    func offset(_ l:Lease,phase:Phase)->Int?{exact(l)&&slots[l.slot].phase==phase ? l.slot*Self.slotBytes:nil}
    mutating func encode(_ l:Lease)->Int?{
        guard let off=offset(l,phase:.reserved)else{return nil}
        slots[l.slot].phase = .encoded;return off
    }
    mutating func submit(_ l:Lease,command:UUID)->Bool{
        guard exact(l),slots[l.slot].phase == .encoded else{return false}
        slots[l.slot].phase = .submitted(command);return true
    }
    mutating func cancelUnused(_ l:Lease)->Bool{
        guard exact(l),slots[l.slot].phase == .reserved else{return false}
        slots[l.slot] = .init(lease:nil,phase:nil);return true
    }
    mutating func complete(_ l:Lease,command:UUID,terminal:Bool)->Bool{
        guard terminal,exact(l),slots[l.slot].phase == .submitted(command)else{return false}
        slots[l.slot] = .init(lease:nil,phase:nil);return true
    }
}
enum ShoalProbeLedgerChecks {
    static func run()throws->Int{
        var r=ShoalProbeRingLedger(),foreign=ShoalProbeRingLedger(),denials=0
        for (c,b) in [(0,0),(161,10304),(65,4096),(1,65)]{try need(r.reserve(count:c,byteCount:b)==nil,"overflow/malformed reserve refused");denials+=1}
        let a=try nonnil(r.reserve(count:65,byteCount:4160),"Eco65 full prefix"),b=try nonnil(r.reserve(count:65,byteCount:4160),"second Eco65"),c=try nonnil(r.reserve(count:120,byteCount:7680),"High120 full prefix")
        let f=try nonnil(foreign.reserve(count:65,byteCount:4160),"foreign source")
        try need(r.occupied==3&&Set([a.slot,b.slot,c.slot]).count==3,"distinct source slots")
        try need(r.reserve(count:1,byteCount:64)==nil,"full ring refused");denials+=1
        try need(r.encode(f)==nil && !r.cancelUnused(f),"foreign ring refused");denials+=2
        let command=UUID(),bad=UUID()
        try need(r.encode(a)==a.slot*ShoalProbeRingLedger.slotBytes,"source encode exact offset")
        try need(r.encode(a)==nil && !r.cancelUnused(a),"encoded duplicate/cancel refused");denials+=2
        try need(r.submit(a,command:command),"submit actual-owned token")
        try need(!r.submit(a,command:bad) && !r.cancelUnused(a),"submitted duplicate/cancel refused");denials+=2
        try need(!r.complete(a,command:command,terminal:false) && !r.complete(a,command:bad,terminal:true),"nonterminal or foreign completion refused");denials+=2
        try need(r.occupied==3&&r.reserve(count:1,byteCount:64)==nil,"submission does not recycle");denials+=1
        try need(r.complete(a,command:command,terminal:true),"exact terminal release")
        let d=try nonnil(r.reserve(count:65,byteCount:4160),"reuse after true terminal")
        try need(d.slot==a.slot&&d != a,"new generation")
        try need(r.encode(a)==nil && !r.complete(a,command:command,terminal:true) && !r.cancelUnused(a),"old generation denied");denials+=3
        try need(r.cancelUnused(b)&&r.cancelUnused(c)&&r.cancelUnused(d)&&r.occupied==0,"reserved cancel frees only exact unused lease")
        return denials
    }
}
