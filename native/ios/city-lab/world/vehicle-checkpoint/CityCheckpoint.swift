import Foundation

/// Local source-only safe-point acquisition and selection, NOT a travel,
/// warp, vehicle-reset, checkpoint persistence or online authority.
enum CityCheckpointError:Error,Equatable {case unsupportedScope,disabled,invalidCandidate,invalidClock,missingTerrain}
struct CityRecoveryPoint:Equatable {
    let x,z,azimuth:Double
    // Original cached checkpoint carries odometer s; a fallback does not.
    let s:Double?
}
struct CityCheckpointHistory:Equatable {
    fileprivate(set) var clock=0.0
    fileprivate(set) var point:CityRecoveryPoint?=nil
    init(){} // No caller-supplied restoration history.
}
struct CityRecoverySelection:Equatable {
    let point:CityRecoveryPoint
    let checked:Int
}
struct CityRecoveryRampExtent:Equatable {
    let name:String
    let x,z,w,d:Double
    let dir:Int
    // Original ramp-walls.js rampBlocksStop has these strict prefilter
    // extents. Proving their full expanded rectangle is disjoint is
    // sufficient to rule out the taper calculation at ALL altitudes.
    fileprivate var xBounds:ClosedRange<Double>{(x-w*0.5-2.7)...(x+w*0.5+2.7)}
    fileprivate var zBounds:ClosedRange<Double>{
        let a=z+Double(dir)*(-0.07-2.7),b=z+Double(dir)*(d+2.7)
        return min(a,b)...max(a,b)
    }
}

