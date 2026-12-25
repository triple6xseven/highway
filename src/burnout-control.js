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

// Interpret the *live driver's* sustained three-control gesture, not a drift
// angle. Playback and the solver see ordinary pedals; no new physics revision,
// tape field, prescribed yaw, speed or drift score. Straight E is still a
// stationary burnout. Service braking never starts the gesture.
export class DonutGesture {
  reset(){this.side=0;this.held=0;this.active=false;this.rolled=false;this.blocked=false;this.rollTime=0}
  constructor(){this.reset()}
  apply(cmd,getPlayer,dedicated,manualGas,dt,allowed){
    const side=Math.sign(cmd.steer),same=this.side===side&&this.active
    const strong=dedicated&&cmd.handbrake<.08||manualGas>=(same?.65:.82)&&cmd.handbrake>=(same?.55:.80)
    if(!strong||!Number.isFinite(cmd.steer)||Math.abs(cmd.steer)<(same?.62:.80)||cmd.nitro||cmd.brake>.08||!Number.isFinite(dt)||dt<=0||dt>.15){
      if(this.side)this.reset()
      return false
    }
    if(side!==this.side){this.reset();this.side=side}
    // Enter only from a crawl. A held emergency slide must not arm itself on
    // the way down through this threshold. Release the chord to stage again.
    if(this.blocked)return false
    const p=getPlayer()
    if(!allowed()||!burnoutContact(p,this.active)||Math.abs(p.tumbleRoll||0)>.4||Math.abs(p.tumblePitch||0)>.4){
      this.blocked=true;this.active=false;return false
    }
    if(!this.active){
      this.held+=dt
      if(this.held<.28)return false
      this.active=true
    }
    // A hard line lock from zero can spin the driven wheel against the slope
    // without developing any turning force. First let the axle roll into the
    // turn, then hold the other axle. Bound the rollout if a wall stops it.
    if(!this.rolled){
      const d=p.dynamics
      this.rollTime+=dt
      this.rolled=Math.hypot(d.longitudinal,d.lateral)>=2.8||this.rollTime>=1.15
    }
    cmd.steer=side*Math.min(1,Math.abs(cmd.steer)/.80)
    cmd.throttle=1;cmd.handbrake=0;cmd.brake=this.rolled?1:0
    return true
  }
}
