import {rollRadius2,wrapRoll} from './air-chassis.js'

const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))
const gravity=9.81
const support={height:0,arm:0}
const motion={u:0,w:0,rate:0}

// Blend adjacent contact patches across their compliance range, with
// zero contribution once one is clearly above the other. The arm is the
// derivative of the same height, not a spring aiming at a face angle.
function contact(face,height,arm){
  const d=height-face.height,band=.045
  if(d<=-band)return
  if(d>=band){
    face.height=height
    face.arm=arm
    return
  }
  const weight=(d+band)/(2*band)
  face.height+=band*weight*weight
  face.arm+=(arm-face.arm)*weight
}

export function bodySupport(s,a,out=support){
  const sin=Math.sin(a),cos=Math.cos(a)
  // Rounded tyre shoulder/public body envelope in the cross-section. The
  // roof is narrower than the tyres, and the sill and door shoulder do not
  // project the same distance. The approximation is independent of visual
  // kit/LOD. Centred pressure on the left/right pair removes the cusp when
  // standing on the tread or on the roof.
  const extent=Math.hypot(sin,.028),across=sin*cos/extent,round=.072
  const half=.5*s.track,tyre=half+.31*s.radius-round
  const below=s.cgHeight-round,upper=s.cgHeight-2*s.radius+round
  const shoulder=half+.071-round,shoulderY=s.cgHeight-.76+round
  const roof=half*.74-round,roofY=s.cgHeight-1.28+round
  out.height=tyre*extent+below*cos+round
  out.arm=tyre*across-below*sin
  contact(out,tyre*extent+upper*cos+round,tyre*across-upper*sin)
  contact(out,shoulder*extent+shoulderY*cos+round,shoulder*across-shoulderY*sin)
  contact(out,roof*extent+roofY*cos+round,roof*across-roofY*sin)
  return out
}

// One bounded tangential impulse at the low contact, rather than a drag
// through the centre of mass. vx(contact)=w+height*rollRate. Its effective
// inverse mass per kg is 1+height²/k; applying only a fraction of the impulse
// that stops this point cannot add kinetic energy or reverse the slip.
export function bodyFriction(u,w,rate,height,k,impulse,out=motion){
  const slide=(w+height*rate)/(1+height*height/k)
  const speed=Math.hypot(u,slide)
  const keep=speed>0?Math.min(1,impulse/speed):0
  const side=-keep*slide
  out.u=u-keep*u
  out.w=w+side
  out.rate=rate+height*side/k
  return out
}

// Pure roll only. The existing dual-axis/pitch contact retains its joint
// support solver. Upright drift uses tyre forces and never comes here.
export function rollBodyContact(p,s,road,dt,u,w,normalPart){
  const d=p.dynamics,a=p.tumbleRoll,{height,arm}=bodySupport(s,a)
  // Same effective pivot inertia as the wall-trip impulse. The vertical
  // and lateral constraints move the body around more than its bare CG.
  const k=rollRadius2(s)+s.cgHeight*s.cgHeight+s.track*s.track*.25
  const normal=gravity*d.support
  const mu=.62*(.74+.26*clamp(road.grip??1,0,1))
  const result=bodyFriction(u,w,d.bankRate,height,k,normal*normalPart*mu*dt)
  // The broadly supported tyre/roof faces absorb angular motion much
  // faster than a narrow loaded shoulder. This dissipates rather than
  // pushing the body towards a preferred orientation.
  const facePace=a*(Math.abs(a)<Math.PI/2?result.rate:-result.rate)
  const face=facePace<=0?clamp((.47-Math.min(Math.abs(a),Math.PI-Math.abs(a)))/.44,0,1):0
  const damping=.55+1.15*(1-normalPart)+6.7*face
  const rate=clamp((result.rate-normal*arm*dt/k)*Math.max(0,1-dt*damping),-9,9)
  p.tumbleRoll=wrapRoll(a+rate*dt)
  d.bankRate=rate
  // The actual supported upright face, not an angle chosen for the side.
  // Leave the roof and the side to find equilibrium under this same hull.
  if(Math.abs(p.tumbleRoll)<.0015&&Math.abs(rate)<.008)p.tumbleRoll=d.bankRate=0
  return result
}
