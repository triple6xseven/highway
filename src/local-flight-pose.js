import {wrapRoll} from './physics/air-chassis.js'
import {stepSeconds} from './physics/version.js'

// A presentation-only position for the fraction of a fixed step left in
// the clock. It never advances the car, the stage, or another participant.
const soft=value=>{
  const x=Math.max(0,Math.min(1,value))
  return x*x*(3-2*x)
}

// The road renderer already adds the current road grade to p.airPitch.
// Predicting deltas of that relative field would feed a changing road grade
// back into the airborne body as a false pitch. The integrated world angle
// is the rendered attitude for a modern road car; City already supplies its
// absolute pitch, and classic cars have no integrated flight angle.
const renderPitch=(game,p)=>!game.city&&p.dynamics?.deflection!=null&&
  Number.isFinite(p.dynamics.flightAngle)?p.dynamics.flightAngle:p.airPitch

export class LocalFlightPose {
  owner=null
  output={rise:0,pitch:0}
  clear(){this.owner=null}
  previous(game){
    const p=game.player
    this.owner=p.airborne&&Number.isFinite(p.flight)&&p.flight>=0?game:null
    if(!this.owner)return
    this.player=p
    this.course=game.course
    this.warps=game.warps
    this.time=game.time
    this.flight=p.flight
    this.hits=p.hits
    this.gameHits=game.hits
    this.landings=p.landings
    this.height=game.city?p.altitude:p.airY
    this.pitch=renderPitch(game,p)
    this.roll=p.tumbleRoll
    this.end=p.tumblePitch
  }
  sample(game,fraction){
    const p=game.player,result=this.output
    result.rise=result.pitch=0
    if(p.tumblePitch!=null)result.end=0
    else if(result.end!=null)delete result.end
    if(p.tumbleRoll!=null)result.roll=0
    else if(result.roll!=null)delete result.roll
    if(this.owner!==game||this.player!==p||this.course!==game.course||this.warps!==game.warps||
      this.hits!==p.hits||this.gameHits!==game.hits||this.landings!==p.landings||
      !p.airborne||!(Math.abs(game.time-this.time-stepSeconds)<=1e-6)||
      !(Math.abs(p.flight-this.flight-stepSeconds)<=1e-6)||
      !Number.isFinite(fraction)||fraction< -1e-8||fraction>1)return result
    const dy=(game.city?p.altitude:p.airY)-this.height,dp=renderPitch(game,p)-this.pitch
    // Do not anticipate contact, and reject a discontinuity instead of
    // pulling it forward into the current frame.
    if(!Number.isFinite(dy)||!Number.isFinite(dp)||p.airY<=0||
      Math.abs(dy)>.3||Math.abs(dp)>.03)return result
    // The previous sample must already be airborne. Once that first
    // verified upward step exists, easing the estimate over another three
    // ticks leaves a visible 120 Hz staircase on 90 Hz screens.
    const lift=dy>0?1:soft((p.flight-stepSeconds)/(2*stepSeconds))
    // Let go smoothly in the last few ticks of descent, before a predicted
    // pose could get below the surface or anticipate tyre contact.
    const clearance=dy<0?soft((p.airY / -dy-1)/2):1
    const alpha=(fraction<1e-8?0:fraction)*lift*clearance
    result.rise=dy*alpha
    result.pitch=dp*alpha
    if(p.tumblePitch!=null&&this.end!=null){
      const de=wrapRoll(p.tumblePitch-this.end)
      if(Number.isFinite(de)&&Math.abs(de)<.10)result.end=de*alpha
    }
    if(p.tumbleRoll!=null&&this.roll!=null){
      const dr=wrapRoll(p.tumbleRoll-this.roll)
      if(Number.isFinite(dr)&&Math.abs(dr)<.10)result.roll=dr*alpha
    }
    return result
  }
}
