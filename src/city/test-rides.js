import {angle,clamp,elevation,smooth,wrap} from './atlas.js'
import {walls} from './walls.js'

// City test fleet. IDs are local to the hangar, never garage or board IDs.
// World velocity is in metres per second. Positive pitch raises the nose,
// a negative bank tips the right wing down. All integration runs at 120 Hz.
export const bike=1,heli=2,plane=3
export const rideNames=['Garage car','Volt','Halcyon','Comet']
export const rideValid=id=>Number.isInteger(id)&&id>=bike&&id<=plane
const follow=(a,b,k,dt)=>a+(b-a)*-Math.expm1(-k*dt)
const unit=v=>clamp(Number.isFinite(v)?v:0,0,1)
const g=9.81
const trimSpeed=43
const ceiling=118

// Separate streets leave room to launch together. Both aircraft take off
// from the ground, with the local grade contributing to launch velocity.
export function strip(id,seat){
  const x=[-120,0,120,240][seat]??-120
  return {x,z:id===bike?108:232,azimuth:0}
}

function power(p,cmd,dt){
  const stop=unit(cmd.brake),button=unit(cmd.handbrake)
  const throttle=cmd.nitro&&!stop?1:unit(cmd.throttle)
  const intent=clamp(cmd.steer||0,-1,1)
  p.steer=follow(p.steer,intent,p.prototype===bike?17:8,dt)
  p.boost=follow(p.boost,throttle*(1-stop),15,dt)
  p.brake=follow(p.brake,stop,20,dt)
  p.handbrake=follow(p.handbrake,button,18,dt)
  if(!cmd.nitro||stop){
    p.empty=false
    p.tank=Math.min(1,p.tank+dt*.116)
  }
  const ignite=cmd.nitro&&!stop&&!p.empty&&p.tank>0
  if(ignite){
    p.tank=Math.max(0,p.tank-dt*.24)
    if(p.tank===0)p.empty=true
  }
  p.nitro=follow(p.nitro,ignite?1:0,16,dt)
}

// At low speed the bars dominate. At speed the steering demand rolls
// the bike onto a cambered tyre. The lateral demand competes for rear
// traction with acceleration and the rear brake. In flight only the
// existing city pitch integrator can change the attitude.
export function rideBike(game,dt,command){
  const p=game.player,d=p.dynamics
  power(p,command,dt)
  const c=Math.cos(p.azimuth),s=Math.sin(p.azimuth)
  const forward=p.mx*s-p.mz*c,side=p.mx*c+p.mz*s
  const speed=Math.max(0,forward)
  const rear=p.handbrake
  const wet=game.weather?.grip??1
  const grip=Math.max(.35,wet*(1-.28*p.loose))
  const available=12.9*grip
  const desired=-p.steer*smooth(1,11,speed)*(.88-.21*smooth(26,61,speed))
  const bank=desired*(1-.21*rear)
  const suspension=p.airborne?.19:1
  const damping=13.8*dt*suspension
  p.rollRate+=((bank-p.roll)*84*suspension)*dt-p.rollRate*damping
  p.roll=clamp(p.roll+p.rollRate*dt,-1.05,1.05)
  const low=p.steer*clamp(forward*.299,-1.2,1.62)
  const high=-g*Math.tan(p.roll)/Math.max(6,speed)
  const yaw=low+(high-low)*smooth(3.2,12,speed)
  const turn=yaw*(1+.68*rear*grip)
  d.yawRate=follow(d.yawRate,turn,p.airborne?.65:12,dt)
  const drive=(12.4+5.9*p.nitro)*p.boost/(1+.00027*speed*speed)
  const resistance=.55+.00106*speed*speed
  const braking=(14.5*p.brake+6.6*rear)*grip
  const traction=clamp(drive-braking,-available,available*(1+.24*p.nitro))
  const ax=traction-resistance-g*game.surface.slope
  const next=p.airborne?forward:p.reverse?clamp(forward-4*p.boost*dt+dt*(.9+braking),-4,0):Math.max(0,forward+ax*dt)
  const lateralGrip=available*(1-.62*rear)*Math.sqrt(Math.max(.33,1-.48*(traction/available)**2))
  const fy=clamp(forward*d.yawRate-side*7.9,-lateralGrip,lateralGrip)
  const vx=side+dt*(p.airborne?0:fy)
  d.ax=p.airborne?0:ax;d.ay=p.airborne?0:fy
  d.longitudinal=next;d.lateral=vx
  d.wheelAngle=p.steer*(.42-.35*smooth(2,20,speed))
  d.frontWheel=next
  d.rearWheel=next*(1-.92*rear)
  p.mx=next*s+vx*c;p.mz=-next*c+vx*s
  p.azimuth=angle(p.azimuth+d.yawRate*dt)
  p.x=wrap(p.x+p.mx*dt);p.z=wrap(p.z+p.mz*dt)
  p.s+=Math.hypot(p.mx,p.mz)*dt
  const lift=.242*p.nitro*smooth(2,10,speed)*(1-smooth(24,44,speed))*(1-unit(Math.abs(p.roll)*2))
  p.pitch=follow(p.pitch,lift-.062*p.brake,p.airborne?2.5:8.2,dt)
  p.gear=Math.min(6,1+Math.floor(speed/12))
  p.rpm=follow(p.rpm,1500+Math.min(12900,345*speed/Math.pow(p.gear,.66)+p.boost*2500),14,dt)
  d.axleTorque=traction*90
  // Return the fork to its static position between ground impulses.
  d.heaveRate+=(-205*d.deflection-18*d.heaveRate)*dt
  d.deflection=clamp(d.deflection+dt*d.heaveRate,-.13,.08)
}

