import {continuousSupport,hasContactRules} from './version.js'
import {endTouches} from './endwise.js'
import {gravity,airborneRotation,liftOff,touchdown} from './suspension.js'

const clamp=(value,lo,hi)=>Math.max(lo,Math.min(hi,value))

// The previous arrival is normally the next departure. Keep only the most
// recent exact (course, route index, station, lane) sample per simulation.
// Alternate two outputs on misses: the flight solver still needs the old
// plane while comparing it to the new one. Recovery and rail corrections
// change the key; separate seats never share mutable scratch.
function deckAt(course,p,road){
  const cached=road.deckCache??={current:{},spare:{}}
  const index=course.index,s=p.s,x=p.x
  if(cached.course!==course||cached.index!==index||!Object.is(cached.s,s)||!Object.is(cached.x,x)){
    const next=course.surface(s,x,cached.spare)
    cached.spare=cached.current
    cached.current=next
    cached.course=course;cached.index=index;cached.s=s;cached.x=x
  }
  return cached.current
}

export function orbitalContact(course,p,road){
  const deck=road.deck=deckAt(course,p,road)
  const twist=deck.twist||0
  const bank=clamp(Math.abs(deck.bank)/.42,0,1)
  road.slope=deck.grade
  road.vertical=deck.vertical
  // The equivalent axle's dynamic slip is ill-defined right at rest.
  // Let static tyre hold carry the lateral weight as the car pulls away,
  // then use the true horizontal gravity component at rolling speeds.
  const rolling=clamp(Math.hypot(p.v,p.vx)/3.2,0,1)
  road.crossSlope=-deck.nx*deck.ny*rolling*rolling*(3-2*rolling)
  // Magnetic load acts into the surface, never toward the centre line.
  road.deckGrade=-deck.nz*deck.ny
  road.deckGravity=gravity*deck.ny
  road.deckAttraction=p.airborne?0:gravity*(.13+.16*bank*bank*(3-2*bank))
  road.normalAccel=(deck.vertical*p.v*p.v+2*twist*p.v*p.vx)*deck.ny**3
}

// Project the real road plane into the car's headings. A yawing car banks
// around its own forward axis, not the road axis (especially in a drift).
export function orbitalOrientation(deck,yaw,out){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const rise=deck.grade*c+deck.crossSlope*s
  out.pitch=Math.atan(rise)
  out.roll=Math.atan((deck.crossSlope*c-deck.grade*s)/Math.sqrt(1+rise*rise))
  return out
}

export function orbitalAir(p,course,road,dt,setup=null){
  const from=road.deck
  const here=deckAt(course,p,road)
  if(!p.airborne&&p.v>19&&road.normalAccel<-1.08*(road.deckGravity+road.deckAttraction)&&p.dynamics.support<.3){
    p.airborne=true
    p.airV=p.v*from.grade+p.vx*from.crossSlope+Math.min(.37,Math.max(0,p.dynamics.heaveRate))
    const attitude=orbitalOrientation(from,p.yaw,road.deckAttitude??={})
    p.bank=attitude.roll
    liftOff(p,attitude.pitch,setup)
  }
  if(p.airborne){
    // Sample both longitudinal and lateral displacement: yaw can cross a
    // ramp face or an opposing bank while the chassis is already in flight.
    p.airY+=from.y-here.y+(p.airV-.5*gravity*dt)*dt
    p.airV-=gravity*dt
    airborneRotation(p,dt,p.v,Math.atan(here.grade),.53)
    if(!endTouches(p,setup,p.airY,here.grade*p.v+here.crossSlope*p.vx-p.airV,continuousSupport(road.version)))return
    const relative=here.grade*p.v+here.crossSlope*p.vx-p.airV
    if(p.dynamics.airTime>.09)p.landings++
    const retain=1-touchdown(p,relative,p.airPitch,setup,continuousSupport(road.version))
    p.v*=retain
    if(hasContactRules(road.version))p.vx*=retain
    p.airV=p.airY=0
    p.airborne=false
  }else p.airPitch*=Math.exp(-dt*12)
  p.bank=orbitalOrientation(here,p.yaw,road.deckAttitude??={}).roll
}
