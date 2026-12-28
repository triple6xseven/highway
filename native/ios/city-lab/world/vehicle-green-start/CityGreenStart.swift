import Foundation

/// The original local standing-launch reward from city/signals.js, pinned
/// to the same City source as the authenticated physical archive. Static
/// junction identities are neither render assets nor collider placements.
enum CityGreenStartError:Error,Equatable {case unsupportedScope,invalidInput,invalidClock}
enum CityGreenSignal:Int {case red=6,amber=7,green=8}
struct CityGreenJunction:Equatable {
    let x,z:Int
    let delay:Double
    var key:Int{x*4096+z}
}
struct CityGreenStartInput:Decodable,Equatable {
    let x,z,azimuth,v:Double
    let reverse,airborne:Bool
    let boost,brake,tank:Double
    let empty:Bool
}
/// Only a freshly constructed local session and its succeeding candidates
/// own this value. Cleared stop does NOT mean cleared arm/warp/at; the JS
/// source intentionally preserves that history, including after a reward.
struct CityGreenStartHistory:Equatable {
    fileprivate(set) var clock=0.0,count=0,stop:Int?=nil,armed=false,until=0.0
    fileprivate(set) var warp:Int?=nil,across:Bool?=nil,at:Double?=nil
    init(){} // No synthesized memberwise history/restore constructor.
}
struct CityGreenStartReceipt:Equatable {
    let history:CityGreenStartHistory
    let tank:Double,empty:Bool
}

