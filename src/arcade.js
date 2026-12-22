import {endTouches} from './physics/endwise.js'
import {collection} from './collection.js'
import {rampRoll} from './physics/air-chassis.js'
import { travelLimit,hasDrive3Rules,continuousSupport,hasBodyContactRules,hasCrestRules } from './physics/version.js'
import { stepWeather } from './conditions.js'
import { driveArcade } from './physics/session.js'
import {resetContact} from './physics/vehicle.js'
import {gravity as roadGravity,touchdown,liftOff,airborneRotation} from './physics/suspension.js'
import { settleImpact, trafficOverlap } from './physics/collision.js'
import { arcadeHeight,gravity,belowDeck } from './arcade-track.js'

// Distances and velocities are measured in metres and seconds. Positive x
// and yaw point right, independently of the bend under the car.
const lanes = [-13.3,-9.5,-5.7,-1.9,1.9,5.7,9.5,13.3]
const pace = [17,24,29,34,32,28,21,15]
export const builds = [
  { power:1, grip:26, steering:18, sweep:10.1, loose:.44, top:66 },
  { power:1.04, grip:29, steering:22, sweep:11, loose:.39, top:64 },
  { power:1.14, grip:23, steering:16, sweep:9.7, loose:.53, top:69 },
  { power:1.23, grip:32, steering:17, sweep:9.3, loose:.29, top:61 },
  { power:1.08, grip:21, steering:25, sweep:11.6, loose:.64, top:70 },
  { power:1.15, grip:25, steering:18, sweep:10.4, loose:.51, top:69 },
  { power:1.21, grip:31, steering:23, sweep:10.9, loose:.37, top:71 }
]
for(const spec of collection){
  const base=builds[spec.family]
  builds.push({...base,grip:Math.round(22*spec.grip),power:.84+spec.torque/spec.mass*.68})
}
const gears = [16,25,35,47,62,81]
const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x))
const damp = (x,to,k,dt) => x + (to-x)*(1-Math.exp(-k*dt))
const idle = {}

function sample(seed,key){
  let x=seed^Math.imul(key+1,0x9e3779b9)
  x=Math.imul(x^x>>>16,0x7feb352d)
  x=Math.imul(x^x>>>15,0x846ca68b)
  return ((x^x>>>16)>>>0)/4294967296
}

// Each sector contains a three-note line. Sample by index in both the
// renderer and simulation, with no mutable world objects to rewind on load.
export function prismStation(i){
  return 212+Math.floor(i/3)*415+(i%3)*78
}
export function prismLane(seed,i){
  const sector=Math.floor(i/3)
  if(!sector)return lanes[3+i]
  const centre=1+Math.floor(sample(seed+967,sector)*6)
  const dir=sample(seed+397,sector)>.5?1:-1
  const offset=i%3===2&&sample(seed+189,sector)>.57?-1:i%3-1
  return lanes[centre+dir*offset]
}

function drive(p,dt,input,traction){
  const setup=builds[p.variant]
  p.steer=damp(p.steer,clamp(input.steer||0,-1,1),setup.steering,dt)
  p.brake=damp(p.brake,input.brake?1:0,21,dt)
  const throttle=!input.brake&&(input.boost||input.nitro)
  p.boost=damp(p.boost,throttle?1:0,throttle?13:19,dt)
  if(!input.nitro||input.brake){
    p.empty=false
    p.tank=Math.min(1,p.tank+dt/15)
  }
  const burn=input.nitro&&!input.brake&&!p.empty&&p.tank>0
  if(burn){
    p.tank=Math.max(0,p.tank-dt/3.3)
    if(p.tank<1e-8){p.tank=0;p.empty=true}
  }
  p.nitro=damp(p.nitro,burn?1:0,burn?16:12,dt)
  p.shift=Math.max(0,p.shift-dt)
  if(!p.shift){
    const g=p.gear
    if(g<6&&p.v>gears[g-1])p.gear++
    if(g>1&&p.v<gears[g-2]*.82)p.gear--
    if(g!==p.gear)p.shift=.09
  }
  const revs=7700*p.v/gears[p.gear-1]+p.boost*(p.airborne?1800:520)
  p.rpm=damp(p.rpm,clamp(revs,960,8250),18,dt)

  const ground=arcadeHeight(p.s)
  const before=arcadeHeight(p.s-1),after=arcadeHeight(p.s+1)
  const slope=(after-before)*.5
  const curvature=before+after-2*ground
  p.crestLoad=p.v ? -curvature*p.v*p.v : 0
  const engine=setup.power*Math.min(13.8,528/Math.max(1,p.v))*(p.shift?.26:1)
  const load=clamp(1+curvature*p.v*p.v/gravity,.32,1.26)
  // Engine braking always wins at zero throttle, even down a steep hill.
  const drag=Math.max(.85,1.35+.00116*p.v*p.v+slope*5.5)
  const thrust=engine*p.boost+17*p.nitro
  const target=setup.top+14*p.nitro
  const accel=p.airborne?.55*p.nitro-.34:
    Math.min(thrust*traction-drag,2.1*(target-p.v))-17*p.brake*traction-.007*p.vx*p.vx
  const v=p.v
  p.v=clamp(v+accel*dt,0,84)
  p.s+=(p.v+v)*.5*dt

  // Braking unloads the back axle. The steering wheel controls the path
  // while the chassis swings a little farther and takes time to settle.
  const steer=p.steer*(.76+.24*Math.abs(p.steer))
  const speed=clamp((p.v-11)/16,0,1)
  p.handbrake=p.brake*speed
  const slide=p.handbrake*clamp(steer*1.72,-1,1)*setup.loose
  p.slip=damp(p.slip,slide,p.airborne?1.6:p.slip*steer<0?14:slide?9:5.7,dt)
  const desired=steer*Math.min(setup.sweep,p.v*.36)
  const brakeLoad=clamp(accel,-18,12)*.6
  const budget=Math.sqrt(Math.max(0,(setup.grip*traction)**2-brakeLoad**2))
  const catchUp=Math.abs(desired)<Math.abs(p.vx)?1.21:1
  const cap=budget*catchUp*(p.airborne?.23:Math.sqrt(load))
  const ay=clamp((desired-p.vx)*10,-cap,cap)
  p.vx=p.v ? clamp(p.vx+ay*dt,-p.v*.47,p.v*.47) : 0
  p.x+=p.vx*dt
  p.heading=Math.atan2(p.vx,Math.max(3,p.v))
  p.yaw=p.heading+p.slip
  p.rollRate+=((ay*.0038-p.roll)*132-17*p.rollRate)*dt
  p.roll+=p.rollRate*dt
  p.pitchRate+=((clamp((p.v-v)/dt,-17,14)*.0039-p.pitch)*114-15*p.pitchRate)*dt
  p.pitch+=p.pitchRate*dt
  return slope
}

