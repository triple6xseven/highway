import {endStrike,flyEnd,pitchRadius2} from './endwise.js'
// Fixed-step roll DOF about the chassis centre. The racing solver already owns
// world velocity, pitch and yaw. Keeping this coordinate out of the suspension
// lets the entire vehicle (including the unsprung wheels) rotate through π.
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))
const tau=Math.PI*2
export const wrapRoll=a=>a>Math.PI?a-tau:a< -Math.PI?a+tau:a
export const rollRadius2=s=>.14*s.track*s.track+.38*s.cgHeight*s.cgHeight

// For the previously supported axle, the same normal impulse raises its
// local patch by dv. J/m = dv / (1 + arm²/(I/m)). Allocate the impulse to
// translation AND rotation, not separately to a full jump and a free flip.
// The smooth strip at the rim approximates finite tyre contact width.
function patchCoverage(x,halfWidth){
  const u=clamp((halfWidth+.14-Math.abs(x))/.28,0,1)
  return u*u*(3-2*u)
}
function wheelPatch(x,half,ramp,peers){
  let load=patchCoverage(x,half)
  if(load<1&&peers)for(const peer of peers){
    if(peer===ramp||peer.s!==ramp.s||peer.v!==ramp.v||peer.height!==ramp.height||peer.length!==ramp.length)continue
    load=Math.max(load,patchCoverage(x+ramp.x-peer.x,half))
  }
  return load
}
export function rampRoll(p,s,offset,halfWidth,across,normalSpeed,ramp=null,peers=null,along=0){
  if(!s||!(normalSpeed>0)||p.prototype)return
  const arm=.5*s.track,projected=arm*across
  if(p.tumblePitch!=null&&p.dynamics.endRate!=null&&Math.abs(along)>.035){
    // Crossing a lip obliquely can put only the front or the rear axle on
    // the deck. Weight actual tyre patches; a centred car has zero pitch
    // arm because its static axle loads balance about its own CG.
    const front=s.wheelbase*(1-s.frontWeight),rear=-s.wheelbase*s.frontWeight
    if(Math.abs(offset)+Math.abs(projected)+Math.max(front,-rear)*Math.abs(along)<halfWidth-.14)return
    const f=offset+front*along,r=offset+rear*along,F=s.frontWeight,R=1-F
    const fl=F*wheelPatch(f-projected,halfWidth,ramp,peers),fr=F*wheelPatch(f+projected,halfWidth,ramp,peers)
    const rl=R*wheelPatch(r-projected,halfWidth,ramp,peers),rr=R*wheelPatch(r+projected,halfWidth,ramp,peers)
    const load=fl+fr+rl+rr
    if(load<.002){p.airV-=normalSpeed;return}
    const side=arm*((fr+rr)-(fl+rl))/load,end=(front*(fl+fr)+rear*(rl+rr))/load
    const k=rollRadius2(s),j=pitchRadius2(s),dv=normalSpeed/(1+side*side/k+end*end/j)
    p.airV-=normalSpeed-dv
    p.dynamics.bankRate=clamp(p.dynamics.bankRate+.62*dv*side/k,-7,7)
    if(Math.abs(end)>.008)p.dynamics.endRate=clamp(p.dynamics.endRate+.62*dv*end/j,-7,7)
    return
  }
  if(Math.abs(projected)<.12||Math.abs(offset)+Math.abs(projected)<halfWidth-.14)return
  let left=patchCoverage(offset-projected,halfWidth),right=patchCoverage(offset+projected,halfWidth)
  // Two multiplayer launch decks can be side by side at the same lip. A
  // tyre resting on the neighbouring deck also supplies the normal impulse.
  if(peers)for(const peer of peers){
    if(peer===ramp||peer.s!==ramp.s||peer.v!==ramp.v||peer.height!==ramp.height||peer.length!==ramp.length)continue
    const off=offset+ramp.x-peer.x
    left=Math.max(left,patchCoverage(off-projected,halfWidth))
    right=Math.max(right,patchCoverage(off+projected,halfWidth))
  }
  const load=left+right
  if(load<=.001){p.airV-=normalSpeed;return}
  const lever=arm*(right-left)/load
  if(!lever)return
  const k=rollRadius2(s),dv=normalSpeed/(1+lever*lever/k)
  p.airV-=normalSpeed-dv
  // The compressed outer tyre and damper dissipate part of the one-wheel
  // rotational energy. Do not model a rigid, perfectly elastic stunt kicker.
  p.dynamics.bankRate=clamp(p.dynamics.bankRate+.62*dv*lever/k,-7,7)
}

