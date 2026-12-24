// One hold is the same two real pedals a driver can already use. Never
// synthesize a rack angle, axle speed, drift score or yaw impulse.
import {hasCrestRules} from './physics/version.js'

export function burnoutRide(g,arcade=false){
  return !!(g?.handling&&hasCrestRules(g.surface?.version)&&g.player?.alive&&!g.player.prototype&&
    (g.city||arcade)&&!g.course&&!g.player.ridge&&!g.pass&&!g.trial&&!g.lesson&&!g.ghost&&
    !g.match&&!g.openLAN&&!g.lanFallback&&!g.duel&&!g.companion&&!g.arena?.active&&!g.events?.pulse&&!g.events?.slalom&&!g.events?.score&&
    g.daily?.status!=='ready'&&g.daily?.status!=='running')
}
export function burnoutContact(p,continuing=false){
  const d=p?.dynamics
  return !!(d&&p.alive&&!p.prototype&&!p.reverse&&!p.airborne&&!d.recovering&&p.gear===1&&
    Math.hypot(d.longitudinal,d.lateral)<(continuing?7:4))
}
