import { clamp } from './assists.js'
import {response} from './damping.js'
import { gravity } from './suspension.js'
import {frontShare,longitudinalGrip,driftGrip,linePressure} from './adrenaline.js'

const scrubAttack=response(12),scrubRelease=response(4.7)

// One equivalent driven/braked wheel per axle. Wheel speeds are tangential
// speeds at the tread (angular velocity times tyre radius), in m/s.
export function tire(d,p,setup,road,front,u,v,dt,boostFront,burn=0) {
  const load = front?d.frontLoad:d.rearLoad
  const rest = setup.mass*gravity*(front?setup.frontWeight:1-setup.frontWeight)
  const street=road.citySport&&!road.reverse
  const hot=road.preset==='adrenaline'&&!road.reverse&&!burn
  const split=burn?boostFront:hot?frontShare(d,setup):boostFront??setup.driveFront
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
  // scale is strictly positive; atan2(±0, scale) is exactly ±0.
  // Never apply a deadband to a small but real sideslip.
  const lateralWork=v!==0
  const alpha=lateralWork?Math.atan2(v,scale):v
  let response=alpha,recovery=1
  if(d.deflection!=null){
    // Integrate lateral tread flex over distance. Release old flex on a
    // reversal before building force in the other direction. No lateral
    // work can be supplied by a contact pushing in the slip direction.
    if(!lateralWork){
      // Zero slip releases flex of either sign; the same interpolation
      // evaluates to positive zero. Keep updating longitudinal slip and
      // the independent scrub/recovery state after a slide.
      response=0
    }else{
      const length=(front ? .46 : .68)*(.67+.33*setup.mass/1460)
      const k=1-Math.exp(-dt*Math.max(11,Math.abs(u))/length)
      const stored=front?d.frontFlex:d.rearFlex
      response=(alpha*stored>0?stored:0)*(1-k)+k*alpha
    }
    const before=front?d.frontSlide:d.rearSlide
    let sliding=0
    // Below either onset the authored scrub target is exactly zero. Do
    // not run an attack/release filter if its history is also empty.
    if(before!==0||Math.abs(alpha)>.087&&Math.abs(u)>2){
      const scrub=clamp((Math.abs(alpha)-.087)*4.3,0,1)*clamp((Math.abs(u)-2)/8,0,1)
      sliding=before+(scrub-before)*(scrub>before?scrubAttack(dt):scrubRelease(dt))
      recovery-=sliding*(hot ? .043 : street ? (front?.048:.105) : front ? .063 : .086)
    }
    if(front){d.frontFlex=load>0?response:0;d.frontSlide=sliding}
    else{d.rearFlex=load>0?response:0;d.rearSlide=sliding}
  }
  const drivenBurn=burn&&(front?split>.5:split<=.5)?burn:0
  const slideLimit=drivenBurn?1-drivenBurn*(.50*spinning):1
  const contact=load*setup.grip*recovery*clamp(road.grip??1,0,2)*balance*loadFactor*(1-.12*spinning)
  // The straight-line rear slick has a longitudinal peak, not extra
  // cornering grip. Its launch advantage fades as the contact patch slides.
  const bite=!front&&setup.rearDriveGrip&&!hot&&!road.reverse?
    (setup.rearDriveGrip-1)*p.boost*(1-p.handbrake)*clamp(1-Math.abs(alpha)*4,0,1):0
  let limit=hot?contact*longitudinalGrip(p,d):bite?contact*(1+bite):contact
  if(drivenBurn)limit*=slideLimit
  // A driven tyre's small straight-line footprint advantage is unloaded
  // on lift, braking, turning, wheel lift or once the launch has passed.
  const launch=!burn&&setup.launchBite&&fraction&&!hot&&!road.reverse&&!p.airborne&&u<42?
    p.boost*(1-p.handbrake)*clamp(1-5*p.brake,0,1)*clamp((42-u)/11,0,1)*
    clamp(1-5*Math.abs(p.steer)-5*Math.abs(alpha)-.8*Math.abs(d.yawRate),0,1):0
  if(launch)limit*=1+setup.launchBite*launch
  let corner=hot?contact*driftGrip(d,p,setup,front):contact
  // Recover the old Sport lateral balance without taking grip or engine
  // torque off the rear slick in a straight launch. Relative tuning offsets
  // still apply to the two axles. Do not apply this to the newer Pro tune.
  if(setup.splitDrift&&road.preset==='sport')corner*=1+(front?.075:-.075)/balance
  if(drivenBurn)corner*=slideLimit
  if(setup.compoundLong)limit*=setup.compoundLong
  const sideGrip=front?setup.compoundFront:setup.compoundRear
  if(sideGrip)corner*=sideGrip
  // The staggered ZXC Pro fronts still bite on entry. Only near their
  // lateral peak do they roll off instead of overpowering the loose rear.
  // This changes a tyre force, never the wheel angle or body yaw.
  if(front&&setup.proFrontFalloff&&road.preset==='pro'&&!road.reverse)
    corner*=1-setup.proFrontFalloff*Math.min(1,Math.abs(response)*5)
  // A wider peak gives Sport a progressive slide while keeping the rear
  // axle sensitive to trail braking and a lift under lateral load.
  let stiffness=street?(front?10.3:10.15):(front?9.5:10.4)
  const tireRate=front?setup.frontTireRate:setup.rearTireRate
  if(tireRate)stiffness*=tireRate
  const shape=street?1.35:1.43
  const side=lateralWork?-Math.sin(shape*Math.atan(stiffness*response)):-response
  const hand = front?0:hot?linePressure(d,p):p.handbrake
  let torque = d.axleTorque*fraction*(1-hand)*(1-(1-setup.diff)*skew)
  // Limit launch spin without erasing the driver's ability to kick out the rear.
  if(hot&&total>0)torque=Math.min(torque,setup.radius*limit*(.98-.48*side*side+.19*hand))
  // At walking speed the driven axle can spin several times faster than
  // the car. A progressive city clutch keeps some traction for turning.
  // The pedal still requests torque and the tyre ellipse still limits it.
  if(!drivenBurn&&setup.rearDriveGrip&&!front&&!hot&&!road.reverse&&torque>0&&total>0){
    // Meter driven wheel torque at the contact patch. Neither clutch map
    // commands a yaw angle or overwrites the actual wheel speed.
    if(setup.splitDrift&&(road.preset==='sport'||road.preset==='pro')){
      const pro=road.preset==='pro'
      // The unladen straight-line clutch retains the fast launch. Once
      // cornering loads the rear axle, leave lateral force in the budget.
      const bend=clamp(Math.abs(side)*1.8,0,1)
      const cap=limit*setup.radius*(1.012-(pro?.57:.42)*side*side+.105*hand)
      const slip=clamp((wheel-u)/scale*5.7,0,1)
      const clutch=1-bend+bend*(pro?.85+.15*slip:slip)
      torque-=Math.max(0,torque-cap)*clutch
    }else{
      const straight=(.43+.57*clamp(1-5*Math.abs(alpha)-.29*Math.abs(d.yawRate),0,1))*(1-hand)
      torque-=Math.max(0,torque-limit*setup.radius*1.012)*straight
    }
  }else if(!drivenBurn&&setup.driftPack&&!hot&&fraction&&total>0&&torque>0){
    // Meter the locked differential against the rear tyre's force budget.
    // The torque cut only intervenes in wheelspin, without adding energy.
    const bite=setup.radius*limit*(1.015-.42*side*side+.105*hand)
    torque-=Math.max(0,torque-bite)*clamp((wheel-u)/scale*5.7,0,1)
  }else if(!drivenBurn&&!setup.rearDriveGrip&&street&&road.streetClutch&&fraction&&total>0&&torque>0){
    const launch=clamp((21-u)/8,0,1)*clamp(1-Math.abs(p.slip)*4,0,1)
    const catchSlide=clamp((Math.abs(p.slip)-.105)*3.1,0,1)*
      clamp(1-p.slip*d.wheelAngle*5,0,1)*clamp(road.counterAssist??1,0,1)
    const hold=Math.max(launch,catchSlide)*(1-clamp(p.handbrake*5,0,1))
    const bite=setup.radius*limit*(1.025-.39*side*side-.105*catchSlide)
    torque-=Math.max(0,torque-bite)*hold
  }
  // A launch clutch limits wasteful wheelspin while pulling away straight.
  // It can only trim surplus drive torque, never add it to an undriven axle.
  if(launch&&torque>0&&total>0){
    // Pro deliberately leaves clutch slip for the driver to modulate.
    const blend=road.preset==='pro'?.62:1
    torque-=Math.max(0,torque-setup.radius*limit*1.013)*launch*blend
  }
  // Service brakes release pressure before lock. The hydraulic handbrake
  // bypasses this regulation and can stop the rear wheels altogether.
  let hydraulic=setup.mass*gravity*(hot?3.4:1.63)*bias*p.brake
  if(drivenBurn)hydraulic*=1-drivenBurn
  const service=(setup.brakeGain?hydraulic*setup.brakeGain:hydraulic)+d.overrun*fraction
  const brake = (road.freeFlight||p.airborne&&d.wheelImpulse!=null?service:Math.min(service,limit*(.96-.39*side*side)))+setup.mass*gravity*hand*(hot?3.1:1)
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
