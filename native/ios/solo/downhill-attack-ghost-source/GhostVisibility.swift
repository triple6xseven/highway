#if HIGHWAY_NATIVE_ATTACK_GHOST
import Foundation

/// Original Time Attack's close ghost visibility (world.js, visibility.js,
/// visual-grace.js). This is only presentation, never a driving criterion.
/// No second view distance, driver, control, physics clock or score.
enum NativeAttackGhostVisibility {
    static func coverage(playerStation:Double,playerLateral:Double,playerAir:Double,
                         ghostStation:Double,ghostLateral:Double,ghostAir:Double,
                         trafficEnd:Double,facingBehind:Bool,alive:Bool,
                         damageFlicker:Bool)->Double {
        let v=[playerStation,playerLateral,playerAir,ghostStation,ghostLateral,ghostAir,trafficEnd]
        guard v.allSatisfy({$0.isFinite}),trafficEnd>0,alive,!damageFlicker else{return 0}
        let ds=ghostStation-playerStation,dx=abs(ghostLateral-playerLateral)
        if abs(ds)<4.4 && dx<1.9 && abs(ghostAir-playerAir)<1.2{return 0}
        let depth=facingBehind ? -ds:ds
        guard depth >= -15,depth<trafficEnd else{return 0}
        if depth<=0.73*trafficEnd{return 1}
        let t=(trafficEnd-depth)/((1-0.73)*trafficEnd)
        let opacity=t*t*(3-2*t)
        return opacity>0.001 ? opacity:0
    }
}
#endif
