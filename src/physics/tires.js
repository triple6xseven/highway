import { clamp } from './assists.js'
import { gravity } from './suspension.js'
import {frontShare,longitudinalGrip,driftGrip,linePressure} from './adrenaline.js'

// One equivalent driven/braked wheel per axle. Wheel speeds are tangential
// speeds at the tread (angular velocity times tyre radius), in m/s.
export function tire(d,p,setup,road,front,u,v,dt) {
  const load = front?d.frontLoad:d.rearLoad
  const rest = setup.mass*gravity*(front?setup.frontWeight:1-setup.frontWeight)
  const hot=road.preset==='adrenaline'&&!road.reverse
  const split=hot?frontShare(d,setup):setup.driveFront
  const fraction = front?split:1-split
  const bias = front?setup.brakeBias:1-setup.brakeBias
  const balance = front?1+setup.balance:1-setup.balance
  const total = d.frontLoad+d.rearLoad
  // Fractional left/right load imbalance. An open differential is limited
  // by the unloaded wheel. A locked one transfers more torque to the outer.
  const skew = 2*Math.abs(d.transfer)/Math.max(1,total)
  const loadFactor = clamp(1+.10*(1-load/rest)-.10*skew*skew,.7,1.10)
  const wheel = front?d.frontWheel:d.rearWheel
  const scale = Math.sqrt(u*u+12)
  const spinning = clamp((Math.abs(wheel-u)/scale-.14)*2,0,1)
  const contact=load*setup.grip*clamp(road.grip??1,0,2)*balance*loadFactor*(1-.12*spinning)
  const limit=hot?contact*longitudinalGrip(p,d):contact
  const corner=hot?contact*driftGrip(d,p,setup,front):contact
  const alpha = Math.atan2(v,scale)
  const side = -Math.sin(1.43*Math.atan((front?9.5:10.4)*alpha))
  const hand = front?0:hot?linePressure(d,p):p.handbrake
  let torque = d.axleTorque*fraction*(1-hand)*(1-(1-setup.diff)*skew)
  // Limit launch spin without erasing the driver's ability to kick out the rear.
  if(hot&&total>0)torque=Math.min(torque,setup.radius*limit*(.98-.48*side*side+.19*hand))
  // Service brakes release pressure before lock. The hydraulic handbrake
  // bypasses this regulation and can stop the rear wheels altogether.
  const service = setup.mass*gravity*(hot?3.4:1.63)*bias*p.brake+d.overrun*fraction
  const brake = Math.min(service,limit*(.96-.39*side*side))+setup.mass*gravity*hand*(hot?3.1:1)
  const mass = .024*setup.mass
  // The implicit linear longitudinal stiffness keeps wheel inertia stable
  // near rest. A finite reference speed also regularises the slip angles.
  const spring = 10*limit/scale
  const free = wheel+dt*torque/(mass*setup.radius)
  const stopping = -clamp(u*spring,-limit,limit)*dt/mass
  const braked = free+clamp(stopping-free,-brake*dt/mass,brake*dt/mass)
  const demand = spring*(braked-u)/(1+dt*spring/mass)
  // Smooth peak followed by a lower sliding force. Both inputs use the
  // same friction circle. Sustained wheelspin or lock-up costs side grip.
  const lateral = side*corner
  const sideDemand = side*limit
  const combined = demand*demand+sideDemand*sideDemand
  const share = combined>limit*limit ? limit/Math.sqrt(combined) : 1
  const fx = demand*share
  const fy = lateral*share
  let next = braked-fx*dt/mass
  if (brake>0 && next*free<0) next=0
  if (front) {
    d.frontFx=fx
    d.frontFy=fy
    d.frontLimit=limit
    d.frontWheel=next
    d.frontSlip=alpha
    d.frontLongSlip=(next-u)/scale
  } else {
    d.rearFx=fx
    d.rearFy=fy
    d.rearLimit=limit
    d.rearWheel=next
    d.rearSlip=alpha
    d.rearLongSlip=(next-u)/scale
  }
}