export function freeRoll(p,dt,wind){
  const d=p.dynamics
  // Collision solvers accumulate impulses on the suspension rates. In free
  // fall they change the rigid chassis momentum exactly once, not the spring.
  d.bankRate=clamp(d.bankRate+p.rollRate,-9,9)*(1-dt*(.045+.075*wind))
  d.flightRate=clamp(d.flightRate+p.pitchRate,-3.3,3.3)
  p.rollRate=p.pitchRate=0
  p.tumbleRoll=wrapRoll(p.tumbleRoll+d.bankRate*dt)
  if(p.tumblePitch!=null&&d.endRate)flyEnd(p,dt,wind)
}

// Convert a real wall impulse (delta-v, body coordinates) into angular
// momentum at its contact height. On the road, rotation is about the outer
// tyre; only energy exceeding the CG's gravitational tipping barrier can
// unload both inside tyres. Minor rubs remain in the existing suspension.
export function tripContact(p,s,arm,sideDV,alongDV){
  const k=rollRadius2(s)
  const end=p.tumblePitch!=null&&endStrike(p,s,arm,alongDV)
  if(p.airborne){
    p.dynamics.bankRate=clamp(p.dynamics.bankRate+sideDV*arm/k,-9,9)
    if(!end)p.dynamics.flightRate=clamp(p.dynamics.flightRate+alongDV*arm/(.17*s.wheelbase**2+s.cgHeight**2),-3.3,3.3)
    return true
  }
  const corner=s.track*.5,edgeK=k+s.cgHeight*s.cgHeight+corner*corner
  const rate=sideDV*arm/edgeK
  if(!p.tumbleRoll&&.5*edgeK*rate*rate<9.81*(Math.hypot(s.cgHeight,corner)-s.cgHeight))return !!end
  p.tumbleRoll??=0
  p.dynamics.bankRate=clamp(p.dynamics.bankRate+rate,-8,8)
  return true
}

// Geometry of a rounded box resting on two tyres, an outer sill or its roof.
// Gravity acts about the lowest contact. A static side angle has no timer:
// either the remaining momentum takes it over the corner or gravity rocks it
// back. Near the two stable faces model compliant tyres/roof instead of a
// sign discontinuity which would jitter forever at 120 Hz.
export function settleRoll(p,s,dt){
  const d=p.dynamics
  if(!p.tumbleRoll&&!d.bankRate)return
  const a=p.tumbleRoll,cos=Math.cos(a),sin=Math.sin(a)
  const h=cos>=0?s.cgHeight:1.28-s.cgHeight
  let face=cos>=0?a:wrapRoll(a-Math.sign(a)*Math.PI)
  const side=Math.abs(Math.abs(a)-Math.PI/2)<.13
  if(side)face=a-Math.sign(a)*Math.PI/2
  const half=.5*s.track
  const k=rollRadius2(s)+h*h+half*half
  const arm=half*Math.sign(sin)*cos-h*Math.sign(cos)*sin
  const edge=.14
  const torque=Math.abs(face)<edge?-9.81*(side?h:half)*face/(edge*k):-9.81*arm/k
  d.bankRate+=(torque-(Math.abs(face)<edge?9.8:1.2)*d.bankRate)*dt
  p.tumbleRoll=wrapRoll(a+d.bankRate*dt)
  if(Math.abs(face)<.0015&&Math.abs(d.bankRate)<.008){
    p.tumbleRoll=side?Math.sign(a)*Math.PI/2:cos>=0?0:Math.sign(a)*Math.PI
    d.bankRate=0
  }
}

// Downward impulse at the lowest lateral contact. Always inelastic: constrain
// the incoming corner's normal speed, don't add a kick toward a scripted angle.
export function landRoll(p,s,closing){
  if(!p.tumbleRoll)return
  const a=p.tumbleRoll,cos=Math.cos(a),sin=Math.sin(a)
  const h=cos>=0?s.cgHeight:1.28-s.cgHeight
  const k=rollRadius2(s),half=.5*s.track
  // Both corners touch near a flat landing: centre of pressure approaches
  // the middle continuously instead of flipping sign for a milliradian tilt.
  const arm=-half*clamp(sin/.36,-1,1)*cos+h*Math.sign(cos)*sin
  const d=p.dynamics,normal=Math.max(0,closing-d.bankRate*arm)
  d.bankRate=clamp(d.bankRate+normal*arm/(k+arm*arm),-8,8)*.72
}

// The car asset's origin is on the tarmac. Rotate around its centre in the
// air; when its outer sill/roof touches first, never draw it through the deck.
export function tumbleLift(a,airY,cg=.51,half=.88){
  if(!a)return 0
  const c=Math.cos(a),sn=Math.abs(Math.sin(a))
  return Math.max(cg*(1-c),half*sn-1.28*Math.min(0,c)-Math.max(0,airY||0))
}

export function tireSupport(a,end){
  // The planar tyre solver still has the recorded yaw. Two half-turns
  // look upright but reverse the axles; don't drive with false wheel axes.
  if(end)return clamp((Math.min(Math.cos(a||0),Math.cos(end))-.33)/.60,0,1)
  return !a?1:clamp((Math.cos(a)-.33)/.60,0,1)
}
