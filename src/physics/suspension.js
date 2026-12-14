import { clamp } from './assists.js'

export const gravity = 9.81

// Squared radii of gyration around the ground-level roll and pitch axes.
const rollInertia = car => .21*car.track**2+car.cgHeight**2
const pitchInertia = car => .10*car.wheelbase**2+car.cgHeight**2

// Relative body travel in metres, positive at droop. Damper load acts
// through the sprung chassis while a faster path carries tyre deflection.
// Airborne wheels can extend, but the road cannot pull a flying car down.
function heave(d,setup,dt,accel,free){
  const w=setup.stiffness*1.22
  const stop=free ? .055 : 0
  const spring=w*w*(stop-d.deflection)
  const damper=2*setup.damping*w*(d.heaveRate>0?1.06:.83)
  const force=spring-damper*d.heaveRate
  d.heaveRate+=dt*(force-accel)
  d.deflection+=dt*d.heaveRate
  if(d.deflection<-.131){d.deflection=-.131;d.heaveRate=Math.max(0,d.heaveRate)}
  if(d.deflection>.081){d.deflection=.081;d.heaveRate=Math.min(0,d.heaveRate)}
  return force
}

// Touchdown velocity is relative to the arriving road. Long jumps on a
// descending road can be kinder than a short jump onto a rising surface.
export function touchdown(p,closing,pitchError){
  const d=p.dynamics
  const shock=clamp(closing,0,32)
  d.preLanding=d.touchSpeed=shock
  const kick=Math.min(1,shock/8)
  p.pitchRate+=clamp(pitchError*3.1,-.98,.98)*kick
  p.rollRate+=clamp(shock*.052*Math.sin(p.slip||0),-.76,.76)
  // Soft compression absorbs most vertical energy. Lateral scrub scales
  // with the difference between the tyre plane and the travel direction.
  return Math.min(.13,shock*(.0011+.003*Math.abs(Math.sin(p.slip||0))+.00022*shock))
}

export function loadAxles(p,d,setup,road,dt) {
  const slope = road.slope||0
  const cosine = 1/Math.sqrt(1+slope*slope)
  const modern=d.deflection!=null
  d.gradeForce = -setup.mass*gravity*slope*cosine
  if (p.airborne) {
    if(modern){
      d.gradeForce=d.support=0
      d.airTime+=dt
      heave(d,setup,dt,0,true)
    }
    d.preLanding = Math.max(0,p.v*slope-(p.airV||0))
    d.landing = d.frontLoad = d.rearLoad = d.transfer = 0
    return
  }
  if (d.preLanding>0) {
    d.landing = Math.min(1.3*gravity,d.preLanding*2)
    if(modern){
      d.heaveRate-=Math.min(3.35,d.preLanding*.26)
      d.touchSpeed=d.preLanding
    }
    d.preLanding = 0
  }
  let accel=road.normalAccel??((road.vertical||0)*p.v*p.v*cosine**3)
  if(modern){
    d.airTime=0
    accel=clamp(accel,-gravity*1.8,gravity*2.35)
    const sensed=heave(d,setup,dt,clamp(accel,-gravity,gravity*1.72),false)
    // Keep an immediate load path on sharp edges. A hard landing transfers
    // energy into rebound instead of returning full steady grip instantly.
    accel=.70*accel+.30*sensed
  }
  const normal = clamp(gravity*cosine+accel+d.landing,0,3*gravity)
  if(modern)d.support=normal/gravity
  d.landing *= Math.exp(-dt*setup.stiffness)
  // Use the previous contact acceleration, not gravity on the incline.
  // The spring carries the slower part of the transfer, the links the rest.
  const spring = setup.stiffness**2
  const damper = 2*setup.stiffness*setup.damping
  const pitch = .62*d.ax*setup.cgHeight+.38*pitchInertia(setup)*(spring*p.pitch+damper*p.pitchRate)
  const roll = .62*d.ay*setup.cgHeight+.38*rollInertia(setup)*(spring*p.roll+damper*p.rollRate)
  // Active anti-squat keeps both axles loaded under the city launch motor.
  const lever=road.preset==='adrenaline'?.31:1
  const front = clamp(setup.frontWeight*normal-lever*pitch/setup.wheelbase,
    .055*normal,.945*normal)
  d.frontLoad = setup.mass*front
  d.rearLoad = setup.mass*(normal-front)
  d.transfer = clamp(setup.mass*roll/setup.track,-.48*setup.mass*normal,.48*setup.mass*normal)
}

export function suspend(p,d,setup,dt) {
  const w = setup.stiffness
  const damper = 2*w*setup.damping
  const roll = d.ay*setup.cgHeight/rollInertia(setup)
  const pitch = d.ax*setup.cgHeight/pitchInertia(setup)
  p.rollRate += (roll-w*w*p.roll-damper*p.rollRate)*dt
  p.pitchRate += (pitch-w*w*p.pitch-damper*p.pitchRate)*dt
  p.roll += p.rollRate*dt
  p.pitch += p.pitchRate*dt
}
