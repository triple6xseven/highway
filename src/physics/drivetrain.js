import { clamp } from './assists.js'
import {response} from './damping.js'
import {launchTorque} from './adrenaline.js'

const tachometer=response(30)

export function torqueFraction(curve,rpm) {
  for (let i=1;i<curve.length;i++) {
    const next=curve[i], prior=curve[i-1]
    if (rpm<=next[0]) return prior[1]+(next[1]-prior[1])*clamp((rpm-prior[0])/(next[0]-prior[0]),0,1)
  }
  return curve[curve.length-1][1]
}

// Automatic transmission with a slipping launch clutch. Shift decisions
// use road speed, so a spinning tyre alone cannot walk through six gears.
export function drivetrain(p,d,setup,road,dt,extra=0,burn=0) {
  const {gears,finalDrive,radius,redline,idle,driveFront} = setup
  const hot=road.preset==='adrenaline'&&!road.reverse&&!burn
  const scale = 30/Math.PI*finalDrive/radius*(hot?.84:1)
  const base = Math.max(0,d.longitudinal)*scale
  const driven = Math.max(0,d.frontWheel*driveFront+d.rearWheel*(1-driveFront))
  let gear = p.gear
  p.shift = Math.max(0,p.shift-dt)
  if (!p.shift && !p.airborne) {
    while (gear<gears.length && gears[gear-1]*base>redline*.954) gear++
    while (gear>1 && gears[gear-2]*base<redline*.77) gear--
    if (gear!==p.gear) p.shift=setup.shiftTime*(hot?.38:1)
    p.gear=gear
  }
  const ratio = gears[gear-1]
  const clutch = idle+p.boost*((hot?.54:.34)*redline-idle)
  const revs = Math.max(clutch, driven*scale*ratio)
  p.rpm += (clamp(revs,idle,redline)-p.rpm)*tachometer(dt)
  const limiter = clamp((redline-revs)/(.035*redline),0,1)
  d.turbo += (p.boost-d.turbo)*(setup.turbo ? 1-Math.exp(-dt/setup.turbo) : 1)
  const air = setup.turbo ? .60+.40*d.turbo : 1
  const throttle = setup.torque*torqueFraction(setup.curve,p.rpm)*air*p.boost
  const mode = road.preset==='pro'?0:burn?.70*(1-burn):.70
  const spin = (driven-d.longitudinal)/Math.max(4,Math.abs(d.longitudinal))
  const traction = 1-mode*clamp((spin-.095)*4,0,1)
  // A shorter power delivery in the city helps sprint between intersections.
  // The extra torque still flows through the differential and tyre circles.
  // A pass setup can drive freely in the city without the city torque map.
  const street=road.free&&road.preset!=='downhill'
  const sprint=road.citySport?1.72+.21*clamp((Math.abs(d.longitudinal)-18)/27,0,1):street?1.15+.14*clamp((Math.abs(d.longitudinal)-18)/26,0,1):1
  const added=extra>0?(hot?.15:.40+.14*clamp((24-d.longitudinal)/24,0,1)):0
  d.torque = throttle*limiter*traction*(p.shift?.09:1)*sprint*(1+(street?.93:.52)*p.nitro+added*extra)
  if(road.overdrive)d.torque*=1+road.overdrive
  d.axleTorque = d.torque*ratio*finalDrive*setup.efficiency
  if(hot&&!p.airborne)launchTorque(p,d,setup,ratio*.84,extra)
  if(road.reverse){
    const backing=Math.max(0,-d.longitudinal)
    d.torque=-.47*throttle*clamp((10-backing)*.6,0,1)
    d.axleTorque=d.torque*ratio*finalDrive*setup.efficiency
    p.rpm+=((idle+backing*265)-p.rpm)*Math.min(1,dt*24)
  }
  d.overrun = setup.engineBrake*ratio*finalDrive*(1-p.boost)*
    clamp((p.rpm-idle)/(redline-idle),0,1)*(p.shift?.1:1)/radius
}