// Even at 290 km/h the ribbon advances less than a metre per tick. Test
// the ballistic arc only over the part of that tick covered by the deck:
// the air beyond the lip is not a horizontal extension of the ramp.
const rampGap=(ramp,s,altitude,vy,pull,t)=>
  altitude+(vy-.5*pull*t)*t-arcadeHeight(s)-ramp.height*(1+(s-ramp.s)/ramp.length)
function airborneRampTouch(ramp,start,end,x0,x1,half,altitude,vy,pull,dt){
  const ds=end-start,dx=x1-x0
  let enter=0,exit=1
  if(ds>0){
    enter=Math.max(enter,(ramp.s-ramp.length-start)/ds)
    exit=Math.min(exit,(ramp.s-start)/ds)
  }
  if(dx){
    const a=(ramp.x-half-x0)/dx,b=(ramp.x+half-x0)/dx
    enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b))
  }else if(Math.abs(x0-ramp.x)>half)return false
  if(exit<=enter)return false
  // An overlap arriving under the inclined deck does not become a landing.
  // Gyroscopic/body support remains an independent ground-plane contact.
  return rampGap(ramp,start+ds*exit,altitude,vy,pull,dt*exit)<=0&&
    rampGap(ramp,start+ds*enter,altitude,vy,pull,dt*enter)>=-1e-8
}

