import Foundation

enum SoloHighwayMove:String,CaseIterable{
    case jump="Jump",airPass="Air pass",nearMiss="Near miss",cleanPass="Clean pass",prism="Prism",sweep="Prism sweep"
}
struct SoloHighwayPrismTank:Equatable {
    var fill:Double
    var empty:Bool
}

/// Limited source score/collect state. The real contact/physics owner must
/// qualify any Jump/Near miss/Clean pass/Air pass event; no inference from a
/// displayed car, no checkpoint migration and no external board/score writes.
struct SoloHighwayAwards {
    private(set) var score=0,lastAward=0,combo=0,bestCombo=0
    private(set) var comboTime=0.0,multiplier=1,prisms=0,triples=0,collectedInSet=0
    private(set) var lastMove=""
    mutating func stepClock(dt:Double=SoloHighwayTraffic.stepSeconds)throws{
        guard dt==SoloHighwayTraffic.stepSeconds else{throw SoloHighwayFailure.invalidTick}
        comboTime=max(0,comboTime-dt)
        if comboTime==0{combo=0;multiplier=1}
    }
    mutating func resetCombo(){combo=0;comboTime=0;multiplier=1;collectedInSet=0}
    /// Supports the source award formulas; owner initiates exact events.
    mutating func note(_ move:SoloHighwayMove,flightSeconds:Double=0,station s:Double,replayedTo:Double?=nil)throws{
        guard s.isFinite,(0...4_000_000).contains(s),flightSeconds.isFinite,(0...100).contains(flightSeconds),
              replayedTo.map({$0.isFinite&&(0...4_000_000).contains($0)}) ?? true
        else{throw SoloHighwayFailure.invalidSample}
        if let replayedTo,s<=replayedTo{return}
        let base:Double
        switch move{
        case .jump:base=125+min(100,75*flightSeconds)
        case .airPass:base=260
        case .nearMiss:base=180
        case .cleanPass:base=45
        case .prism:base=80
        case .sweep:base=450
        }
        // No integer overflow even if an external owner misuses repeated
        // notifications: sessions can bound their score separately.
        guard combo<Int.max-1,score<=Int.max-2250 else{throw SoloHighwayFailure.rangeExhausted}
        lastMove=move.rawValue;combo+=1;bestCombo=max(bestCombo,combo)
        comboTime=5;multiplier=min(5,1+(combo-1)/3)
        lastAward=Int(floor(base*Double(multiplier)+0.5));score+=lastAward
    }
    /// Exact collectible station/lane, bonus and dry-Nitro latch semantics.
    /// Invulnerability and tank are supplied by the actual player owner.
    @discardableResult
    mutating func collect(seed:UInt32,start:Double,station s:Double,x:Double,invulnerable:Bool,
                          tank:inout SoloHighwayPrismTank,replayedTo:Double?=nil)throws->Bool{
        guard start.isFinite,s.isFinite,(0...4_000_000).contains(start),s>=start,s<=4_000_000,s-start<=1.5,
              x.isFinite,abs(x)<=24,tank.fill.isFinite,(0...1).contains(tank.fill),
              replayedTo.map({$0.isFinite&&(0...4_000_000).contains($0)}) ?? true
        else{throw SoloHighwayFailure.invalidSample}
        if let replayedTo,start<replayedTo{return false}
        let base=3*Int(floor((s-212)/415))
        if base<0{return false}
        for i in base..<base+3{
            let at=try SoloHighwayRoute.prismStation(i)
            if start>=at||s<at{continue}
            // A missed first prism dashes the previous set before refusing.
            if i==base{collectedInSet=0}
            if invulnerable{return false}
            let lane=try SoloHighwayRoute.prismLane(seed:seed,index:i)
            if abs(x-lane)>1.55{return false}
            // Prepare the award before altering externally owned tank.
            guard prisms<Int.max,triples<Int.max,collectedInSet<Int.max else{throw SoloHighwayFailure.rangeExhausted}
            var next=self;next.prisms+=1;next.collectedInSet+=1
            let triple=next.collectedInSet==3
            if triple{next.triples+=1}
            try next.note(triple ? .sweep:.prism,station:s,replayedTo:replayedTo)
            self=next;tank.fill=min(1,tank.fill+(triple ? 0.4:0.12));tank.empty=false
            return true
        }
        return false
    }
}
