// INERT future handoff, not in any compiled selected graph.
// Do not admit layout2 flight/backing/pure-roll/Trials/PB from this data-only spec.
#if HIGHWAY_NATIVE_BASSLINE_ROUTE
extension BasslineRouteData:NativeUnbankedCorridorSpec {
    static let index=16
    static let id="ridge16",name="Bassline Highway"
    static let centerlineRows=decodeCenterline(centerlineBase64)
    static let authoredBase:Double? = -drop/length
    static let authoredBands=harmonics.map{NativeCorridorBand($0.0,$0.1,2*Double.pi/length)}
}
typealias BasslinePassRoute=NativeUnbankedCorridorRoute<BasslineRouteData>
typealias BasslineRailContact=NativeUnbankedCorridorRail<BasslineRouteData>
typealias GroundedBasslineRide=GroundedUnbankedCorridorRide<BasslineRouteData>
#endif
// Requires separate explicit sealed metatype admission and common selector
// in the one existing corridor owner. Current source-only proof does not grant it.