function jump(p,dt,ramps,slope,start,setup,version,startX){
  const continuous=continuousSupport(version),bodyContact=hasBodyContactRules(version)
  const ground=arcadeHeight(p.s)
  const modern=p.dynamics?.deflection!=null
  p.recovery=Math.max(0,p.recovery-dt)
  if(p.airborne){
    p.flight+=dt
    // Let the car leave a convex crest, then ease it back toward the
    // descending ribbon before a fast downhill jump loses sight of traffic.
    const heightLoad=Math.max(0,p.airY-3)
    const base=modern&&p.dynamics.flightGravity||gravity
    const pull=modern?base:base+heightLoad*(7+Math.max(0,p.airV-slope*p.v)*1.45)
    const altitude=p.altitude,vy=p.airV
    p.altitude+=(p.airV-.5*pull*dt)*dt
    p.airV-=pull*dt
    p.airY=Math.max(0,p.altitude-ground)
    if(modern)airborneRotation(p,dt,p.v,Math.atan(slope))
    else p.airPitch=damp(p.airPitch,clamp(Math.atan2(p.airV,p.v)-Math.atan(slope),-.21,.19),6,dt)
    // A natural crest can put a car in flight just before a ramp.
    // Reconnect the tyres to the actual deck when descending onto it.
    for(const ramp of ramps){
      const d=p.s-ramp.s
      if(d< -ramp.length||start>ramp.s)continue
      const half=1.677+.84*Math.abs(Math.cos(p.yaw))
      const surface=ramp.height*(1+Math.min(0,d)/ramp.length)
      // Only a deck still under the car at the end of the contact interval
      // can replace the flight: a side swipe must not become deck support.
      const supportX=bodyContact&&d>0?p.x-(p.x-startX)*d/(p.s-start):p.x
      if(Math.abs(supportX-ramp.x)>half)continue
      if(bodyContact ? !airborneRampTouch(ramp,start,p.s,startX,p.x,half,altitude,vy,pull,dt) : p.airY>surface)continue
      // A rising chassis can cross the ramp's footprint from underneath.
      // It has not landed; do not zero its flight and launch it again.
      const deckSlope=slope+ramp.height/ramp.length
      if(setup&&p.airV>=p.v*deckSlope)continue
      if(bodyContact){
        const loss=touchdown(p,deckSlope*p.v-p.airV,p.airPitch-Math.atan2(ramp.height,ramp.length),setup,continuous)
        p.v*=1-loss
        p.vx*=1-loss
      }
      p.airborne=false
      if(modern)p.dynamics.flightGravity=0
      p.airY=surface
      p.airV=p.flight=0
      if(bodyContact)p.altitude=ground+p.airY
      if(d>=0&&p.v){
        p.airborne=true
        p.altitude=ground+p.airY
        if(p.dynamics?.wheelImpulse!=null)p.dynamics.flightGravity=roadGravity
        p.airV=slope*p.v+(p.dynamics?.wheelImpulse!=null?p.v*ramp.height/ramp.length:Math.min(11.9,p.v*.24))
        if(modern){
          liftOff(p,Math.atan(slope),setup)
          rampRoll(p,setup,supportX-ramp.x,1.677,Math.cos(p.yaw),p.v*ramp.height/ramp.length,ramp,ramps,Math.sin(p.yaw))
        }
        if(bodyContact){
          // Advance only the fraction *after* leaving the real lip.
          p.flight=dt*d/(p.s-start)
          p.altitude=arcadeHeight(ramp.s)+ramp.height+(p.airV-.5*roadGravity*p.flight)*p.flight
          p.airV-=roadGravity*p.flight
          p.airY=Math.max(0,p.altitude-ground)
        }
      }
      return
    }
    if(endTouches(p,setup,p.airY,slope*p.v-p.airV,continuous)){
      p.airY=0
      p.airborne=false
      if(p.flight>.18)p.landings++
      if(modern){
        const loss=touchdown(p,slope*p.v-p.airV,p.airPitch,setup,continuous)
        p.v*=1-loss
        p.vx*=1-loss
        p.dynamics.flightGravity=0
      }else p.pitchRate=-clamp((slope*p.v-p.airV)*.042,0,.7)
      p.airV=0
      p.recovery=.42
    }
    return
  }
  let lip,lipX
  const old=p.airY
  p.airY=0
  p.airPitch=damp(p.airPitch,0,18,dt)
  for(const ramp of ramps){
    const d=p.s-ramp.s
    if(d< -ramp.length||start>ramp.s)continue
    const x=p.x-(d>0?p.vx*dt*d/Math.max(.0001,p.s-start):0)
    if(Math.abs(x-ramp.x)>1.677+.84*Math.abs(Math.cos(p.yaw)))continue
    if(d>=0&&old<=.075)continue
    p.airY=ramp.height*(1+Math.min(0,d)/ramp.length)
    p.airPitch=Math.atan2(ramp.height,ramp.length)*clamp(p.airY/.36,0,1)
    if(d<0||!p.v)return
    lip=ramp;lipX=x-ramp.x
    if(p.dynamics?.wheelImpulse!=null)p.dynamics.flightGravity=roadGravity
    p.airV=slope*p.v+(p.dynamics?.wheelImpulse!=null?p.v*ramp.height/ramp.length:Math.min(11.9,p.v*.24))
    p.airborne=true
    break
  }
  if(!p.airborne&&old>.01){
    // Crossing the side of a ramp drops the car without the launch impulse.
    p.airY=old
    p.airV=slope*p.v
    if(p.dynamics?.wheelImpulse!=null)p.dynamics.flightGravity=roadGravity
    p.airborne=true
  }
  const g=modern?roadGravity+.00048*p.v*p.v:gravity
  if(!p.airborne&&p.v>(modern?22:48)&&!p.recovery){
    if(p.crestLoad>g*1.12){
      if(modern)p.dynamics.flightGravity=g
      p.airV=slope*p.v+(modern?clamp(p.dynamics.heaveRate,.12,.58):.64)
      p.airborne=true
    }else if(hasCrestRules(version)&&p.crestLoad>g&&p.dynamics.support<.3){
      // Removing the extra margin frees the tyres when the ribbon can no
      // longer support the car, even with its existing aerodynamic load.
      // Keep that same load in flight. Unlike the large, already supported
      // jumps above, this marginal release needs no extra spring kick.
      const grade=(arcadeHeight(p.s+1)-arcadeHeight(p.s-1))*.5
      const delta=p.v*dt
      // At the exact threshold, require that the next tangent really
      // separates from the sampled deck. A sub-step zero-gap release
      // must not toggle flight and consume the landing recovery window.
      if(grade*delta-.5*g*dt*dt>arcadeHeight(p.s+delta)-ground+1e-6){
        slope=grade
        p.dynamics.flightGravity=g
        p.airV=slope*p.v
        p.airborne=true
      }
    }
  }
  if(p.airborne){
    p.altitude=ground+p.airY;p.flight=0
    if(modern){
      liftOff(p,Math.atan(slope),setup)
      if(lip)rampRoll(p,setup,lipX,1.677,Math.cos(p.yaw),p.v*lip.height/lip.length,lip,ramps,Math.sin(p.yaw))
    }
  }
}

// Cars in a lane form one ordered stream. Five permanent slots per lane
// recycle outside the camera, with a different gap and pace on each visit.
function recycle(car,s,seed){
  const key=car.id+40*car.generation++
  car.speed=pace[car.lane]+sample(seed,key)*4-2
  car.v=car.speed
  car.s=s
  car.x=lanes[car.lane]+(sample(seed+91,key)-.5)*.24
  car.brake=car.airY=car.airPitch=0
  car.passed=false
  car.closest=20
  car.over=false
}

