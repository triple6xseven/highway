import { clamp } from './assists.js'

export const gravity = 9.81

// Squared radii of gyration around the ground-level roll and pitch axes.
const rollInertia = car => .21*car.track**2+car.cgHeight**2
const pitchInertia = car => .10*car.wheelbase**2+car.cgHeight**2

export function loadAxles(p,d,setup,road,dt) {
  const slope = road.slope||0
  const cosine = 1/Math.sqrt(1+slope*slope)
  d.gradeForce = -setup.mass*gravity*slope*cosine
  if (p.airborne) {
    d.preLanding = Math.max(0,p.v*slope-(p.airV||0))
    d.landing = d.frontLoad = d.rearLoad = d.transfer = 0
    return
  }
  if (d.preLanding>0) {
    d.landing = Math.min(1.3*gravity,d.preLanding*2)
    d.preLanding = 0
  }
  const normal = clamp(gravity*cosine+(road.vertical||0)*p.v*p.v*cosine**3+d.landing,0,3*gravity)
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
