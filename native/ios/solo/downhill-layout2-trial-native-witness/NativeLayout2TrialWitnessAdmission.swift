#if HIGHWAY_PRIVATE_LAYOUT2_TRIAL_QUALIFICATION
import Foundation
/// Host-only candidate: exactly the named stock original layout2 corridor types.
/// The separate build flag is absent from every product configuration. It does
/// not add backing, flight, pure roll, banking, another solver or score authority.
enum NativeLayout2TrialWitnessAdmission {
    static func admits(_ r:NativeDownhillPracticeRoute)->Bool {
        guard r.layout==2,r.direction==1 else{return false}
        switch r {
        #if HIGHWAY_NATIVE_SALTGLASS_ROUTE
        case .saltglass:return admits(SaltglassRouteData.self)
        #endif
        #if HIGHWAY_NATIVE_KESTREL_ROUTE
        case .kestrel:return admits(KestrelRouteData.self)
        #endif
        #if HIGHWAY_NATIVE_VESPER_ROUTE
        case .vesper:return admits(VesperRouteData.self)
        #endif
        #if HIGHWAY_NATIVE_SUNLINE_ROUTE
        case .sunline:return admits(SunlineRouteData.self)
        #endif
        #if HIGHWAY_NATIVE_LANTERN_REST_ROUTE
        case .lanternRest:return admits(LanternRestRouteData.self)
        #endif
        #if HIGHWAY_NATIVE_BLACK_SUN_ROUTE
        case .blackSun:return admits(BlackSunRouteData.self)
        #endif
        #if HIGHWAY_NATIVE_BASSLINE_ROUTE
        case .bassline:return admits(BasslineRouteData.self)
        #endif
        default:return false
        }
    }
    static func admits<Spec:NativeUnbankedCorridorSpec>(_ type:Spec.Type)->Bool {
        guard Spec.isPinnedCorridor,Spec.layout==2,Spec.version==4,Spec.length==2400,
              Spec.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274",
              Spec.ruleset==GroundedPassConfiguration.ruleset,Spec.authoredBase != nil,
              Spec.centerlineRows?.count==4801 else{return false}
        let identity=ObjectIdentifier(type)
        #if HIGHWAY_NATIVE_SALTGLASS_ROUTE
        if identity==ObjectIdentifier(SaltglassRouteData.self){return Spec.index==8 && Spec.id=="ridge8" && Spec.halfWidth==6.4}
        #endif
        #if HIGHWAY_NATIVE_KESTREL_ROUTE
        if identity==ObjectIdentifier(KestrelRouteData.self){return Spec.index==9 && Spec.id=="ridge9" && Spec.halfWidth==6.4}
        #endif
        #if HIGHWAY_NATIVE_VESPER_ROUTE
        if identity==ObjectIdentifier(VesperRouteData.self){return Spec.index==10 && Spec.id=="ridge10" && Spec.halfWidth==6.4}
        #endif
        #if HIGHWAY_NATIVE_SUNLINE_ROUTE
        if identity==ObjectIdentifier(SunlineRouteData.self){return Spec.index==11 && Spec.id=="ridge11" && Spec.halfWidth==8.9}
        #endif
        #if HIGHWAY_NATIVE_LANTERN_REST_ROUTE
        if identity==ObjectIdentifier(LanternRestRouteData.self){return Spec.index==12 && Spec.id=="ridge12" && Spec.halfWidth==6.4}
        #endif
        #if HIGHWAY_NATIVE_BLACK_SUN_ROUTE
        if identity==ObjectIdentifier(BlackSunRouteData.self){return Spec.index==13 && Spec.id=="ridge13" && Spec.halfWidth==5.3}
        #endif
        #if HIGHWAY_NATIVE_BASSLINE_ROUTE
        if identity==ObjectIdentifier(BasslineRouteData.self){return Spec.index==16 && Spec.id=="ridge16" && Spec.halfWidth==12.4}
        #endif
        return false
    }
}
#endif