// A driver seeing a fast car in the mirror leaves the passing side
// clear. The offset stays inside its lane and fades after the pass.
function courtesy(x,s,v,other){
  if(!other||other.airY>1.3)return 0
  const gap=s-other.s,closing=other.v-v
  if(gap< -5||gap>44||closing<3)return 0
  const dx=x-other.x
  if(Math.abs(dx)>3.25)return 0
  const toward=(other.vx||0)*clamp(gap/closing,0,.44)
  const t=clamp((44-gap)/31,0,1)*clamp((gap+5)/9,0,1)
  const sign=Math.abs(dx)<.32?Math.sign(x):Math.sign(dx)
  return sign*.55*t*t*(3-2*t)*clamp((closing-3)/12,0,1)*clamp((3.25-Math.abs(dx-toward))*.91,0,1)
}

function moveTraffic(race,dt){
  const {traffic,player:p,ramps,seed}=race
  const width=1.94+1.6*Math.abs(Math.sin(p.yaw))
  const worldFlight=hasCrestRules(race.surface?.version)
  for(let i=0;i<traffic.length;i++){
    const c=traffic[i]
    const d=c.s-p.s
    const base=c.lane*5
    let gap=400,nearest=0
    if(d<0&&Math.abs(c.x-p.x)<width&&p.airY<1.38){
      gap=-d
      nearest=p.v
    }
    let front=-1e9,back=1e9
    for(let j=base;j<base+5;j++){
      if(j===i)continue
      const other=traffic[j]
      if(other.s>front)front=other.s
      if(other.s<back)back=other.s
      if(other.s>c.s&&other.s-c.s<gap){
        gap=other.s-c.s
        nearest=other.v
      }
    }
    if(d< -36&&front<p.s+337){
      const gapAhead=43+sample(seed+79,c.id+40*c.generation)*51
      recycle(c,clamp(front+gapAhead,p.s+301,p.s+364),seed)
      continue
    }
    if(d>365){
      recycle(c,Math.min(back-8,p.s-25-sample(seed+79,c.id+40*c.generation)*5),seed)
      c.passed=true
      continue
    }
    if(Math.abs(d)<47){
      const centre=lanes[c.lane]
      const path=centre+courtesy(centre,c.s,c.v,p)
      c.x+=clamp(path-c.x,-1.85*dt,1.85*dt)
      if(d<0&&-d<35&&p.airY<1.38&&Math.abs(c.x-p.x-(p.vx||0)*.32)<width&&-d<gap){
        gap=-d
        nearest=p.v
      }
    }
    const target=clamp(nearest+(gap-7)*.64,0,c.speed)
    c.brake=target<c.v-.9||gap<9&&nearest<2?1:0
    c.v+=clamp(target-c.v,-10*dt,4*dt)
    c.v=Math.min(c.v,Math.max(0,nearest+(gap-6)/dt))
    const start=c.s
    c.s+=c.v*dt
    poseTraffic(c,ramps,worldFlight,start)
  }
}

// Lip geometry is immutable for a run; this cache is neither checkpoint nor
// network state. The same station and speed always produce the same pose.
const lipFrames=new WeakMap()
const roadSlope=s=>(arcadeHeight(s+.125)-arcadeHeight(s-.125))*4
function trafficRampPose(c,ramp,past){
  let lip=lipFrames.get(ramp)
  if(!lip){
    const deckSlope=ramp.height/ramp.length,grade=roadSlope(ramp.s)
    lip={height:arcadeHeight(ramp.s)+ramp.height,deckSlope,slope:grade+deckSlope}
    lipFrames.set(ramp,lip)
  }
  if(past<=0){
    c.airY=ramp.height*(1+past/ramp.length)
    const grade=roadSlope(c.s)
    c.airPitch=Math.atan(grade+lip.deckSlope)-Math.atan(grade)
    return
  }
  if(c.v<=0)return
  const t=past/c.v
  // At <=36 m/s the greatest downward curvature of this highway demands
  // <12 m/s². Relative clearance must already be negative after 1.3 s
  // even at the fastest lane speed; never resurrect a landed car.
  if(t>1.3)return
  c.airY=Math.max(0,lip.height+past*lip.slope-.5*gravity*t*t-arcadeHeight(c.s))
  if(c.airY){
    const grade=roadSlope(c.s)
    // Let the nose settle towards the receiving road instead of snapping
    // level on the first grounded tick. The body does not point straight
    // down when a slow driver rolls off a lip.
    c.airPitch=(Math.atan(lip.slope)-Math.atan(grade)-.48*t)*clamp(c.airY/.25,0,1)
  }
}

