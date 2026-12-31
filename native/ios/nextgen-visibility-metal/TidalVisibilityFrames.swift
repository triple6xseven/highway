import Foundation

/// Take committed camera/vehicle frames from the three already qualified
/// continuous Sport routes, not a new simulated/replayed rendering path.
enum TidalVisibilityFrames {
    struct Witness {
        let route,section:String
        let distance,speed:Double
        let frame:TidalLiveFrame
    }
    enum Failure:Error {case camera,coverage,range}
    @MainActor static func collect(prepared:TidalPreparedDistrict,width:Int,height:Int,
                                  contactSupport:ZxcNativeContactSupport?)throws->[Witness] {
        var result=[Witness]();result.reserveCapacity(80)
        for route in TidalRouteChecks.routes {
            var presentation=TidalLivePresentation(), lastSection="", nextDistance=0.0
            var hits=[TidalObstacleField.Hit]();hits.reserveCapacity(16)
            _ = try TidalRouteChecks.run(route,cruise:13,corner:6,prepared:prepared) { drive in
                let s=drive.snapshot,r=drive.revision
                let sectionChange=s.section != lastSection, capture=sectionChange || s.distance>=nextDistance
                // Preserve genuine follow-camera damping at 30 Hz between
                // selected captures and sample exact transition ticks as well.
                if !capture && s.ticks%4 != 0{return}
                try drive.withFrame(drive.lease,tick:s.ticks,revision:r){_,snap in
                    guard let f=presentation.sample(snap,revision:r,width:width,height:height,
                        clearFraction:{from,to in prepared.cameraClearFraction(from:from,to:to,hits:&hits)},
                        contactSupport:contactSupport) else{throw Failure.camera}
                    if capture{
                        result.append(.init(route:route.id,section:s.section,distance:s.distance,speed:s.speed,frame:f))
                        lastSection=s.section;nextDistance=s.distance+75
                        guard result.count<=128 else{throw Failure.range}
                    }
                }
            }
        }
        let roads=Set(result.map(\.section).filter{$0.hasPrefix("road.")})
        let required=Set(TidalRouteChecks.routes.flatMap(\.roads).map{"road."+($0)})
        guard roads==required,result.contains(where:{$0.speed>=10}),
              result.contains(where:{$0.section.hasPrefix("junction.")}),
              result.allSatisfy({$0.frame.tick>=0 && $0.frame.revision>=UInt64($0.frame.tick)}) else{throw Failure.coverage}
        print("TIDAL_VISIBILITY_ROUTE_FRAMES count=\(result.count) roads=\(roads.count) routes=3 actualCommitted=true")
        return result
    }
}
