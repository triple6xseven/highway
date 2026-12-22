// The extra rigid pitch coordinate is separate from the filtered deck attitude
// and sprung pitch. Drive3 and older tapes have neither field. All quantities
// below are per unit mass; an impulse is J/m, inertia is I/m (metres squared).
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const tau=Math.PI*2
const angle=a=>a>Math.PI?a-tau:a< -Math.PI?a+tau:a
export const pitchRadius2=s=>.17*s.wheelbase**2+s.cgHeight**2

// A collision force normal acting below the CG brakes the nose downward;
// above CG it has the opposite sign. On the road the opposite axle still
// supports the car, so a small bump compresses the suspension, not a flip.
export function endStrike(p,s,heightArm,dv){
  if(p.tumblePitch==null||p.dynamics.endRate==null||!dv)return false
  const d=p.dynamics,k=pitchRadius2(s),impulse=heightArm*dv
  if(p.airborne){
    const omega=impulse/k
    if(!p.tumblePitch&&!d.endRate&&Math.abs(omega)<.32)return false
    d.endRate=clamp(d.endRate+omega,-7,7)
    return true
  }
  const axle=s.wheelbase*(impulse<0?1-s.frontWeight:s.frontWeight)
  const pivot=k+axle*axle+s.cgHeight**2
  const omega=impulse/pivot
  if(!p.tumblePitch&&!d.endRate&&
    .5*pivot*omega**2<9.81*(Math.hypot(axle,s.cgHeight)-s.cgHeight))return false
  d.endRate=clamp(d.endRate+omega,-7,7)
  return true
}

// Swept roof contact from below. Signed lever is the longitudinal centre of
// the actual roof/overhang overlap, not whichever edge of the box is nearest.
// A broad, centred ceiling reflects vertical speed without inventing torque.
// A small overlap over the bonnet rotates the chassis rather than also giving
// it the full centred vertical rebound. Only resolve a closing contact once.
export function undersideStrike(p,s,lever){
  const d=p.dynamics,k=pitchRadius2(s)
  const incoming=p.airV+lever*d.endRate
  if(incoming<=0)return
  // Retain the released .32 vertical restitution for a centred hit.
  // Only an actual longitudinal offset should add end-over-end momentum.
  if(lever===0){p.airV=-incoming*.32;return}
  const j=1.32*incoming/(1+lever*lever/k)
  p.airV-=j
  d.endRate=clamp(d.endRate-j*lever/k,-7,7)
}

export function flyEnd(p,dt,wind){
  const d=p.dynamics
  if(!d.endRate)return
  d.endRate*=1-dt*(.06+.10*wind)
  p.tumblePitch=angle(p.tumblePitch+d.endRate*dt)
}

// Height of the mass centre when rocking over a rounded end. Its derivative
// sets the signed moment arm for gravity (and for the arriving normal
// impulse). There is no stable nose-standing pose or auto-righting timer.
// End2 shortened both upper ends as soon as the roof pointed downward;
// when the side of the bumper was lowest this discontinuously changed H.
// The successor picks length by the direction of the longitudinal normal,
// independently of which side of the vertical axis is pointing down. Thus
// every semi-axis changes only where its squared coefficient vanishes.
const endLength=(s,sin,down,continuous)=>(down||continuous)?s.wheelbase*(sin<0?1-s.frontWeight:s.frontWeight):s.wheelbase*.46
function contactArm(a,s,continuous){
  const sin=Math.sin(a),cos=Math.cos(a)
  const h=cos>=0?s.cgHeight:1.28-s.cgHeight
  const l=endLength(s,sin,cos>=0,continuous)
  return -(l*l-h*h)*sin*cos/Math.hypot(l*sin,h*cos)
}
export function landEnd(p,s,shock,gradeError,continuous=false){
  const d=p.dynamics
  if(!p.tumblePitch&&!d.endRate)return
  const arm=contactArm(p.tumblePitch+gradeError,s,continuous),k=pitchRadius2(s)
  const j=Math.max(0,shock-arm*d.endRate)/(1+arm*arm/k)
  d.endRate=clamp((d.endRate+j*arm/k)*.73,-7,7)
}
export function settleEnd(p,s,dt,continuous=false){
  const d=p.dynamics,a=p.tumblePitch
  const arm=contactArm(a,s,continuous),upright=Math.abs(a)<Math.PI/2
  const target=upright?0:Math.sign(a)*Math.PI
  const near=angle(a-target),h=upright?s.cgHeight:1.28-s.cgHeight
  const k=pitchRadius2(s)+h*h+(.5*s.wheelbase)**2
  const damping=Math.abs(near)<.18?4.8:.35
  d.endRate=clamp(d.endRate+(9.81*arm/k-damping*d.endRate)*dt,-7,7)
  p.tumblePitch=angle(a+d.endRate*dt)
  if(Math.abs(near)<.0015&&Math.abs(d.endRate)<.008){
    p.tumblePitch=target
    d.endRate=0
  }
}

