import Foundation

/// One bounded observation of the last actual failed drive batch. It is
/// emitted only on the already-existing explicit Copy log action. It cannot
/// mint a pose, grant an owner, bypass contact, or restart a run.
struct CityRouteStopEvidence:Encodable,Equatable {
    enum Stage:String,Encodable {case admission,physics,clock,input,unavailableRun}
    struct Footprint:Encodable,Equatable {
        let owner:Int?
        let resident,required,missing:[Int]
        let representable:Bool
        init(owner:Int?,resident:[Int],required:[Int],missing:[Int],representable:Bool) {
            func safe(_ a:[Int])->[Int] {Array(Set(a.filter{(0..<324).contains($0)})).sorted().prefix(4).map{$0}}
            self.owner=owner.flatMap{(0..<324).contains($0) ? $0:nil}
            self.resident=safe(resident);self.required=safe(required);self.missing=safe(missing)
            self.representable=representable && self.owner != nil && resident.count==self.resident.count && required.count==self.required.count && missing.count==self.missing.count && self.missing.allSatisfy(self.required.contains) && self.resident.count<=4 && self.required.count<=4 && self.missing.count<=4
        }
    }
    let schema="city-route-stop-v1"
    let stage:Stage,cause:String,phase:String
    let committedTick,due,committed,discarded:Int
    let x,z,altitude,azimuth,speed:Double?
    let footprint:Footprint?
    init(stage:Stage,cause:String,phase:String,committedTick:Int,due:Int,committed:Int,discarded:Int,
         x:Double,z:Double,altitude:Double,azimuth:Double,speed:Double,footprint:Footprint?) {
        self.stage=stage;self.cause=String(cause.prefix(100));self.phase=String(phase.prefix(100))
        self.committedTick=max(0,committedTick);self.due=max(0,due);self.committed=max(0,committed);self.discarded=max(0,discarded)
        func finite(_ v:Double)->Double?{v.isFinite ? v:nil}
        self.x=finite(x);self.z=finite(z);self.altitude=finite(altitude);self.azimuth=finite(azimuth);self.speed=finite(speed)
        self.footprint=footprint
    }
    var notice:String {
        if stage == .admission {
            if let footprint,!footprint.missing.isEmpty{return "Preview boundary · physical district unavailable"}
            return "Physical window refused · Copy log"
        }
        if cause.contains("inconsistentGround") || cause.contains("mismatchedPriorFloor"){return "Surface contact refused · Copy log"}
        if cause.contains("unsupportedCollider") || cause.contains("unsupportedStreetContact") || cause.contains("unsupportedWall") || cause.contains("unsupportedRounded") || cause.contains("unsupportedTip") || cause.contains("unsupportedMultiple"){return "Collision type not qualified · Copy log"}
        if cause.contains("unsupportedFlight") || cause.contains("unsupportedRidge"){return "Slope or flight not qualified · Copy log"}
        if stage == .clock{return "City clock interrupted · Resume"}
        if stage == .input{return "City input interrupted · Resume"}
        if stage == .unavailableRun{return "City run interrupted · Resume"}
        return "City physical step refused · Copy log"
    }
}
