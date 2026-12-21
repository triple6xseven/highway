// A local AI driver, not a received player or a sampled ghost. Worker-only in
// the game: each attempt owns its chassis, tyres, input policy and timing lines.
import {Drift} from './drift.js'
import {City} from './city/drive.js'
import {angle,clamp,wrap} from './city/atlas.js'
import {ridgePoint} from './city/ridge-road.js'
import {climbs,approach,crest} from './city/climbs.js'
import {startPass,activatePass,passCommand,stepPass} from './touge-run.js'
import {stepSeconds as dt} from './physics/version.js'
import {mountainRoute,tougeLength} from './mountain-contract.js'
import {mountainSampler} from './touge-track.js'
import {PassRun} from './pass-run.js'
import {orbitalReferenceInput} from './reflex-orbital-input.js'

function ribbonPilot(g,index,direction){
  if(index===14)return orbitalReferenceInput(direction,true)
  const {curvature}=g.course
  let release=-1,next=0,sign=0,plan=0,target=25
  return (g,other)=>{
    const p=g.player,grip=g.weather?.grip??1
    // Plan the next 68 metres at 30 Hz; act on current slip/rack at 120 Hz.
    if(plan++%4===0){
      target=25
      for(let d=0;d<=68;d+=4)target=Math.min(target,
        Math.sqrt(7.25*grip/(Math.abs(curvature(p.s+d))+.00005)+Math.max(d-7,0)*12))
    }
    const speed=Math.max(9,p.v),bend=curvature(p.s+5)
    // Give the other driver a lane on a straight; never move either car or
    // change the opponent's speed to manufacture a close race.
    const lane=other&&Math.abs(other.station-p.s)<12&&Math.abs(bend)<.002?
      (other.lane>=0?-2.25:2.25):0
    const rate=(bend*speed*speed-1.6*(p.x-lane)-2.85*p.vx)/speed
    const angle=rate*(g.setup.wheelbase/speed+.067)+.115*(rate-p.dynamics.yawRate)-.16*p.slip
    const rack=g.setup.lock*.86*(1-.91*speed*speed/(135+speed*speed))
    if(g.time>=next&&p.v>14&&Math.abs(bend)>.004&&Math.abs(p.x)<1.7){
      release=g.time+.207;next=g.time+3.8;sign=Math.sign(bend)
    }
    const slide=g.time<release
    return {steer:slide?.79*sign:clamp(angle/rack,-1,1),throttle:clamp(.13+.5*(target-p.v),0,1),
      brake:clamp(.3*(p.v-target-.25),0,.5),handbrake:slide?1:0}
  }
}

function cityPilot(gate,direction){
  const sign=-direction,road=mountainSampler(gate.index),aim={}
  let release=-1,next=0,flick=0,plan=0,target=25
  return g=>{
    const p=g.player
    if(plan++%4===0){
      target=Math.min(gate.index===10?24.8:25.2,7+Math.max(0,Math.abs(p.climb-crest)-9)*.26)
      for(let d=0;d<=60;d+=6){
        const s=clamp(crest-p.climb-sign*d,0,tougeLength)
        target=Math.min(target,Math.sqrt(8.55*(g.weather?.grip??1)/(Math.abs(road.curvature(s))+.00005)+Math.max(d-7,0)*10))
      }
    }
    ridgePoint(gate,p.climb+sign*clamp(p.v*.63,5,17),-.65,aim)
    const err=angle(Math.atan2(wrap(aim.x-p.x),-wrap(aim.z-p.z))-p.azimuth)
    if(p.climb>(gate.index===2&&direction===1?455:240)&&p.climb<crest-160&&
       p.v>13&&p.v<29&&Math.abs(err)>.032&&g.time>=next){
      release=g.time+(gate.index===10?.18:.192);next=g.time+4.4;flick=Math.sign(err)
    }
    const slide=g.time<release
    return {steer:slide?.82*flick:clamp(err*3.1,-.97,.97),throttle:clamp(.19+(target-p.v)*.17,0,.7),
      brake:clamp((p.v-target-.04)*.18,0,.54),handbrake:slide?1:0}
  }
}

// [uphill, downhill] by the stable route index. Never relabel archived ghosts.
const rivalGarage=[
  [1,0],[3,4],[1,1],[0,2],[4,0],[1,3],[1,1],[0,4],
  [3,3],[2,0],[4,1],[1,1],[1,2],[4,0],[1,1]
]

export function createReflexDrive({index,direction,city=false,seed=668,weather=null,clock=0,trafficOffset=0,entrySpeed=0,lane=0}){
  const route=mountainRoute(index)
  if(!route||![-1,1].includes(direction)||city&&!route.pose)throw Error('Unsupported rival starting grid')
  // The chosen chassis is used by the tyre/drivetrain solver, not a reskin.
  // Orbital's banked release specifically uses the Sport Kaido.
  const variant=rivalGarage[index][direction===1?1:0]
  const g=city?new City(seed,variant,'sport'):new Drift(seed,variant)
  const p=g.player,slot=lane<0?2.45:-2.45
  let pilot,finish=null,frontSpin=0,rearSpin=0
  if(city){
    const gate=climbs[index]
    const grid=ridgePoint(gate,direction===1?crest:approach,slot)
    if(direction===1)grid.azimuth=Math.atan2(-grid.fx,grid.fz)
    if(!g.travel(gate.id,0,grid))throw Error('Invalid rival starting grid')
    g.launchPortal(false,clamp(entrySpeed,0,27))
    pilot=cityPilot(gate,direction)
  }else{
    startPass(g,'practice',direction,{index,preset:'sport'})
    p.x=slot
    pilot=ribbonPilot(g,index,direction)
  }
  g.time=clock;g.trafficOffset=trafficOffset
  if(weather)Object.defineProperty(g,'weather',{value:structuredClone(weather),configurable:true})
  const run=new PassRun(card=>{finish=card})
  run.bind(g,index)
  return {
    launch(state){
      // Warmed at a timing gate, possibly minutes earlier. Align the private
      // forecast clock to the actual start, and use the real City entry speed.
      if(run.elapsed||finish)return
      g.time=state.clock;g.trafficOffset=state.trafficOffset
      if(g.weather)delete g.weather
      if(state.weather)Object.defineProperty(g,'weather',{value:state.weather,configurable:true})
      if(city)g.launchPortal(false,clamp(state.entrySpeed,0,27))
      run.bind(g,index)
    },
    step(other){
      if(finish)return
      const input=pilot(g,other)
      if(city)g.step(dt,input)
      else if(activatePass(g,input)){g.step(dt,passCommand(g,input));stepPass(g)}
      run.tick(g)
      frontSpin+=p.dynamics.frontWheel*dt/g.setup.radius
      rearSpin+=p.dynamics.rearWheel*dt/g.setup.radius
    },
    get finished(){return !!finish},
    pose(){
      const station=city?(direction===1?crest-p.climb:p.climb-approach):p.s
      return {name:'ReflexCore',metric:'rival',variant,station,s:p.s,x:p.x,z:p.z,ridge:p.ridge,climb:p.climb,
        altitude:p.altitude,azimuth:p.azimuth,yaw:p.yaw,roll:p.roll,pitch:p.pitch,airPitch:p.airPitch,airY:p.airY,
        slip:p.slip,v:p.v,steer:p.steer,brake:p.brake,rack:{angle:p.dynamics.wheelAngle,frontSpin,rearSpin},
        elapsed:finish?.time??run.elapsed,drift:finish?.drift??run.score,hits:g.hits,finished:!!finish,valid:finish?.valid??run.valid}
    }
  }
}
