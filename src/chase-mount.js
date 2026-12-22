import {wrap as cityDelta} from './city/grid.js'
// Presentation only. One mount per renderer, never part of a save or a physics tick.
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi))
const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)}
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x))

// Exact critical damping to a linearly moving target, not a per-frame lerp.
// Integrating the target velocity matters when a fast car crosses several
// metres per frame. expm1 keeps the ramp response stable for tiny steps.
class Spring {
  value=0; target=0; rate=0
  set(x){this.value=this.target=x;this.rate=0}
  step(to,w,dt){
    const from=this.target,dy=this.value-from,v=this.rate
    if(to===from&&!dy&&!v)return
    const wd=w*dt,fall=Math.exp(-wd),one=-Math.expm1(-wd)
    const speed=(to-from)/dt
    // Closed-form response to constant target + ramp over this interval.
    this.value=from+(dy+(v+w*dy)*dt)*fall+speed*(dt*(1+fall)-2*one/w)
    this.rate=(v-(v+w*dy)*wd)*fall+speed*(one-wd*fall)
    this.target=to
    if(Math.abs(this.value-to)<1e-8&&Math.abs(this.rate)<1e-7)this.set(to)
  }
}
export const chaseMountAllowed=(view,reduced,blocked)=>view==='chase'&&!reduced&&!blocked
// At speed, a drift or donut changes the body's azimuth much faster than the
// path. Blend toward the velocity heading; sin(slip) stays continuous at ±π.
export function cityChaseBearing(p,native){
  if(p.reverse||!Number.isFinite(p.heading))return native
  const guide=p.heading+.56*Math.sin(p.slip||0)
  const speed=Math.abs(p.v),pace=smooth(2,10,speed)
  // Even a slow moving drift can put the bonnet directly opposite travel.
  // Choose travel before that antipodal seam rather than interpolating a
  // half turn whose sign can switch on the next physics sample.
  const drift=smooth(.55,1.95,Math.abs(p.slip||0))*smooth(.9,3.8,speed)
  return angle(native+(pace+(1-pace)*drift)*angle(guide-native))
}
export class ChaseMount {
  aim=new Spring(); rail=new Spring(); pace=new Spring(); load=new Spring(); side=new Spring(); bank=new Spring()
  game=null; ready=false; armed=false; distance=0; height=0; lens=0; shoulder=0; horizon=0; yaw=0
  off(){this.ready=false;this.armed=false;this.driver=this.game=this.peer=null}
  update(g,dt,heading,lane,w,h,reset=false){
    const p=g.player,v=Number.isFinite(p.v)?Math.abs(p.v):0,pace=smooth(4,64,v),s=p.s||0,x=p.x||0,z=p.z||0
    const now=g.time??0,peer=g.match??g.openLAN??null,air=p.airborne||p.airY>.14||Math.max(Math.abs(p.tumbleRoll||0),Math.abs(p.tumblePitch||0))>.24
    reset=reset||!this.ready||this.game!==g||this.peer!==peer||this.driver!==p||
      (!Number.isFinite(dt)||dt<0||dt>.16)||now<this.clock||now-this.clock>.28||this.warps!==(g.warps||0)||
      Math.max(Math.abs(s-this.s),Math.abs(g.city?cityDelta(x-this.x):x-this.x),Math.abs(g.city?cityDelta(z-this.z):z-this.z))>Math.max(14,dt*(v+18)*2)
    // Rotating the same phone is not a new takeoff. Refit the projection
    // and position, but keep the bearing actually seen before rotation.
    // Warps, reconnects and cold joins must still use the new momentum.
    const resized=this.w!==w||this.h!==h,keepAirYaw=!reset&&resized&&air&&this.inFlight
    reset=reset||resized
    // A paused frame can be redrawn with a zero step (HUD, screenshot). Do
    // not silently replace a loaded spring with a snapped camera pose.
    if(!reset&&dt===0)return this
    if(reset){
      const takeoff=keepAirYaw?this.yaw:air&&g.city&&!p.reverse&&p.mx*p.mx+p.mz*p.mz>4?Math.atan2(p.mx,-p.mz):heading
      this.recovering=!!air;this.yaw=angle(takeoff);this.aim.set(takeoff);this.rail.set(lane);this.pace.set(pace);this.load.set(0);this.side.set(0);this.bank.set(0)
      // Reserve the width of a broadside coupe on tall, narrow phones. A
      // fixed aspect fit avoids pumping the lens during a linked drift.
      this.portraitReach=clamp((.78-w/h)*4.8,0,1.65)
      this.ready=true;this.game=g;this.peer=peer;this.driver=p;this.w=w;this.h=h;this.warps=g.warps||0
    }else{
      // Do not orbit the roof during a barrel roll or follow an airborne
      // chassis spin. Hold the takeoff bearing; softly reacquire on landing.
      if(air&&!this.inFlight)this.aim.set(this.yaw)
      const target=this.aim.target+(air?0:angle(heading-this.aim.target))
      this.aim.step(target,16-5*pace,dt);this.rail.step(lane,23-6*pace,dt);this.pace.step(pace,6.6,dt)
      const moving=smooth(.3,4,v),ax=p.dynamics?.ax??(v-this.speed)/dt,ay=p.dynamics?.ay??0
      this.load.step(air?0:clamp(ax/10,-1,1)*moving,8.5,dt)
      this.side.step(air?0:clamp(ay/11,-1,1)*moving,7.5,dt)
      this.bank.step(air?0:clamp(p.roll||0,-.17,.17)*.16,7,dt)
    }
    this.speed=v;this.clock=now;this.s=s;this.x=x;this.z=z;this.armed=true
    const railCap=w<h?.52:1.04
    this.lane=lane+clamp(this.rail.value-lane,-railCap,railCap)
    // Limit ordinary ground lag to 9–18°. An in-air heading is intentionally
    // independent of body yaw; after landing it rejoins at ≤ 2.6 rad/s rather
    // than snapping through the new ground limit in a single frame.
    const cap=.31-.15*pace,aim=air?angle(this.aim.value):angle(heading+clamp(angle(this.aim.value-heading),-cap,cap))
    if(air){this.recovering=true;this.yaw=aim}
    else if(!reset){
      // A low-speed slide can put velocity and bonnet exactly opposite.
      // Their blended target changes branch at ±π. Bound the *rendered* eye,
      // not just its spring: clamping target lag alone can jump a half turn.
      // Explicit cuts and a newly selected mount still snap immediately.
      const delta=angle(aim-this.yaw),limit=(this.recovering?2.6:5.7-.85*pace)*dt
      this.yaw=angle(this.yaw+clamp(delta,-limit,limit))
      if(this.recovering)this.recovering=Math.abs(delta)>limit
    }else this.yaw=aim
    this.inFlight=!!air
    this.shoulder=-.32*this.side.value;this.horizon=this.bank.value
    this.distance=.90*this.pace.value+.49*this.load.value
    this.height=.10*this.pace.value+.12*Math.max(0,-this.load.value)
    this.lens=2.8*this.pace.value+.64*this.load.value
    return this
  }
}
