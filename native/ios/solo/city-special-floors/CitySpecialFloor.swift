import Foundation

/// Exact post-pool floor decisions for the original dawn courtyard and
/// two parking climbs. Not a new tile/contact lease; no motion, collision
/// box, new floor grid, periodic images, or physics step.
///
/// Call *after* original terrain, nearby slabs, floor ramps, gradient and
/// pool decisions. A nil result means every prior field remains untouched.
/// A nonnil result replaces y, structure identity, gx/gz only: the source
/// functions do NOT clear the caller's independent out.ramp field.
enum CitySpecialFloor {
    enum Failure:Error {case nonfinite}
    enum Structure:String,Equatable,Codable {
        case dawnDialCourt
        case parkingLower
        case parkingUpper
        /// Source owners in the canonical 18x18 city. Not admission authority.
        var ownerID:Int {self == .dawnDialCourt ? 166 : 192}
    }
    struct Selection: Equatable {
        let y,gx,gz:Double
        let structure:Structure
    }
    /// Source atlas.elevation(-513,76) evaluated at the pinned JS revision.
    /// Keep the literal bit pattern exact, rather than a nearby tile sample.
    static let dawnBase=Double(bitPattern:0x0000000000000000)
    private struct Climb {
        let x,start,end,base:Double
        let structure:Structure
    }
    private static let climbs=[
        Climb(x:386,start:220,end:164,base:0,structure:.parkingLower),
        Climb(x:454,start:162,end:198,base:7,structure:.parkingUpper)
    ]

    static func select(x:Double,z:Double,altitude:Double,priorY:Double)throws->Selection? {
        guard x.isFinite,z.isFinite,altitude.isFinite,priorY.isFinite else{throw Failure.nonfinite}
        var selected:Selection?=nil
        var y=priorY
        // Explicit source order; both shapes use literal world coordinates,
        // not wrapped distances. Outer and inner clipped boundaries include
        // equality exactly as JS; no bounding-box substitute or epsilon.
        let u=abs(x-(-513.0)),v=abs(z-76.0)
        if !(u>8 || v>7 || u+v>12) {
            let inner = u<=8*0.84 && v<=7*0.84 && u+v<=12*0.84
            let candidate=dawnBase+(inner ? 0.43 : 0.23)
            // Note strict <= against prior height for this structure.
            if !(candidate<=y || candidate>altitude+0.44) {
                y=candidate
                selected = .init(y:y,gx:0,gz:0,structure:.dawnDialCourt)
            }
        }
        // Parking ramps are structures, not the earlier localRamps channel.
        if x<378 || x>462 || z<140 || z>220 {return selected}
        for r in climbs {
            if abs(x-r.x)>8{continue}
            let t=(z-r.start)/(r.end-r.start)
            if t<0 || t>1 {continue}
            let candidate=r.base+7*t
            // Unlike Dawn, exact prior-height ties replace structure AND
            // gradient. Keep expression/evaluation order (and signs).
            if candidate<y || candidate>altitude+0.65{continue}
            y=candidate
            selected = .init(y:y,gx:0,gz:7/(r.end-r.start),structure:r.structure)
        }
        return selected
    }
}