function rotorcraft(p,dt){
  const speed=Math.hypot(p.mx,p.mz)
  const stick=p.steer,thrust=p.boost
  const yaw=stick*(1.71-.89*smooth(2,38,speed))
  const d=p.dynamics
  d.yawRate=follow(d.yawRate,yaw,5.6,dt)
  p.azimuth=angle(p.azimuth+d.yawRate*dt)
  const s=Math.sin(p.azimuth),c=Math.cos(p.azimuth)
  const side=p.mx*c+p.mz*s,forward=p.mx*s-p.mz*c
  const collective=clamp(p.handbrake-p.brake,-1,1)
  const launch=thrust*smooth(0,.27,thrust)*(1-smooth(1.5,10,p.airY))
  const climb=collective*(collective>0?16:12)+(1-p.brake)*launch*8
  const lift=g+clamp((climb-p.airV)*2.85,-g*.92,14)
  p.airV+=(lift-g)*dt
  const target=thrust*(36+21*p.nitro)*smooth(.12,2.1,p.airY)
  const ax=clamp((target-forward)*(1.08+1.6*p.brake),-19,13+9*p.nitro)
  const ay=clamp(-side*2.35,-21,21)
  p.mx+=dt*(ax*s+ay*c)
  p.mz+=dt*(ay*s-ax*c)
  p.airPitch=follow(p.airPitch,-.012*ax-.085*thrust,5,dt)
  p.bank=follow(p.bank,clamp(-.021*ay-.16*stick*smooth(0,8,speed),-.53,.53),5.5,dt)
  p.rpm=follow(p.rpm,3800+900*thrust+340*Math.abs(collective),4,dt)
}

