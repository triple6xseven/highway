import {response} from './damping.js'

// Assists act through the steering rack and engine. Neither writes the
// vehicle's pose, velocity, yaw rate or slip.
export const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x))
const unit = x => Number.isFinite(x) ? clamp(x,0,1) : 0
const throttle=response(22),streetThrottle=response(36),hotThrottle=response(51)
const brakePedal=response(32),handbrake=response(26)
const nitro=response(18),hotNitro=response(37)
const windUp=response(17),windDown=response(3.1)
const mix=(x,target,gain)=>x+(target-x)*gain

// The front rack casters into the local flow. Fast rotation asks for
// opposite lock, while lateral load and drive torque free the rear axle.
// The wheel is still rate limited and the tyres generate the yaw moment.
function streetRack(p,d,road,steer,limit,setup,dt){
  const u=Math.max(0,d.longitudinal)
  const speed=unit((u-3)/10)
  const slip=Math.abs(p.slip)
  const load=unit((Math.abs(d.ay)-4)/10)
  const flick=unit(-steer*d.ay*.10)
  const turn=unit((Math.abs(steer)-.43)*2.1)
  const pressure=unit(p.boost*.95+.7*p.brake+.68*p.handbrake+.27)
  const work=unit((slip-.021)*7.5+.72*load)
  const heat=Math.max(p.handbrake,Math.max(flick*.82,turn*pressure)*work)*speed
  d.breakaway=mix(d.breakaway||0,heat,heat>(d.breakaway||0)?windUp(dt):windDown(dt))
  const caster=unit(road.counterAssist??1)*speed
  const slide=unit(slip*4.2)
  const lock=setup.lock+slide*.178
  const base=Math.min(setup.lock,limit*(1+.33*turn)+turn*.042)
  // As the wheels self-align the driver can hold the pedal down through the
  // turn or countersteer further to unwind before the next apex.
  const effort=steer*(base+(Math.min(.20,base*1.95)-base)*slide)
  const flow=(1.008+.10*unit((slip-.345)*4.3))*p.slip+(.05+.018*slide)*d.yawRate
  const catchUp=unit(slip*3.3)*unit(steer*-Math.sign(p.slip))
  const request=effort-caster*flow-.19*catchUp*Math.sign(p.slip)
  return clamp(request,-lock,lock)
}

// On city streets, a fully pressed arrow need not keep asking for extra
// front slip once the rear axle is moving out. Predict the growth of
// sideslip from the actual lateral acceleration and yaw velocity. Only
// trim lock in the direction of the spin, leaving opposite lock available.
function cityCaster(d,p,setup,steer,target,road){
  const u=d.longitudinal
  if(u<3||p.airborne||!d.rearLoad)return target
  const rear=setup.wheelbase*setup.frontWeight
  const front=setup.wheelbase-rear
  const rate=d.yawRate-d.ay/Math.max(6,u)
  const tail=Math.atan2(rear*d.yawRate-d.lateral,u)
  const trend=tail+.12*rate
  const strength=unit((Math.abs(trend)-.125)*5.8)*unit((u-3)*.28)*
    unit(road.counterAssist??1)*(1-.32*p.handbrake)
  if(!strength)return target
  const flow=Math.atan2(d.lateral+front*d.yawRate,u)
  const caster=flow+.14*steer-clamp(.14*rate,-.13,.13)-.12*tail
  if((target-caster)*trend<0)return target
  return clamp(target+(caster-target)*strength,-setup.lock,setup.lock)
}

// Extra trail and a high-ratio rack on the drift coupé. Blend in the
// direction of travel at the front hub as lateral scrub rises. Keep the
// driver's ability to change line and to unwind with a counter-flick.
function driftCaster(p,d,setup,road,steer,target){
  const u=d.longitudinal
  if(u<3||p.airborne||!d.rearLoad)return target
  const pro=road.preset==='pro'
  const slip=Math.abs(p.slip)
  const align=unit((slip-.026)*8.4+Math.abs(d.yawRate)*.24)*unit((u-3)/7)*unit(road.counterAssist??1)
  const front=setup.wheelbase*(1-setup.frontWeight)
  const flow=Math.atan2(d.lateral+front*d.yawRate,u)
  const rate=d.yawRate-d.ay/Math.max(6,u)
  const effort=steer*(pro?.193:.173)*(1+.26*(1-Math.abs(steer)))*(1-.077*unit((u-25)*.033))
  const caster=flow+effort-.106*rate-p.slip*(.01+.13*unit((slip-.36)*4.5))
  return clamp(target+(caster-target)*align,-setup.lock,setup.lock)
}