function poseTraffic(c,ramps,worldFlight=false,start=0){
  const raised=c.airY>0
  c.airY=c.airPitch=0
  for(const ramp of ramps){
    if(Math.abs(ramp.x-c.x)>1.65)continue
    const past=c.s-ramp.s
    if(past< -ramp.length||past>(worldFlight?47:35))continue
    if(worldFlight){
      // A stopped stream can restart within a metre of the lip. Once a
      // car is grounded beyond it, gaining speed cannot create a jump.
      if(start<=ramp.s||raised)trafficRampPose(c,ramp,past)
      return
    }
    if(past<0){
      c.airY=ramp.height*(1+past/ramp.length)
      c.airPitch=.117
    }else{
      const t=past/Math.max(c.v,8)
      c.airY=Math.max(0,ramp.height+4.4*t-.5*gravity*t*t)
      if(c.airY)c.airPitch=.11-.48*t
    }
  }
}

// Compress the eight streams around one or two stationary drivers. Assign
// lanes left/between/right in road order, preserving clearance at the rails.
function bypass(lane,a,b=a){
  const left=Math.min(a.x,b.x),right=Math.max(a.x,b.x)
  const gap=2.55,edge=14.7
  const maxLeft=Math.max(0,Math.floor((left+edge)/gap))
  const maxRight=Math.max(0,Math.floor((edge-right)/gap))
  const maxMiddle=Math.max(0,Math.floor((right-left)/gap)-1)
  const middle=clamp(Math.round((right-left)/3.8),Math.max(0,8-maxLeft-maxRight),maxMiddle)
  const count=clamp(Math.round(4+(left+right)/7.6-middle*.5),
    Math.max(0,8-middle-maxRight),Math.min(8-middle,maxLeft))
  const x=lanes[lane]
  if(lane<count)return Math.min(x,left-(count-lane)*gap)
  if(lane<count+middle)return clamp(x,left+(lane-count+1)*gap,right-(count+middle-lane)*gap)
  return Math.max(x,right+(lane-count-middle+1)*gap)
}

function diversion(driver,s){
  const u=clamp((37-Math.abs(s-driver.s))/29,0,1)
  return u*u*(3-2*u)*clamp((12-driver.v)/8,0,1)
}

export const warpGap=160
const grid=[{s:0,v:0,x:-1.9},{s:0,v:0,x:1.9}]

// Four parked drivers can occupy the entire middle of the road. Project
// each stream onto the nearest open corridor in deterministic road order.
// Use a fixed workspace and solve only for traffic close to a stationary car.
function crewLane(lane,s,slow){
  let strength=0
  for(const car of slow)strength=Math.max(strength,diversion(car,s))
  if(strength===0)return 0
  const gap=2.16
  let x=-14.84
  const limit=14.84
  // Find the widest usable position for each lane to reserve space for
  // the remaining lanes, then prefer the original centre where possible.
  let cap=limit
  for(let i=7;i>=lane;i--){
    for(let j=slow.length-1;j>=0;j--){
      const c=slow[j]
      if(Math.abs(c.s-s)<37&&Math.abs(cap-c.x)<gap)cap=c.x-gap
    }
    if(i>lane)cap-=gap
  }
  for(let i=0;i<=lane;i++){
    for(let j=0;j<slow.length;j++){
      const c=slow[j]
      if(Math.abs(c.s-s)<37&&Math.abs(x-c.x)<gap)x=c.x+gap
    }
    if(i<lane)x+=gap
  }
  let best=clamp(lanes[lane],Math.min(x,cap),Math.max(x,cap))
  for(const car of slow){
    if(Math.abs(car.s-s)>=37||Math.abs(best-car.x)>=gap)continue
    best=Math.abs(x-best)<Math.abs(cap-best)?x:cap
    break
  }
  return (clamp(best,-limit,limit)-lanes[lane])*strength
}

// Index a moving grid in world coordinates. The same ordinal always maps to
// the same slot (and paint) on both phones, even after long stops or gaps.
// The local driver only determines which five ordinals in each lane to draw.
function sharedTraffic(race){
  const {traffic,seed,time,player:p,ramps}=race
  if(!traffic.length)return
  const remote=race.match?.previous?.car??(p.s===0?grid[race.duel.seat===1?0:1]:null)
  const a=p.v<12&&!race.match?.localAway?p:null,b=remote?.v<12&&!race.match?.away?remote:null
  const paired=a&&b&&Math.abs(a.s-b.s)<42
  const group=race.match?.extras?.length
  let slow
  if(group){
    slow=race.slow
    slow.length=0
    if(a)slow.push(a)
    for(const entry of race.match.drivers){
      const car=entry.previous?.car??entry.remote
      if(entry.away||car.v>=12)continue
      let i=slow.length
      while(i>0&&slow[i-1].x>car.x){slow[i]=slow[i-1];i--}
      slow[i]=car
    }
  }
  for(let lane=0;lane<8;lane++){
    const middle=lane===3||lane===4
    const phase=sample(seed+94,lane)
    const speed=pace[lane]+sample(seed+23,lane)*4-2
    const origin=(middle?48+phase*6:35+phase*18)+speed*time
    const first=Math.ceil((p.s-origin-50)/82)||0
    const centre=lanes[lane]
    const local=a?bypass(lane,a)-centre:0
    const other=b?bypass(lane,b)-centre:0
    const both=paired?bypass(lane,a,b)-centre:0
    // Rear-only slots reuse the same ordinals, colours and lane motion.
    // They never enter collision tests or score passes.
    const extra=race.lookBack?4:0
    for(let n=first-extra;n<first+5;n++){
      const id=5*lane+((n%5+5)%5)
      const c=n<first?race.rearTraffic[4*lane+first-n-1]:traffic[id]
      if(n<first)c.id=id
      if(c.generation!==n){
        const key=8*n+lane
        c.generation=n
        // A wider opening in the two start lanes keeps the first jumps clear.
        c.offset=middle&&n===0?31:middle&&n===-1?-24:sample(seed,key)*26-13
        c.centre=centre+(sample(seed+91,key)-.5)*.24
        c.passed=c.over=c.yielding=c.seen=false
        c.closest=20
      }
      c.s=origin+n*82+c.offset
      c.v=c.speed=speed
      const u=a?diversion(a,c.s):0,v=b?diversion(b,c.s):0
      c.x=c.centre+(group?crewLane(lane,c.s,slow):paired?both*Math.max(u,v):(local*u+other*v)/Math.max(1,u+v))
      c.brake=0
      if(!group&&!a&&!b){
        const left=race.match?.localAway?0:courtesy(c.centre,c.s,c.v,p)
        const right=race.match?.away?0:courtesy(c.centre,c.s,c.v,remote)
        c.x+=clamp(left+right,-.55,.55)
      }else if((u||v)&&Math.abs(c.x-c.centre)>.2)c.brake=.58
      poseTraffic(c,ramps)
      // Cars coming from behind yield until clear. A phone can briefly
      // disagree on a lane change without charging another crash on restart.
      const dz=c.s-p.s
      if(dz>0)c.seen=true
      if(Math.abs(dz)>6)c.yielding=false
      else if((dz< -1.6&&p.v<=c.v)||p.v<4)c.yielding=true
    }
  }
}

