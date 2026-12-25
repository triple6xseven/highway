import {tireSupport} from './air-chassis.js'
import {rollBodyContact} from './roll-contact.js'
import {hasBodyContactRules} from './version.js'
import { clamp, controls } from './assists.js'
import {lineLock,burnShare,holdAxle} from './burnout.js'
import { drivetrain } from './drivetrain.js'
import { tire } from './tires.js'
import { loadAxles, suspend } from './suspension.js'
import { activeSoloNitro, soloDriveShare } from './nitro.js'

const empty = Object.freeze({})
const wrap = a => a>Math.PI ? a-2*Math.PI : a< -Math.PI ? a+2*Math.PI : a

// All transient state belongs to this car. Reinitialising a restored
// checkpoint leaves the tyre speeds, yaw inertia and transmission intact.
export function initVehicle(p,modern=true,freeChassis=modern) {
  p.v??=0
  p.vx??=0
  p.x??=0
  p.s??=0
  p.heading??=Math.atan2(p.vx,p.v)
  p.yaw??=p.heading
  p.slip??=wrap(p.yaw-p.heading)
  p.roll??=0
  p.rollRate??=0
  p.pitch??=0
  p.pitchRate??=0
  p.steer??=0
  p.boost??=0
  p.brake??=0
  p.handbrake??=0
  p.nitro??=0
  p.tank??=1
  p.empty??=false
  p.rpm??=900
  p.gear??=1
  p.shift??=0
  if (!p.dynamics) {
    const u=p.v*Math.cos(p.yaw)+p.vx*Math.sin(p.yaw)
    p.dynamics = {
      longitudinal:u, lateral:p.vx*Math.cos(p.yaw)-p.v*Math.sin(p.yaw), yawRate:0,
      wheelAngle:0, ax:0, ay:0, frontSlip:0, rearSlip:0, frontLongSlip:0, rearLongSlip:0,
      frontLoad:0, rearLoad:0, transfer:0, frontLimit:0, rearLimit:0,
      frontFx:0, frontFy:0, rearFx:0, rearFy:0, frontWheel:u, rearWheel:u,
      turbo:0, torque:0, axleTorque:0, overrun:0, gradeForce:0, preLanding:0, landing:0, recovering:0
    }
    if(modern) resetContact(p.dynamics)
    // Presence selects free chassis dynamics; legacy checkpoints have no field.
    if(freeChassis)p.dynamics.wheelImpulse=0
  }
  return p
}

// Keep the old snapshot shapes intact. City warps clear the same transient
// states as a new launch. A normal spin or a pause keeps tyre memory.
export function resetContact(d){
  d.deflection=d.heaveRate=d.touchSpeed=d.airTime=d.flightGravity=0
  d.flightAngle=d.flightRate=d.bankRate=0
  if(d.wheelImpulse!=null)d.wheelImpulse=0
  if(d.endRate!=null)d.endRate=0
  d.frontFlex=d.rearFlex=d.frontSlide=d.rearSlide=d.support=0
}