export function controls(p,d,command,setup,road,dt,overlap=0) {
  const pro = road.preset==='pro'
  const hot = road.preset==='adrenaline'
  const steer = clamp(Number.isFinite(command.steer)?command.steer:0,-1,1)
  const street=road.citySport&&!road.reverse
  const speed = unit(road.speedAssist??1)*(pro?.74:hot?.953:street?.83:.91)
  const lock = unit(road.lockAssist??1)*(pro?.035:.14)
  const counter = unit(road.counterAssist??1)*(pro?.12:hot?.94:.74)
  const travel = p.v*p.v
  const limit = setup.lock*(1-lock)*(1-speed*travel/(travel+(hot?208:135)))
  // Retain full opposite lock during a slide even at high speed.
  const catchAngle = steer*p.slip<0 ? unit(Math.abs(p.slip)*2.5) : 0
  const request = steer*(limit + (setup.lock-limit)*catchAngle)
  // On thumb release in Sport, unwind the turn using a small rack input.
  // This can still run wide at the limit and never targets a lane.
  const unwind = pro?0:clamp(.42*p.heading,-.075,.075)*unit(1-4*Math.abs(steer))
  const reaction = (p.slip+.13*d.yawRate+unwind)*counter*unit((p.v-2)/6)
  const rescue=(street||road.practice)&&!hot&&!pro&&!road.reverse?unit((Math.abs(p.slip)-.105)*4)*unit((p.v-5)/9)*(1-unit(command.handbrake)):0
  const correcting=street&&road.streetClutch?unit(rescue*(1-steer*Math.sign(p.slip))):0
  const streetCorrection=street?1-(.37-.24*correcting)*unit(Math.abs(p.slip)*3.2):1
  const recovery=rescue*unit(road.counterAssist??1)*(.18*p.slip+.043*d.yawRate)*(1-.55*catchAngle)
  // Adrenaline also updates rear breakaway through the common hot rack.
  let target
  if(hot&&!road.reverse)target=streetRack(p,d,road,steer,limit,setup,dt)
  const sportPack=setup.splitDrift&&road.preset==='sport'
  if(setup.rackTrail&&!sportPack&&!road.reverse){
    // Modest mechanical trail, not a drift-angle target: the driver owns
    // countersteer. Trim the existing assist rather than steering the body.
    const u=d.longitudinal,front=setup.wheelbase*(1-setup.frontWeight)
    const flow=Math.atan2(d.lateral+front*d.yawRate,Math.max(4,u))
    const rate=d.yawRate-d.ay/Math.max(6,u)
    // Pro gets more natural self-centring on release than while the player
    // holds a steering input. Rate feedback damps a second, opposite spin;
    // a countersteer still acts through the rack and the front tyre forces.
    const driftPro=setup.splitDrift&&pro
    const release=1-Math.abs(steer)
    const strength=driftPro?.43+.42*release+.24*unit((Math.abs(p.slip)-.3)*2):setup.rackTrail
    const trail=strength*unit((Math.abs(p.slip)-.028)*4.3+.16*Math.abs(d.yawRate))*
      unit(road.counterAssist??1)*unit((u-2)/6)
    const effort=driftPro?request*(1-.42*catchAngle):request
    const damping=driftPro?.19+.08*release:.14
    target=clamp(effort+trail*(flow-damping*rate),-setup.lock,setup.lock)
  }else{
    target??=clamp(request-recovery-reaction*streetCorrection*(1-.65*Math.abs(steer)),-setup.lock,setup.lock)
    if((setup.driftPack||sportPack)&&!hot&&!road.reverse)target=driftCaster(p,d,setup,road,steer,target)
    else if(street&&road.streetClutch)target=cityCaster(d,p,setup,steer,target,road)
  }
  // Modern Sport leaves more of the loaded rack to the driver's hands.
  // Fade with measured chassis sideslip, not the pressed button: tapping the
  // handbrake on a straight cannot turn the car or change its launch.
  if(road.driverSport && !road.reverse && !p.airborne && d.rearLoad>0 && d.longitudinal>3 && Math.abs(p.slip)>.035){
    const slide=unit((Math.abs(p.slip)-.035)*5.5)*unit((d.longitudinal-3)/7)
    // High-lock drift racks already align mechanically. The ordinary City
    // rack has an additional active caster, so hand back more authority there.
    const authority=setup.splitDrift || setup.driftPack ? .14 : street ? .29 : .08
    target+=authority*slide*(request-target)
  }
  // With the rear tyres locked and both brakes applied, the driver can hold
  // the rack into a rotation. Yield only the automatic countersteer: there
  // is no extra steering lock, yaw impulse or target angle. Opposite lock
  // and either pedal's release hand control back to the ordinary rack.
  if(road.brakePivot&&!p.airborne&&d.rearLoad>0&&steer*d.yawRate>0){
    const braking=Math.min(p.brake,p.handbrake)
    const skid=unit((braking-.10)*2)*unit((-d.rearLongSlip*Math.sign(d.longitudinal)-.15)*3)
    target+=skid*(request-target)
  }
  const step = setup.steeringRate*dt*(1+.19*rescue)*(hot?2.36:road.citySport?1.46:1)
  d.wheelAngle += clamp((target-d.wheelAngle)*Math.min(1,dt*(hot?44:street?36:29)),-step,step)
  p.steer = clamp(d.wheelAngle/setup.lock,-1,1)
  const brake = unit(command.brake)
  const gas = command.nitro && !brake ? 1 : unit(command.throttle)
  p.boost = mix(p.boost,gas*(overlap?1-brake*(1-overlap):1-brake)*(1-.14*rescue),hot?hotThrottle(dt):road.citySport?streetThrottle(dt):throttle(dt))
  p.brake = mix(p.brake,brake,brakePedal(dt))
  p.handbrake = mix(p.handbrake,unit(command.handbrake),handbrake(dt))
  if (!command.nitro || brake) {
    p.empty=false
    p.tank=Math.min(1,p.tank+dt/(hot?6.6:15))
  }
  const burn = command.nitro && !brake && !p.empty && p.tank>0
  if (burn) {
    p.tank=Math.max(0,p.tank-dt/(hot?3.7:3.3))
    if (p.tank<1e-8) { p.tank=0; p.empty=true }
  }
  p.nitro=mix(p.nitro,burn?1:0,hot?hotNitro(dt):nitro(dt))
}