export class Arcade {
  constructor(seed=1,variant=0,duel=null){
    this.seed=seed
    this.time=this.score=this.hits=this.lastAward=0
    this.lastMove=''
    this.combo=this.bestCombo=this.comboTime=0
    this.multiplier=1
    this.bots=[]
    this.traffic=[]
    this.ramps=[]
    this.prisms=this.triples=this.collectedInSet=0
    this.nextRamp=115
    this.rampId=0
    this.player={
      name:'You',variant,alive:true,cause:null,x:-1.9,s:0,v:0,vx:0,steer:0,
      yaw:0,heading:0,slip:0,roll:0,rollRate:0,pitch:0,pitchRate:0,
      gear:1,rpm:960,shift:0,brake:0,handbrake:0,boost:0,nitro:0,tank:1,empty:false,
      airY:0,airV:0,airPitch:0,airborne:false,altitude:0,flight:0,landings:0,
      recovery:0,crestLoad:0,hits:0,impact:0,impactSpeed:0,invulnerable:0,
      passes:0,closePasses:0
    }
    if(duel){
      this.duel=duel
      this.warps=this.skipped=0
      this.lookBack=false
      this.slow=[]
      this.rearTraffic=[]
      this.player.x=[-1.9,1.9,-5.7,5.7][duel.seat]??-1.9
      this.updateRamps()
      if(duel.traffic!==false){
        for(let id=0;id<40;id++)this.traffic.push({id,lane:Math.floor(id/5)})
        sharedTraffic(this)
      }
      return
    }
    for(let lane=0;lane<8;lane++){
      const first=lane===3?125:31+sample(seed,lane+94)*64
      for(let j=0;j<5;j++){
        const car={lane,id:5*lane+j,generation:0}
        recycle(car,first+j*65+sample(seed,car.id+787)*16,seed)
        this.traffic.push(car)
      }
    }
    this.updateRamps()
  }

  retrace(resuming){
    if(!resuming)return
    // Rebuild discarded ramps on this branch. The traffic clock keeps
    // moving, so do not award the same passes, jumps or pickups twice.
    this.nextRamp=115
    this.rampId=0
    this.ramps.length=0
    this.updateRamps()
    if(this.duel)sharedTraffic(this)
    for(const c of this.traffic)if(c.s<=this.player.s+5)c.passed=true
  }

  updateRamps(){
    const s=this.player.s
    const behind=s-(this.duel?405:42)
    while(this.ramps.length&&this.ramps[0].s<behind)this.ramps.shift()
    while(this.nextRamp<s+(this.duel?405:358)){
      const id=this.rampId++
      const lane=id===0?3:Math.floor(sample(this.seed,103+id)*8)
      if(this.nextRamp>=behind){
        const ramp={id,s:this.nextRamp,x:lanes[lane],v:0,truck:false,height:1.15,length:9}
        this.ramps.push(ramp)
        if(this.duel&&id===0)this.ramps.push({...ramp,id:-1,x:1.9})
      }
      this.nextRamp+=168+sample(this.seed,id+182)*80
    }
  }

  // Recover snaps to a lane centre. A ramp fits a single such centre, so
  // the stopped car can sample that deck without a swept collision query.
  // An old ramp height must not trigger the real drive-off impulse next tick.
  settleRecoveryDeck(){
    const p=this.player,ramp=this.ramps.find(r=>r.x===p.x&&p.s>=r.s-r.length&&p.s<=r.s)
    p.airborne=false
    p.airV=p.flight=0
    p.airY=ramp?ramp.height*(1+(p.s-ramp.s)/ramp.length):0
    p.airPitch=ramp?Math.atan2(ramp.height,ramp.length)*clamp(p.airY/.36,0,1):0
    p.altitude=arcadeHeight(p.s)+p.airY
  }