// Vehicle body and velocity are independent. In the road frame p.v runs
// forward, p.vx right. Positive yaw and curvature both turn right.
export function stepVehicle(p,dt,command=empty,setup,road=empty) {
  if (!p.dynamics) initVehicle(p)
  const d=p.dynamics
  const cs=Math.cos(p.yaw), sn=Math.sin(p.yaw)
  const v=p.v, vx=p.vx
  const u=v*cs+vx*sn, w=vx*cs-v*sn
  // Collisions and catch-up can change speed discontinuously between ticks.
  if (Math.abs(u-d.longitudinal)>3) d.frontWheel=d.rearWheel=u
  d.longitudinal=u
  d.lateral=w
  const burn=lineLock(p,d,road,command)
  controls(p,d,command,setup,road,dt,burn)
  const extra=activeSoloNitro(road,p)
  drivetrain(p,d,setup,road,dt,extra,burn)
  // The Highway ribbon cannot roll backwards. Do not feed the surviving
  // sideways component of a backwards launch into a throttle-powered skate.
  // Leave pedal, existing wheel spin, genuine travelling slides and yaw alone.
  if(road.forwardClutch&&d.recovering&&v===0&&cs<0&&!p.airborne&&!burn){
    d.axleTorque=0
  }
  loadAxles(p,d,setup,road,dt)
  const boostFront=burn?burnShare(setup.driveFront):extra>0&&road.preset!=='adrenaline'?soloDriveShare(p,d,setup,extra):undefined
  const b=setup.wheelbase*setup.frontWeight
  const a=setup.wheelbase-b
  const steer=d.wheelAngle
  const c=Math.cos(steer), s=Math.sin(steer)
  const flying=p.airborne&&d.wheelImpulse!=null
  const spin=flying?d.frontWheel+d.rearWheel:0
  const side=w+a*d.yawRate
  tire(d,p,setup,road,true,u*c+side*s,side*c-u*s,dt,boostFront,burn)
  tire(d,p,setup,road,false,u,w-b*d.yawRate,dt,boostFront,burn)

  const brakeMoment=burn?holdAxle(p,d,setup,road,dt,burn,boostFront):0

  const frontY=d.frontFy*c+d.frontFx*s
  d.ax=(d.frontFx*c-d.frontFy*s+d.rearFx)/setup.mass
  d.ay=(frontY+d.rearFy)/setup.mass
  const moment=a*frontY-b*d.rearFy+brakeMoment
  const yawRate=d.yawRate
  d.yawRate+=moment/setup.inertia*dt
  const body=!p.airborne&&(p.tumbleRoll||d.bankRate)&&!p.prototype&&
    Math.abs(p.tumblePitch||0)<=.03&&hasBodyContactRules(road.version)
  if(flying){
    // No contact patch can pull the sprung body back to level in flight.
    // The torque exchanged with each equivalent wheel acts on the body.
    // Brake pedal held AFTER the wheels stop cannot keep pitching the car.
    const inertia=.17*setup.wheelbase**2+setup.cgHeight**2
    d.wheelImpulse=clamp(.024*setup.radius*(d.frontWheel+d.rearWheel-spin)/inertia,-.09,.09)
    d.flightRate+=d.wheelImpulse
  }else suspend(p,d,setup,dt,road,body)

  // Resolve forces in a fixed tangent before rotating into the next road
  // frame. Rotating velocity exactly avoids adding energy in tight bends.
  const speed=Math.sqrt(v*v+vx*vx)
  const resistance=(.6125*setup.drag*speed*speed+.014*(d.frontLoad+d.rearLoad))/setup.mass
  const bodyScrub=!body&&!p.airborne&&(p.tumbleRoll||p.tumblePitch)&&!p.prototype?5.4*(1-tireSupport(p.tumbleRoll,p.tumblePitch)):0
  const keep=1-clamp((resistance+bodyScrub)*dt/Math.max(.001,speed),0,1)
  // Static hold keeps a parked vehicle on an incline. At walking speed
  // after a spin, turn it forward before re-engaging the drivetrain.
  if (!burn&&!road.free&&Math.abs(p.yaw)>1.15) d.recovering=1
  // Crossing 180 degrees armed the ribbon's stalled-car recovery. A driver
  // who caught the slide at speed no longer needs it. Require travelling
  // forward, grip on both axles and small sideslip AND yaw velocity, so just
  // passing through the forward heading mid-rotation cannot clear the latch.
  if((road.brakePivot||road.rollingRecovery)&&d.recovering&&!body&&!p.airborne&&d.frontLoad>0&&d.rearLoad>0&&
    u>5&&v>5&&Math.abs(d.yawRate)<.35){
    const straight=Math.abs(p.yaw)<.30&&Math.abs(p.slip)<.08
    // A genuine forward catch may still be a shallow controlled slide.
    // Requiring perfectly straight tyres prevented another legal drift;
    // a spinning, airborne or wall-scraping car still cannot qualify.
    const controlled=road.controlledRecovery&&Math.abs(p.yaw)<.60&&Math.abs(p.slip)<.42&&
      Math.abs(p.heading)<.22&&(p.railGap==null||p.railGap>.05)&&p.impact<.02
    if(straight||controlled)d.recovering=0
  }
  if (!body&&!burn&&!p.airborne && speed<.28) {
    if (d.recovering || (p.boost<.01 && (p.brake>.03 || p.handbrake>.03 || speed<.05))) {
      p.v=p.vx=p.heading=d.longitudinal=d.lateral=d.frontWheel=d.rearWheel=d.yawRate=0
      if (d.recovering) {
        p.yaw-=clamp(p.yaw,-3*dt,3*dt)
        if (!p.yaw) d.recovering=0
      }
      p.slip=p.yaw
      return p
    }
  }
  let forward=v*keep+dt*(d.ax*cs-d.ay*sn+d.gradeForce/setup.mass)
  const bank=p.airborne&&d.deflection!=null?0:(road.crossSlope||0)
  let right=vx*keep+dt*(d.ay*cs+d.ax*sn-bank*9.81)
  if(body){
    const skid=rollBodyContact(p,setup,road,dt,forward*cs+right*sn,right*cs-forward*sn,1-tireSupport(p.tumbleRoll,p.tumblePitch))
    forward=skid.u*cs-skid.w*sn
    right=skid.w*cs+skid.u*sn
  }
  // The city advances both axes in the body's initial tangent, including
  // signed reverse travel. Its caller rotates the displacement back to XZ.
  if(road.free){
    p.yaw=wrap(.5*(yawRate+d.yawRate)*dt)
    p.v=forward
    p.vx=right
    p.x+=.5*(vx+right)*dt
    p.s+=.5*(v+forward)*dt
    const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
    d.longitudinal=forward*c+right*s
    d.lateral=right*c-forward*s
    return p
  }
  const k=road.curvature||0
  const ds=Math.max(0,.5*(v+forward)*dt/Math.max(.2,1-k*p.x))
  const turn=k*ds
  const cos=Math.cos(turn), sin=Math.sin(turn)
  p.yaw=wrap(p.yaw+.5*(yawRate+d.yawRate)*dt-turn)
  p.v=Math.max(0,forward*cos+right*sin)
  p.vx=right*cos-forward*sin
  p.x+=.5*(vx+p.vx)*dt
  p.s+=ds

  p.heading=Math.atan2(p.vx,p.v)
  p.slip=wrap(p.yaw-p.heading)
  const endC=Math.cos(p.yaw), endS=Math.sin(p.yaw)
  d.longitudinal=p.v*endC+p.vx*endS
  d.lateral=p.vx*endC-p.v*endS
  return p
}