function aerobatic(p,dt){
  const d=p.dynamics
  const cruise=p.airborne?trimSpeed:0
  const desired=cruise+(59-cruise)*p.boost+26*p.nitro
  const prior=Math.hypot(p.mx,p.mz)
  const engine=clamp((desired-prior)*.57,-5.7,12.6+p.nitro*8)
  const speed=Math.max(0,prior+dt*(engine-14*p.brake-g*Math.sin(p.airPitch)))
  const flying=smooth(12,26,speed)
  const bank=-p.steer*1.03*flying
  p.roll=follow(p.roll,bank,5.5,dt)
  if(p.handbrake>.55&&!p.rollLatch&&!p.barrel&&p.airY>5&&speed>18){
    p.barrel=.001
    p.spinDir=p.steer<-.08?1:-1
  }
  if(p.handbrake>.55)p.rollLatch=true
  else if(p.handbrake<.3)p.rollLatch=false
  if(p.barrel){
    p.barrel+=dt/1.03
    if(p.barrel>=1){p.barrel=0;p.stunts++}
  }
  const spin=p.spinDir*Math.PI*2*smooth(0,1,p.barrel)
  p.bank=angle(p.roll+spin)
  const yaw=-g*Math.tan(p.roll)/Math.max(15,speed)+p.steer*(.29+.54*(1-flying))*smooth(0,6,speed)
  d.yawRate=follow(d.yawRate,yaw,5,dt)
  p.azimuth=angle(p.azimuth+d.yawRate*dt)
  // Below flying speed lift falls with airspeed squared. The hands-off
  // trim holds a level cruise while throttle and brake command climb/dive.
  const stall=clamp(1-speed*speed/484,0,1)
  const command=(.385*p.boost-.5*p.brake)*flying
  const nose=command*(1-smooth(92,118,p.altitude))-.28*stall*smooth(0,4,p.airY)
  const pitch=p.brake>.09?Math.min(nose,command):nose
  p.airPitch=follow(p.airPitch,pitch,3.8,dt)
  const sink=stall*g+Math.abs(Math.sin(spin))*.86
  p.airV+=dt*(clamp((speed*Math.tan(p.airPitch)-p.airV)*2.9,-19,18)-sink)
  p.mx=speed*Math.sin(p.azimuth)
  p.mz=-speed*Math.cos(p.azimuth)
  p.rpm=follow(p.rpm,1100+speed*45+1280*p.boost,5.5,dt)
}

export function fly(game,dt,command,floorAt){
  const p=game.player,oldY=p.altitude
  // A grounded craft is carried by the road as it rises. Cancelling
  // vertical velocity every tick pins the wheels to uphill gradients.
  if(!p.airborne&&p.prototype===plane)p.airV=game.ground.gx*p.mx+game.ground.gz*p.mz
  power(p,command,dt)
  if(p.prototype===heli)rotorcraft(p,dt)
  else aerobatic(p,dt)
  const dx=p.mx*dt,dz=p.mz*dt
  p.x=wrap(p.x+dx);p.z=wrap(p.z+dz)
  p.s+=Math.hypot(dx,dz)
  // Ease out vertical thrust before the edge of the loaded airspace.
  if(p.airV>0)p.airV=Math.min(p.airV,(ceiling-p.altitude)*2.5)
  p.altitude+=p.airV*dt
  const ground=floorAt(p.x,p.z,Math.max(oldY,p.altitude),game.ground,game.streets?.shelters)
  const skim=!p.airborne&&p.prototype===plane&&Math.hypot(p.mx,p.mz)<19
  if(p.altitude<=ground.y+1e-5||skim&&p.altitude-ground.y<.15){
    const landing=ground.gx*p.mx+ground.gz*p.mz-p.airV
    if(p.airborne&&p.flight>.25){
      p.landings++
      p.landAt=game.time
      p.dynamics.touchSpeed=Math.max(0,landing)
      if(landing>9){
        p.impact=clamp(landing/25,0,1)
        p.impactSpeed=landing
        p.hits=++game.hits
        p.mx*=.76;p.mz*=.76
      }
    }
    p.altitude=ground.y
    p.airV=0
    p.airborne=false
    p.flight=0
  }else{
    p.airborne=true
    p.flight+=dt
  }
  walls(game,oldY)
  if(p.impact>.72){
    p.airV=Math.max(0,p.airV)
    p.barrel=0
  }
  p.airY=clamp(p.altitude-elevation(p.x,p.z),0,140)
  p.grade=0
  p.v=Math.hypot(p.mx,p.mz)
  p.vx=p.mx*Math.cos(p.azimuth)+p.mz*Math.sin(p.azimuth)
  p.yaw=p.azimuth
  p.heading=p.v>.25?Math.atan2(p.mx,-p.mz):p.azimuth
  p.slip=angle(p.azimuth-p.heading)
  if(p.prototype===plane)p.roll=clamp(p.roll,-1.03,1.03)
}