  updateRear(on){
    if(!this.duel||on===this.lookBack)return
    this.lookBack=on
    if(!on||!this.traffic.length)return
    if(!this.rearTraffic.length){
      for(let i=0;i<32;i++)this.rearTraffic.push({lane:Math.floor(i/4)})
    }
    sharedTraffic(this)
  }

  catchTarget(now){
    if(!this.duel||!this.match||this.match.paused)return null
    let best=null
    for(const m of this.match.drivers??[this.match]){
      const b=m.previous?.car
      if(b&&!m.away&&now-m.lastReceived<650&&b.s-this.player.s>=warpGap&&b.s<=this.time*travelLimit(this.match.rules?.physics)+200&&
        (!best||best.s<b.s))best=b
    }
    return best
  }

  canCatchUp(now){return !!this.catchTarget(now)}

  catchUp(now){
    const friend=this.catchTarget(now),p=this.player
    if(!friend)return false
    return this.regroup(friend,true)
  }

  joinRide(friend,time){
    this.time=time
    if(friend.s>=45)return this.regroup(friend,false)
    const p=this.player
    p.s=Math.max(0,friend.s-9)
    p.x=this.duel.plaza&&friend.s<4?(friend.x>=0?-1.9:1.9):friend.x>=0?-5.7:5.7
    p.invulnerable=2
    p.v=friend.v
    this.skipped=p.s
    sharedTraffic(this)
    return true
  }

  regroup(friend,warp){
    const slot=this.landing(friend)
    return !!slot&&this.place(slot,warp)
  }

  // A separate sweep lets the host choose a bay for any seat without
  // shifting its own traffic, ramp stream, challenge state or odometer.
  landing(friend,drivers=this.match.drivers??[],reserved=[],approved=null){
    if(!this.duel||friend.s<45||friend.s>4e6)return null
    const probe=new Arcade(this.seed,0,this.duel)
    const p=probe.player
    p.s=friend.s-22
    p.v=clamp(friend.v,0,84)
    probe.match={drivers,extras:drivers.slice(1),previous:drivers[0]?.previous}
    probe.time=this.time
    probe.updateRamps()
    sharedTraffic(probe)
    // Prefer a neighbour of the leader's lane with a clear braking distance.
    // A speed-matched rolling start keeps a fast pair together. The protective
    // window covers a late lane change or a vehicle that catches up from behind.
    let best=-Infinity,slot
    for(const lane of lanes){
      for(const gap of [22,30,15,38]){
        const s=friend.s-gap
        let score=-Math.abs(Math.abs(lane-friend.x)-3.8)*1.6-Math.abs(22-gap)*.35
        if(approved&&(Math.abs(approved.s-s)>.01||approved.x!==lane))continue
        for(const c of probe.traffic){
          if(belowDeck(c)||Math.abs(c.x-lane)>2.65)continue
          const d=c.s-s
          if(Math.abs(d)<7)score-=1000
          else if(d>0&&d<10+Math.max(0,p.v-c.v)*1.8)score-=75-d*.3
          else if(d<0&&-d<10+Math.max(0,c.v-p.v)*.7)score-=18
        }
        for(const peer of drivers){
          const c=peer.previous?.car??peer.remote
          if(c&&Math.abs(c.x-lane)<3.15&&Math.abs(c.s-s)<12)score-=1500
        }
        for(const other of reserved)if(Math.abs(other.x-lane)<3.15&&Math.abs(other.s-s)<12)score-=1500
        for(const r of probe.ramps){
          if(r.x===lane&&r.s-s>=-3&&r.s-s<=r.length+5)score-=500
        }
        if(score>best){best=score;slot={s,x:lane,v:p.v}}
      }
    }
    return best>-430?slot:null
  }

  place(slot,warp=true){
    const p=this.player,from=p.s
    if(slot.s<=from||!lanes.includes(slot.x)||!Number.isFinite(slot.s)||slot.s>4e6||
       !Number.isFinite(slot.v)||slot.v<0||slot.v>84)return false
    Object.assign(p,{s:slot.s,x:slot.x,v:slot.v,airY:0,airV:0,airPitch:0,airborne:false,flight:0,altitude:arcadeHeight(slot.s),
      recovery:.45,impact:0,cause:null,invulnerable:2,vx:0,heading:0,steer:0,slip:0,yaw:0,
      pitch:0,roll:0,rollRate:0,pitchRate:0,brake:0,boost:0,nitro:0,shift:0,gear:1})
    while(p.gear<6&&p.v>gears[p.gear-1])p.gear++
    if(this.handling){
      settleImpact(p)
      if(p.dynamics.deflection!=null)resetContact(p.dynamics)
      p.dynamics.frontWheel=p.dynamics.rearWheel=p.v
      p.dynamics.preLanding=p.dynamics.landing=p.dynamics.recovering=0
    }
    if('tumbleRoll' in p)p.tumbleRoll=0
    if('tumblePitch' in p)p.tumblePitch=0
    this.skipped+=p.s-from
    if(warp)this.warps++
    this.collectedInSet=this.combo=this.comboTime=0
    this.multiplier=1
    this.match.lastSend=-Infinity
    if(this.match.contact)this.match.contact.pending=null
    this.updateRamps()
    sharedTraffic(this)
    for(const c of this.traffic)if(c.s<=p.s+5)c.passed=true
    return true
  }

