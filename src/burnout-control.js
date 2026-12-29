// One hold is the same two real pedals a driver can already use. Never
// synthesize a rack angle, axle speed, drift score or yaw impulse.
import {hasCrestRules} from './physics/version.js'

const modern=new Set(['sport','noobies','pro','adrenaline','downhill'])
// A dedicated hold supplies the same ordinary two-pedal input already
// accepted by every modern live road solver. Scope it by the driver's
// ACTUAL selected/negotiated physics, not by city/free-roam or host status.
// Classic, historical pre-crest handling and prototypes have no such
// qualified manoeuvre; never silently change their handling to enable it.
export function burnoutRide(g){
  const m=g?.match
  return !!(modern.has(g?.handling)&&hasCrestRules(g.surface?.version)&&g.player?.alive&&!g.player.prototype&&
    !g.worldReplay&&!g.cinematic&&!g.pass?.finished&&!g.lesson?.complete&&!g.lesson?.failed&&
    !m?.paused&&!m?.localAway&&!m?.waiting&&!m?.finished&&!m?.atLine&&!m?.resetInput&&!m?.mine?.done)
}
// Do not reinterpret a driver's existing throttle + handbrake chord in a
// previously unsupported competitive or online mode merely because a
// new explicit button is available there. Retain the old casual gesture.
export function manualDonutRide(g,arcade=false){
  return burnoutRide(g)&&(g.city||arcade)&&!g.course&&!g.player.ridge&&!g.pass&&!g.trial&&!g.lesson&&!g.ghost&&
    !g.match&&!g.openLAN&&!g.lanFallback&&!g.duel&&!g.companion&&!g.arena?.active&&!g.events?.pulse&&!g.events?.slalom&&!g.events?.score&&
    g.daily?.status!=='ready'&&g.daily?.status!=='running'
}
export function burnoutContact(p,continuing=false){
  const d=p?.dynamics
  return !!(d&&p.alive&&!p.prototype&&!p.reverse&&!p.reverseSpeed&&!p.airborne&&!d.recovering&&p.gear===1&&
    Math.abs(p.tumbleRoll||0)<=.4&&Math.abs(p.tumblePitch||0)<=.4&&
    Math.hypot(d.longitudinal,d.lateral)<(continuing?7:4))
}

// Interpret the *live driver's* sustained three-control gesture, not a drift
// angle. Playback and the solver see ordinary pedals; no new physics revision,
// tape field, prescribed yaw, speed or drift score. Straight E is still a
// stationary burnout. Service braking never starts the gesture.
export class DonutGesture {
  reset(){this.source=null;this.side=0;this.held=0;this.active=false;this.rolled=false;this.blocked=false;this.rollTime=0}
  constructor(){this.reset()}
  apply(cmd,getPlayer,dedicated,manualGas,dt,allowed){
    const source=dedicated&&cmd.handbrake<.08?'button':'chord'
    // The dedicated hold and the driver's distinct pedal chord cannot
    // inherit each other's staged rollout when either contact is released.
    if(this.source&&this.source!==source)this.reset()
    const side=Math.sign(cmd.steer),same=this.side===side&&this.active
    const strong=source==='button'||manualGas>=(same?.65:.82)&&cmd.handbrake>=(same?.55:.80)
    if(!strong||!Number.isFinite(cmd.steer)||Math.abs(cmd.steer)<(same?.62:.80)||cmd.nitro||cmd.brake>.08||!Number.isFinite(dt)||dt<=0||dt>.15){
      if(this.side)this.reset()
      return false
    }
    if(side!==this.side){this.reset();this.side=side}
    this.source=source
    // Enter only from a crawl. A held emergency slide must not arm itself on
    // the way down through this threshold. Release the chord to stage again.
    if(this.blocked)return false
    const p=getPlayer()
    if(!allowed()||!burnoutContact(p,this.active)){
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