/// Actual source City.drive travel seed, post-WheelContact acquisition and
/// ordered recoveryPoint search. The six authenticated physical tiles do
/// not intersect any of the five source ground-ramp stop extents or the
/// Lyra hairpin. Every floor and occupancy read is forwarded through the
/// existing single live vehicle support/contact/cache owner.
@MainActor
struct CityCheckpointKernel {
    static let sourceRevision="9c9b6057e748332cb172de3b7a96a4158debb9c6"
    static let sourceTree="b6ee798ba74c022ec92094864d083bbe56fb7cd1"
    static let dt=1.0/120.0
    static let ramps:[CityRecoveryRampExtent]=[
        .init(name:"Skyglass",x:480,z:54,w:15,d:34,dir:1),
        .init(name:"Roofline",x:600,z:54,w:15,d:39,dir:1),
        .init(name:"Sunrise",x:6,z:-58,w:8,d:33,dir:-1),
        .init(name:"Long jump",x:0,z:434,w:20,d:38,dir:1),
        .init(name:"Moonshot",x:-480,z:293,w:15,d:23,dir:1)
    ]
    private let trig:PassReferenceTrig
    init(archive:CityTileArchive,scope:CityVehicleSupportScope = .stockZxcSportClear,referenceTrig:PassReferenceTrig)throws{
        guard archive.scope == .qualifiedWest,archive.tileIDs==CityTileGrid.qualifiedWestIDs,
              scope == .stockZxcSportClear,referenceTrig == .node24LinuxX64 else{throw CityCheckpointError.unsupportedScope}
        // Prove the exact sealed terrain domain, not only the current
        // four resident chunks. A future wider archive cannot silently
        // inherit this negative ramp/hairpin proof.
        for id in archive.tileIDs{
            let (x,z)=CityTileGrid.origin(id)
            let xs=x...(x+CityTileGrid.block),zs=z...(z+CityTileGrid.block)
            guard (-240...120).contains(xs.lowerBound),(-240...120).contains(xs.upperBound),
                  (0...240).contains(zs.lowerBound),(0...240).contains(zs.upperBound),
                  Self.ramps.allSatisfy({!xs.overlaps($0.xBounds) || !zs.overlaps($0.zBounds)}) else{throw CityCheckpointError.unsupportedScope}
        }
        trig=referenceTrig
    }
    private func liveCenter(_ x:Double,_ z:Double,window:CityTileWindow)throws{
        guard x.isFinite,z.isFinite,(-240..<120).contains(x),(0..<240).contains(z) else{throw CityCheckpointError.invalidCandidate}
        _=try window.tile(CityTileGrid.owner(x,z))
    }
    private func validPose(_ p:CitySupportVehicleBody)throws{
        guard p.azimuth.isFinite,(-Double.pi...Double.pi).contains(p.azimuth),p.altitude.isFinite,(-100...500).contains(p.altitude),
              p.v.isFinite,(0...200).contains(p.v) else{throw CityCheckpointError.invalidCandidate}
    }
    // Same finite two-argument V8 norm already used by the City motion
    // bridge; this exact scaling/order preserves the strict 88m and cost
    // comparisons. Copyright 2019 V8 project authors; V8-LICENSE.txt in
    // core/physics/math, as with the existing City reference solver.
    private func norm(_ x:Double,_ z:Double)->Double{
        let m=max(abs(x),abs(z));if m==0{return 0}
        let a=abs(x)/m,b=abs(z)/m
        return sqrt(a*a+b*b)*m
    }
    private func sourceRound(_ x:Double)->Double{
        let a=floor(x),r=x-a<0.5 ? a:a+1
        return r==0 && x.sign == .minus ? -0.0:r
    }
    /// Constructor-default Orbital has no destination; explicit original
    /// travel seeds the point on terrain at street<8, WITHOUT a solid
    /// safety check. Recovery must revalidate even that seeded point.
    func initial(_ p:CitySupportVehicleBody,ground:CityFloorSupport,explicitTravel:Bool,window:CityTileWindow)throws->CityCheckpointHistory{
        try validPose(p);try liveCenter(p.x,p.z,window:window)
        var history=CityCheckpointHistory()
        if explicitTravel,ground.kind == .terrain,try window.streetDistance(x:p.x,z:p.z)<8{
            history.point = .init(x:p.x,z:p.z,azimuth:p.azimuth,s:0)
        }
        return history
    }
    /// Called after actual WheelContact with the source-selected next floor
    /// and actual post-wall impact. No resampling the corrected ground,
    /// no post-traffic/street input; no mutable query cache or actual warp.
    func acquire(_ p:CitySupportVehicleBody,ground:CityFloorSupport,station:Double,impact:Double,history old:CityCheckpointHistory,
                 clock:Double,window:CityTileWindow,insideSolid:(Double,Double,Double)throws->Bool)throws->CityCheckpointHistory{
        try validPose(p);try liveCenter(p.x,p.z,window:window)
        guard clock.isFinite,clock>old.clock,clock==old.clock+Self.dt else{throw CityCheckpointError.invalidClock}
        guard station.isFinite,(0...10_000_000).contains(station),impact.isFinite,impact>=0 else{throw CityCheckpointError.invalidCandidate}
        var next=old;next.clock=clock
        if let previous=old.point?.s,station<previous{throw CityCheckpointError.invalidCandidate}
        guard !p.airborne,ground.kind == .terrain,p.v>6,impact==0,
              old.point.map({station-($0.s ?? station)>24}) ?? true,
              try window.streetDistance(x:p.x,z:p.z)<8,
              try !insideSolid(p.x,p.altitude+0.7,p.z) else{return next}
        // Original rampBlocksStop is exactly false for this entire sealed
        // scope by the expanded-rectangle proof above.
        next.point = .init(x:p.x,z:p.z,azimuth:p.azimuth,s:station)
        return next
    }
    /// Actual City.travel reseeds its checkpoint at the selected target
    /// and CURRENT odometer, not the older cached checkpoint's odometer.
    /// There is no clock step, new cache or external restore initializer.
    func afterRecover(_ point:CityRecoveryPoint,ground:CityFloorSupport,station:Double,history old:CityCheckpointHistory,
                      clock:Double,window:CityTileWindow)throws->CityCheckpointHistory{
        try liveCenter(point.x,point.z,window:window)
        guard clock==old.clock,station.isFinite,(0...10_000_000).contains(station),
              point.azimuth.isFinite,(-Double.pi...Double.pi).contains(point.azimuth),
              ground.kind == .terrain else{throw CityCheckpointError.invalidCandidate}
        var next=old;next.point=nil
        if try window.streetDistance(x:point.x,z:point.z)<8{
            next.point = .init(x:point.x,z:point.z,azimuth:point.azimuth,s:station)
        }
        return next
    }
    /// Source recoveryPoint's current pose / cached point / ordered search.
    /// Strict < cost (no equal-cost replacement), lazy safety evaluation
    /// and true JS sign/rounding. Missing competitive terrain refuses the
    /// entire selection, even if a different nearby candidate is known.
    func select(_ p:CitySupportVehicleBody,history:CityCheckpointHistory,window:CityTileWindow,
                floor:(Double,Double)throws->CityFloorSupport,
                insideSolid:(Double,Double,Double)throws->Bool)throws->CityRecoverySelection?{
        try validPose(p)
        guard !p.airborne else{throw CityCheckpointError.unsupportedScope}
        try liveCenter(p.x,p.z,window:window)
        var checked=0
        func safe(_ x:Double,_ z:Double)throws->Bool{
            checked+=1
            // floorAt(source elevation) runs before the source street /
            // exact margin test. Use the same real gradient samples, not
            // a flat height, even though recovery reads only height/type.
            let h=try floor(x,z)
            guard h.kind == .terrain,try window.streetDistance(x:x,z:z)<=8,
                  try !insideSolid(x,h.y+0.7,z) else{return false}
            // Actual ramp blocks are disjoint; no online peers or events.
            return true
        }
        if let last=history.point,
           norm(CityTileGrid.wrap(p.x-last.x),CityTileGrid.wrap(p.z-last.z))<88,
           try safe(last.x,last.z){return .init(point:last,checked:checked)}
        let horizontal=sourceRound(p.z/120)*120,vertical=sourceRound(p.x/120)*120
        // All certified current x in [-240,120) imply rounded vertical
        // in [-240,120], so the original vertical!==-480 branch is true
        // and abs(vertical+480)<=120 hairpin branch is false.
        guard vertical != -480,abs(vertical+480)>120 else{throw CityCheckpointError.unsupportedScope}
        let north=trig.cos(p.azimuth)>=0 ? 0.0:Double.pi
        let east=trig.sin(p.azimuth)<0 ? -Double.pi/2:Double.pi/2
        var best:CityRecoveryPoint?,cost=Double.infinity
        func consider(_ x:Double,_ z:Double,_ dir:Double)throws{
            let d=norm(CityTileGrid.wrap(x-p.x),CityTileGrid.wrap(z-p.z))+3*(1-trig.cos(p.azimuth-dir))
            if d<cost,try safe(x,z){
                cost=d;best = .init(x:x,z:z,azimuth:dir,s:nil)
            }
        }
        for delta in [0.0,-9,9,-21,21,-36,36,-55,55]{
            let z=CityTileGrid.wrap(p.z+delta)
            try consider(CityTileGrid.wrap(vertical),z,north)
            try consider(CityTileGrid.wrap(p.x+delta),CityTileGrid.wrap(horizontal),east)
        }
        return best.map{.init(point:$0,checked:checked)}
    }
}
