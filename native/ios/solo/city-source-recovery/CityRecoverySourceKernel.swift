import Foundation

/// Value-only original City recovery geometry. It has no archive, cache,
/// session, travel, mutation, multiplayer admission or floor solver.
/// The caller must own every floor/street/solid query at the same live epoch.
/// In particular, a missing competitive query throws, never becomes 'unsafe'
/// and silently selects a different destination.
struct CityRecoverySourceKernel {
    enum Failure:Error,Equatable {case invalidInput}
    struct Point:Equatable,Decodable {
        let x,z,azimuth:Double
        let s:Double?
    }
    struct Last:Equatable,Decodable{let point:Point,ridge:Bool}
    struct Selection:Equatable{let point:Point,checked:Int}
    struct Floor:Equatable {
        let y:Double,ramp:Bool,structure:Bool
    }
    struct Ramp:Equatable,Decodable {
        let name:String
        let x,z,w,d,h,base:Double
        let dir:Int
        // Conservative sealed-domain negative proof. Closed bounds are
        // deliberately stronger than original strict stop prefilters.
        var xBounds:ClosedRange<Double>{(x-w*0.5-2.7)...(x+w*0.5+2.7)}
        var zBounds:ClosedRange<Double>{
            let a=z+Double(dir)*(-0.07-2.7),b=z+Double(dir)*(d+2.7)
            return min(a,b)...max(a,b)
        }
    }
    // Extracted from original pinned atlas.js ramps AFTER source elevation
    // is added, filtering Lift exactly as ramp-walls.js does. No speculative
    // slab or ramp deck support. Source-golden runner verifies these values.
    static let ramps:[Ramp]=[
        .init(name:"Skyglass",x:480,z:54,w:15,d:34,h:5.35,base:0,dir:1),
        .init(name:"Roofline",x:600,z:54,w:15,d:39,h:5.08,base:0,dir:1),
        .init(name:"Sunrise",x:6,z:-58,w:8,d:33,h:5.7,base:0,dir:-1),
        .init(name:"Long jump",x:0,z:434,w:20,d:38,h:6.7,base:0,dir:1),
        .init(name:"Moonshot",x:-480,z:293,w:15,d:23,h:4,base:0,dir:1)
    ]
    static let lip=0.07,margin=2.7,block=120.0,district=480.0,world=2160.0,half=1080.0
    private static func check(_ x:Double,_ z:Double)throws{
        guard x.isFinite,z.isFinite,abs(x)<=10_000_000,abs(z)<=10_000_000 else{throw Failure.invalidInput}
    }
    private static func checkPoint(_ p:Point)throws{
        try check(p.x,p.z)
        guard p.azimuth.isFinite,(-Double.pi...Double.pi).contains(p.azimuth),p.s.map({$0.isFinite&&(0...10_000_000).contains($0)}) ?? true else{throw Failure.invalidInput}
    }
    static func wrap(_ x:Double)->Double{x-world*floor((x+half)/world)}
    static func sourceRound(_ x:Double)->Double{
        let a=floor(x),r=x-a<0.5 ? a:a+1
        return r==0 && x.sign == .minus ? -0.0:r
    }
    // Same separately rounded bounded V8 two-value Math.hypot adaptation
    // as existing CityCheckpointKernel (V8-LICENSE.txt).
    static func norm(_ x:Double,_ z:Double)->Double{
        let m=max(abs(x),abs(z));if m==0{return 0}
        let a=abs(x)/m,b=abs(z)/m
        return sqrt(a*a+b*b)*m
    }
    static func rampBlocksStop(_ x:Double,_ z:Double,_ y:Double)throws->Bool{
        try check(x,z);guard y.isFinite else{throw Failure.invalidInput}
        for r in ramps{
            if abs(x-r.x)>=r.w*0.5+margin || y+1.35<=r.base{continue}
            // Source stop filter uses this non-wrapped z separation, not
            // rampLevel's wrapped z; preserve its strict outward bounds.
            let s=Double(r.dir)*(z-r.z)
            if s<=(-lip-margin) || s>=r.d+margin{continue}
            let h=(y+0.035-r.base)/r.h
            let run:Double
            if h>=1{run = -lip}
            else{
                let t=h>0 ? (sqrt(0.14*0.14+4*0.86*h)-0.14)/(2*0.86):0
                run=r.d*(1-min(1,max(0,t)))
            }
            if run > -lip && s<run+margin{return true}
        }
        return false
    }
    /// Original ordered source safety: floorAt(elevation), then terrain
    /// kind, street<=8, original occupied-solid radius/height, ramp skirt.
    /// Occupancy closure is still the actual local owner; no peers admitted.
    static func eligible(_ x:Double,_ z:Double,
                         floor:(Double,Double)throws->Floor,
                         street:(Double,Double)throws->Double,
                         insideSolid:(Double,Double,Double)throws->Bool)throws->Bool{
        try check(x,z)
        let h=try floor(x,z)
        guard h.y.isFinite else{throw Failure.invalidInput}
        if h.ramp || h.structure{return false}
        let d=try street(x,z);guard d.isFinite,d>=0 else{throw Failure.invalidInput}
        if d>8{return false}
        if try insideSolid(x,h.y+0.7,z){return false}
        return try !rampBlocksStop(x,z,h.y)
    }
    /// Full original geometry and ordering: cached point (strict 88m),
    /// rounded vertical unless Lyra, real Lyra centreline/tangent then
    /// horizontal; every strict improvement alone queries safety. The
    /// caller's authenticated 720-source-word hairpin sampler stays the
    /// single geometry owner. No raw target authorizes actual Recover.
    static func select(_ p:Point,last:Last?,referenceTrig:PassReferenceTrig,
                       hairpin:(Double)throws->Double,safe:(Double,Double)throws->Bool)throws->Selection?{
        guard referenceTrig == .node24LinuxX64 else{throw Failure.invalidInput}
        try checkPoint(p)
        var checked=0
        func checkSafety(_ x:Double,_ z:Double)throws->Bool{checked+=1;return try safe(x,z)}
        if let last,!last.ridge{
            try checkPoint(last.point)
            if norm(wrap(p.x-last.point.x),wrap(p.z-last.point.z))<88,try checkSafety(last.point.x,last.point.z){
                return .init(point:last.point,checked:checked)
            }
        }
        let horizontal=sourceRound(p.z/block)*block,vertical=sourceRound(p.x/block)*block
        let north=referenceTrig.cos(p.azimuth)>=0 ? 0.0:Double.pi
        let east=referenceTrig.sin(p.azimuth)<0 ? -Double.pi/2:Double.pi/2
        var best:Point?,cost=Double.infinity
        func consider(_ x:Double,_ z:Double,_ dir:Double)throws{
            guard x.isFinite,z.isFinite,dir.isFinite else{throw Failure.invalidInput}
            let d=norm(wrap(x-p.x),wrap(z-p.z))+3*(1-referenceTrig.cos(p.azimuth-dir))
            if d<cost,try checkSafety(x,z){cost=d;best = .init(x:x,z:z,azimuth:dir,s:nil)}
        }
        for delta in [0.0,-9,9,-21,21,-36,36,-55,55]{
            let z=wrap(p.z+delta)
            if vertical != -district{try consider(wrap(vertical),z,north)}
            if abs(vertical+district)<=block{
                let x = -district + (try hairpin(z))
                let tangent=referenceTrig.atan2(try hairpin(z-1.5)-hairpin(z+1.5),3)
                let dir=referenceTrig.cos(p.azimuth-tangent)<0 ? referenceTrig.atan2(referenceTrig.sin(tangent+Double.pi),referenceTrig.cos(tangent+Double.pi)):tangent
                try consider(x,z,dir)
            }
            try consider(wrap(p.x+delta),wrap(horizontal),east)
        }
        return best.map{.init(point:$0,checked:checked)}
    }
}