  award(move,base){
    if(this.player.s<=this.replayedTo)return
    this.lastMove=move
    this.combo++
    this.bestCombo=Math.max(this.combo,this.bestCombo)
    this.comboTime=5
    this.multiplier=Math.min(5,1+Math.floor((this.combo-1)/3))
    this.lastAward=Math.round(base*this.multiplier)
    this.score+=this.lastAward
  }

  collect(start){
    if(start<this.replayedTo)return
    const p=this.player
    const base=3*Math.floor((p.s-212)/415)
    if(base<0)return
    for(let i=base;i<base+3;i++){
      const s=prismStation(i)
      if(start>=s||p.s<s)continue
      if(i===base)this.collectedInSet=0
      if(p.invulnerable||Math.abs(p.x-prismLane(this.seed,i))>1.55)return
      this.prisms++
      this.collectedInSet++
      const triple=this.collectedInSet===3
      if(triple)this.triples++
      p.tank=Math.min(1,p.tank+(triple?.4:.12))
      p.empty=false
      this.award(triple?'Prism sweep':'Prism',triple?450:80)
      return
    }
  }

  impact(side,cause){
    const p=this.player
    if(p.invulnerable>0)return
    this.collectedInSet=0
    p.hits++
    this.hits=p.hits
    p.impact=1
    p.impactSpeed=p.v
    p.cause=cause
    p.invulnerable=1.48
    p.v*=cause==='rail'?.66:.57
    p.vx=side*Math.min(5,p.v*.32)
    p.nitro=p.boost=p.slip=0
    if(this.handling)settleImpact(p)
    p.pitchRate=-.49
    p.steer*=.32
    this.combo=this.comboTime=0
    this.multiplier=1
  }

  step(dt,input=idle){
    const p=this.player
    this.time+=dt
    this.comboTime=Math.max(0,this.comboTime-dt)
    if(!this.comboTime){this.combo=0;this.multiplier=1}
    p.impact=Math.max(0,p.impact-dt/.33)
    p.invulnerable=Math.max(0,p.invulnerable-dt)
    const start=p.s,startX=p.x
    const landings=p.landings
    const traction=stepWeather(this)
    const slope=this.handling?driveArcade(this,dt,input):drive(p,dt,input,traction)
    this.updateRamps()
    jump(p,dt,this.ramps,slope,start,hasDrive3Rules(this.surface?.version)?this.setup:null,this.surface?.version,startX)
    if(this.duel)sharedTraffic(this)
    else moveTraffic(this,dt)
    const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
    const extent=.94*Math.abs(c)+2.11*Math.abs(s)
    if(Math.abs(p.x)+extent>=16){
      const side=-Math.sign(p.x)
      p.x=-side*(16-extent-.05)
      p.vx=side*Math.min(p.v*.36,2.8+.41*Math.abs(p.vx))
      this.impact(side,'rail')
      if(this.handling)settleImpact(p)
      p.heading=Math.atan2(p.vx,Math.max(3,p.v))
      p.yaw=p.heading+p.slip
      const limit=16-.94*Math.cos(p.yaw)-2.11*Math.abs(Math.sin(p.yaw))
      p.x=-side*Math.min(Math.abs(p.x),limit-.05)
    }
    if(!p.invulnerable&&p.landings>landings)this.award('Jump',125+Math.min(100,75*p.flight))
    for(const car of this.traffic){
      if(belowDeck(car))continue
      const dz=car.s-p.s
      // Only clear traffic already occupying the re-entry position. A
      // driver cannot collect a near miss by pausing through a pass.
      if(this.match?.checkReentry&&Math.abs(dz)<=5.2&&Math.abs(car.x-p.x)<3){
        car.passed=car.yielding=true
        continue
      }
      if(Math.abs(dz)>6)continue
      const dx=car.x-p.x
      if(Math.abs(dz)<4.4){
        if(p.invulnerable)car.passed=true
        else if(p.airY>car.airY+1.2)car.over=true
        else if(car.airY<p.airY+1.2){
          if(!car.yielding&&trafficOverlap(dx,dz,c,s)&&(dz> -1.6||p.v>car.v)&&p.v>1){
            this.impact(dx>0?-1:1,'traffic')
            car.passed=true
            if(this.duel)car.yielding=true
          }
          if(!car.passed)car.closest=Math.min(car.closest,Math.abs(dx))
        }
      }
      if(!car.passed&&dz<=-4.4&&p.v>car.v&&(!this.duel||car.seen)){
        car.passed=true
        if(p.invulnerable||Math.abs(dx)>6.5)continue
        const aerial=car.over&&Math.abs(dx)<2.8
        const near=!aerial&&car.closest<2.86
        p.passes++
        if(near)p.closePasses++
        p.tank=Math.min(1,p.tank+(near?.22:aerial?.15:.06))
        this.award(aerial?'Air pass':near?'Near miss':'Clean pass',aerial?260:near?180:45)
      }
    }
    if(this.match?.checkReentry)this.match.checkReentry=false
    this.collect(start)
  }
}