// Extra CG-to-plane clearance when an end rather than the tyres leads a
// descent. Angular motion is resolved by landEnd; do not allow an early
// landing on the way up or lift a parked car into a new jump.
export function endTouches(p,s,height,closing,continuous=false){
  if(height<=0)return true
  if(!s||closing<0)return false
  // Do not lose the lateral support when endwise rotation crosses zero.
  if(continuous&&p.tumblePitch!=null&&p.tumbleRoll)return height+s.cgHeight<=combinedLever(p,s,true).y
  if(!p.tumblePitch)return false
  if(!continuous&&bothAxes(p))return height+s.cgHeight<=combinedLever(p,s,false).y
  const sin=Math.sin(p.tumblePitch),cos=Math.cos(p.tumblePitch)
  const h=cos>=0?s.cgHeight:1.28-s.cgHeight
  const l=endLength(s,sin,cos>=0,continuous)
  return height+s.cgHeight<=Math.hypot(l*sin,h*cos)
}

// Both coordinates share one centre of mass and ONE first-contact impulse.
// This is an ellipsoidal support approximation (not two separate landings).
// Its gravity moments are the negative derivatives of the same height H.
const lever={roll:0,end:0,y:0}
function combinedLever(p,s,continuous){
  const r=p.tumbleRoll,e=p.tumblePitch
  const sr=Math.sin(r),cr=Math.cos(r),se=Math.sin(e),ce=Math.cos(e)
  const down=cr*ce>0,h=down?s.cgHeight:1.28-s.cgHeight,w=.5*s.track
  const l=endLength(s,se,down,continuous)
  const cross=w*w*sr*sr+h*h*cr*cr
  const y=Math.sqrt(cross*ce*ce+l*l*se*se)
  lever.y=y;lever.roll=-(w*w-h*h)*sr*cr*ce*ce/y
  lever.end=-(l*l-cross)*se*ce/y
  return lever
}
export function bothAxes(p){
  return Math.abs(p.tumblePitch)>.03&&Math.abs(p.tumbleRoll)>.03
}
export function landBoth(p,s,shock,k,continuous=false){
  const d=p.dynamics,c=combinedLever(p,s,continuous),j=pitchRadius2(s)
  const relative=shock-c.roll*d.bankRate-c.end*d.endRate
  const dv=Math.max(0,relative)/(1+c.roll*c.roll/k+c.end*c.end/j)
  d.bankRate=clamp(.72*(d.bankRate+dv*c.roll/k),-8,8)
  d.endRate=clamp(.73*(d.endRate+dv*c.end/j),-7,7)
}
export function settleBoth(p,s,dt,k,continuous=false){
  const d=p.dynamics,c=combinedLever(p,s,continuous),h2=c.y*c.y
  d.bankRate=clamp(d.bankRate+(9.81*c.roll/(k+h2+c.roll*c.roll)-1.4*d.bankRate)*dt,-9,9)
  d.endRate=clamp(d.endRate+(9.81*c.end/(pitchRadius2(s)+h2+c.end*c.end)-1.4*d.endRate)*dt,-7,7)
  p.tumbleRoll=angle(p.tumbleRoll+d.bankRate*dt)
  p.tumblePitch=angle(p.tumblePitch+d.endRate*dt)
  if(Math.abs(Math.abs(p.tumblePitch)-Math.PI)<.0015&&Math.abs(d.endRate)<.008){
    p.tumblePitch=Math.sign(p.tumblePitch)*Math.PI;d.endRate=0
  }
  if(Math.abs(Math.abs(p.tumbleRoll)-Math.PI)<.0015&&Math.abs(d.bankRate)<.008){
    p.tumbleRoll=Math.sign(p.tumbleRoll)*Math.PI;d.bankRate=0
  }
}
