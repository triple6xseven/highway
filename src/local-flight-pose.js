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

// One borrowed snapshot per local presenter. Only the sprung child moves;
// preserve any independently computed landing shock and restore it exactly.
class BodyRemainder {
  apply(spring){
    this.height=spring.position.y;this.tilt=spring.rotation.x;this.lean=spring.rotation.z
    spring.position.y=this.height+this.heave
    spring.rotation.set(this.tilt+this.pitch,spring.rotation.y,this.lean+this.roll)
  }
  restore(spring){
    spring.position.y=this.height
    spring.rotation.set(this.tilt,spring.rotation.y,this.lean)
  }
}

export class LocalFlightPose {
  owner=null
  output={rise:0,pitch:0}
  body=new BodyRemainder()
  clear(){this.owner=null}
  previous(game){
    const p=game.player
    this.owner=game
    this.airborne=p.airborne
    this.setup=game.setup
    this.pulse=p.roadPulse
    this.s=p.s
    this.deckPitch=p.airPitch
    this.x=p.x
    this.yaw=p.yaw
    this.bodyPitch=p.pitch
    this.bodyRoll=p.roll
    this.heave=p.dynamics?.deflection??p.strut??0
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
    if(result.body)result.body=null
    if(result.deck)result.deck=null
    if(this.owner!==game||this.player!==p||this.course!==game.course||this.warps!==game.warps||
      this.hits!==p.hits||this.gameHits!==game.hits||this.landings!==p.landings||
      p.airborne!==this.airborne||!(Math.abs(game.time-this.time-stepSeconds)<=1e-6)||
      !Number.isFinite(fraction)||fraction< -1e-8||fraction>1)return result
    // The suspension and yaw are still moving between ticks on the road and
    // in the air. Submit a bounded secant for the remaining fraction only.
    // Do not anticipate a bump, rigid-body contact or a changed setup. In
    // City the camera and hero already share one x/z translation; on a
    // banked pass the existing deck sample owns the lateral contact point.
    if(fraction>1e-8&&this.setup===game.setup&&this.pulse===p.roadPulse&&p.alive!==false&&!(p.recovery>0)&&!(p.railGap<.65)&&
      !p.prototype&&!p.tumbleRoll&&!p.tumblePitch&&!this.roll&&!this.end&&
      (!p.airborne||(this.flight>=0&&Math.abs(p.flight-this.flight-stepSeconds)<=1e-6&&p.airY>.40))){
      const x=game.city||game.course?.banked?0:p.x-this.x,yaw=game.course?.banked?0:wrapRoll(p.yaw-this.yaw)
      const pitch=p.pitch-this.bodyPitch,roll=p.roll-this.bodyRoll,heave=(p.dynamics?.deflection??p.strut??0)-this.heave
      if(Math.abs(x)<.65&&Math.abs(yaw)<.12&&Math.abs(pitch)<.03&&Math.abs(roll)<.04&&Math.abs(heave)<.035&&
        (x||yaw||pitch||roll||heave)){
        const body=this.body
        body.lane=x*fraction;body.yaw=yaw*fraction;body.heave=heave*fraction
        body.pitch=pitch*fraction;body.roll=roll*fraction
        result.body=body
      }
    }
    // A car going up a real stationary launch deck is supported, not yet in
    // free flight. Move *along* that very same face only after two on-deck
    // samples. Never lift vertically off the tyres, predict a different deck,
    // cross the lip or extend a side swipe / moving transporter.
    if(!p.airborne&&fraction>1e-8&&!game.city&&!game.course&&this.height>0&&p.airY>this.height&&
      p.alive!==false&&!p.recovery&&!p.tumbleRoll&&!p.tumblePitch&&this.setup===game.setup&&this.pulse===p.roadPulse){
      const ds=p.s-this.s
      if(ds>0&&ds<1.3)for(const r of game.ramps||[]){
        if(r.truck||!(r.length>0&&r.height>0&&Math.abs(this.x-r.x)<=1.4&&
          Math.abs(p.x-r.x)+Math.abs(p.x-this.x)<=1.4))continue
        const lip=r.s-p.s,grade=r.height/r.length
        if(!(lip>0&&lip+ds<=r.length&&Math.abs(p.airY-(r.height-lip*grade))<=1e-6&&
          Math.abs(this.height-(r.height-(lip+ds)*grade))<=1e-6))continue
        result.deck=r
        result.advance=Math.min(ds*fraction,lip)
        result.rise=result.advance*grade
        result.pitch=Math.min(Math.max(0,Math.atan(grade)-p.airPitch),Math.max(0,p.airPitch-this.deckPitch)*result.advance/ds)
        break
      }
    }
    if(!p.airborne||!(this.flight>=0&&Math.abs(p.flight-this.flight-stepSeconds)<=1e-6))return result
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