/// Pure fixed-step game reward. Never acquires a terrain or renderer owner,
/// mutates drivetrain, or submits score. Fresh local stock only; travel,
/// prototype, events, arena, daily and network play are not authorized by
/// this component. The live session supplies the original immutable warp
/// identity (0 for constructor Orbital, 1 for explicit source-travel test).
struct CityGreenStartKernel {
    static let sourceRevision="9c9b6057e748332cb172de3b7a96a4158debb9c6"
    static let sourceTree="b6ee798ba74c022ec92094864d083bbe56fb7cd1"
    static let dt=1.0/120.0,period=18.6
    // Actual ordered intersections, including the ten source shopping
    // streets. The standalone source oracle verifies every binary64 delay.
    // Possession of this static table grants NO extra tile admission.
    static let junctions:[CityGreenJunction] = [
        .init(x:-360,z:-600,delay:2.1),.init(x:-360,z:120,delay:2.1),.init(x:-360,z:840,delay:2.1),
        .init(x:-240,z:-480,delay:8.2),.init(x:-240,z:240,delay:8.2),.init(x:-240,z:960,delay:8.2),
        .init(x:-120,z:-840,delay:12.1),.init(x:-120,z:-120,delay:12.1),.init(x:-120,z:600,delay:12.1),
        .init(x:240,z:-720,delay:1.3),.init(x:240,z:0,delay:1.3),.init(x:240,z:720,delay:1.3),
        .init(x:0,z:120,delay:7.910867117810995),.init(x:0,z:-240,delay:17.172530922386798),
        .init(x:120,z:0,delay:13.564781989809127),.init(x:120,z:240,delay:5.515955984545872),
        .init(x:360,z:-360,delay:9.10225425073877),.init(x:480,z:-120,delay:2.9676034138072285),
        .init(x:480,z:120,delay:4.558088939683512),.init(x:720,z:-600,delay:3.2460630983579906),
        .init(x:840,z:-840,delay:14.02911874470301),.init(x:960,z:240,delay:9.116177879367024)
    ]
    private static let byKey=Dictionary(uniqueKeysWithValues:junctions.map{($0.key,$0)})
    private let trig:PassReferenceTrig
    private let warp:Int
    init(scope:CityVehicleSupportScope = .stockZxcSportClear,referenceTrig:PassReferenceTrig,warp:Int)throws{
        guard scope == .stockZxcSportClear,referenceTrig == .node24LinuxX64,(0...1).contains(warp) else{throw CityGreenStartError.unsupportedScope}
        trig=referenceTrig;self.warp=warp
    }
    /// City.travel increments the original warp identity but does not
    /// rewrite GreenStart.stop/armed/at/until/count. Preserve that ledger;
    /// only the explicitly authorized live Recover owner advances this
    /// immutable kernel identity. The next tryAt sees the changed warp.
    private init(trig:PassReferenceTrig,warp:Int){self.trig=trig;self.warp=warp}
    var sourceWarp:Int{warp}
    func advancingRecoveryWarp()throws->CityGreenStartKernel{
        guard warp<Int.max else{throw CityGreenStartError.invalidClock}
        return .init(trig:trig,warp:warp+1)
    }
    static func signalAt(_ time:Double,delay:Double,across:Bool)->CityGreenSignal{
        let t=time-delay,phase=t-period*floor(t/period)
        if across{return phase<12.15 ? .red:phase<16.42 ? .green:phase<17.86 ? .amber:.red}
        return phase<9.78 ? .green:phase<11.38 ? .amber:.red
    }
    /// JS Math.round ties toward +infinity, not Swift's away-from-zero.
    /// The subtraction avoids rounding a just-below-half value upwards.
    private static func sourceRound(_ x:Double)->Double{
        let a=floor(x);return x-a<0.5 ? a:a+1
    }
    func candidate(_ p:CityGreenStartInput,history old:CityGreenStartHistory,clock now:Double,dt:Double=CityGreenStartKernel.dt)throws->CityGreenStartReceipt{
        guard dt==Self.dt,now.isFinite,now>old.clock,now==old.clock+dt else{throw CityGreenStartError.invalidClock}
        guard p.x.isFinite,p.z.isFinite,(-1080..<1080).contains(p.x),(-1080..<1080).contains(p.z),
              CityTileGrid.qualifiedWestIDs.contains(try CityTileGrid.owner(p.x,p.z)),
              p.azimuth.isFinite,(-Double.pi...Double.pi).contains(p.azimuth),p.v.isFinite,(0...200).contains(p.v),
              [p.boost,p.brake,p.tank].allSatisfy({$0.isFinite&&(0...1).contains($0)})else{throw CityGreenStartError.invalidInput}
        var next=old
        next.clock=now
        func result()->CityGreenStartReceipt{.init(history:next,tank:p.tank,empty:p.empty)}
        if now<next.until{return result()}
        // All other original source exclusion modes are impossible on
        // this authorized fresh stock, bare local, no-event lane.
        if p.v>5 || p.reverse || p.airborne || p.tank>0.996{
            next.stop=nil;return result()
        }
        let xx=Self.sourceRound(p.x/120)*120,zz=Self.sourceRound(p.z/120)*120
        guard let site=Self.byKey[Int(xx)*4096+Int(zz)]else{
            next.stop=nil;return result()
        }
        let dx=xx-p.x,dz=zz-p.z,s=trig.sin(p.azimuth),c=trig.cos(p.azimuth)
        let across=abs(dx)>abs(dz),ahead=across ? dx*s:-dz*c,side=across ? -dz*s:-dx*c
        if ahead<12 || ahead>25 || side>10 || side < -1 || max(abs(s),abs(c))<0.952{
            next.stop=nil;return result()
        }
        let state=Self.signalAt(now,delay:site.delay,across:across)
        if next.stop != site.key || next.warp != warp || next.across != across{
            if state != .red || p.v>0.48{return result()}
            next.stop=site.key;next.warp=warp;next.across=across;next.armed=false;next.at=now
            return result()
        }
        // A nonnil same-identity stop is created only by the red acquire
        // branch above. Reject impossible invented histories, not recover
        // them by fabricating a stopped timestamp.
        guard let at=next.at else{throw CityGreenStartError.invalidInput}
        if !next.armed{
            if state != .red || p.v>0.81{next.stop=nil;return result()}
            if now-at>0.34{next.armed=true}
            return result()
        }
        if state == .red{
            if p.v>0.81 || p.boost>0.35{next.stop=nil}
            return result()
        }
        next.stop=nil
        if state != .green{return result()}
        let phase=now-site.delay-(across ? 12.15:0),since=phase-Self.period*floor(phase/Self.period)
        if since>0.77{return result()}
        if p.boost>0.31 && p.brake<0.28{
            guard next.count<Int.max else{throw CityGreenStartError.invalidClock}
            next.count+=1;next.until=now+3.5
            return .init(history:next,tank:min(1,p.tank+0.16),empty:false)
        }
        next.stop=site.key
        return result()
    }
}
