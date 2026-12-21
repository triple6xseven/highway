import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import {pathToFileURL} from 'node:url'
import {City} from '../src/city/drive.js'
import {climbs,crest} from '../src/city/climbs.js'
import {angle,clamp,wrap} from '../src/city/atlas.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {Drift} from '../src/drift.js'
import {FrameBudget} from '../src/frame-budget.js'
import {Pacer,normalizeGraphics,renderCeiling,renderPlan} from '../src/graphics.js'
import {PassRun} from '../src/pass-run.js'
import {stepSeconds,TickClock} from '../src/physics/version.js'
import {mountainSampler,tougeLength} from '../src/touge-track.js'
import {activatePass,passCommand,startPass,stepPass} from '../src/touge-run.js'

export const presentation=Object.freeze({css:[1194,552],dpr:3,quality:'ultra',aa:'fxaa',weather:'clear'})
const [width,height]=presentation.css
const device={ios:true,android:false,tier:'standard'}
const settings=normalizeGraphics({aa:presentation.aa})
const plan=renderPlan(device,presentation.quality,settings)
const maximum=renderCeiling(plan,presentation.quality,presentation.dpr,width,height,true)

// Only these aggregates are available here. Reconstruct deadlines on a
// nominal 60-Hz grid with the same count and duration, NOT the phone's
// original callback timestamps or GPU timings. Sunline's 30 s is a chosen
// exercise duration, not a reconstruction of its recording's length.
export const dryProfiles={
  lastAurora:{index:7,city:true,name:'Last Aurora',windows:[
    {seconds:28,rate:50.8,observed:[1477,683]},{seconds:13,rate:42.3,observed:[1182,546]},
    {seconds:5,rate:36.6,observed:[960,444]}
  ]},
  sunline:{index:11,city:false,name:'Sunline FM',windows:[{seconds:30,rate:52,observed:[1477,683]}]}
}
const product=([w,h])=>w*h
const round=n=>Math.round(n*100)/100
const p95=values=>values.toSorted((a,b)=>a-b)[Math.max(0,Math.ceil(values.length*.95)-1)]??0

function physicalDrive({index,city}){
  const game=city?new City(668,1,'sport'):new Drift(668,1)
  const p=game.player,gate=climbs[index]
  if(city)assert(game.startRidge(gate,1))
  else assert(startPass(game,'practice',1,{index,preset:'sport'}))
  const run=new PassRun(),aim={},input={steer:0,throttle:0,brake:0,handbrake:0}
  run.bind(game,index)
  const curve=city?mountainSampler(index).curvature:game.course.curvature
  return {
    step(){
      const station=city?crest-p.climb:p.s
      let target=21
      for(let d=0;d<=60;d+=6)target=Math.min(target,
        Math.sqrt(7.5/(Math.abs(curve(clamp(station+d,0,tougeLength)))+.00005)+Math.max(d-7,0)*10))
      if(city){
        ridgePoint(gate,p.climb-clamp(p.v*.63,5,17),0,aim)
        input.steer=clamp(angle(Math.atan2(wrap(aim.x-p.x),-wrap(aim.z-p.z))-p.azimuth)*3.1,-.97,.97)
        input.throttle=clamp(.19+(target-p.v)*.17,0,.7)
        input.brake=clamp((p.v-target-.04)*.18,0,.54)
        game.step(stepSeconds,input)
      }else{
        const speed=Math.max(9,p.v),rate=(curve(p.s+5)*speed*speed-1.6*p.x-2.85*p.vx)/speed
        const heading=rate*(game.setup.wheelbase/speed+.067)+.115*(rate-p.dynamics.yawRate)-.16*p.slip
        const rack=game.setup.lock*.86*(1-.91*speed*speed/(135+speed*speed))
        input.steer=clamp(heading/rack,-1,1)
        input.throttle=clamp(.13+.5*(target-p.v),0,1)
        input.brake=clamp(.3*(p.v-target-.25),0,.5)
        if(activatePass(game,input)){
          game.step(stepSeconds,passCommand(game,input))
          stepPass(game)
        }
      }
      run.tick(game)
    },
    finish(){return {station:city?crest-p.climb:p.s,x:p.x,z:p.z,v:p.v,score:run.score,elapsed:run.elapsed,
      valid:run.valid,forecast:run.mode,hits:game.hits,warps:game.warps}}
  }
}

export function simulateDryLandscape(profile,{control=false,adaptive=true}={}){
  const budget=new FrameBudget(),pace=new Pacer(),clock=new TickClock(),drive=physicalDrive(profile)
  budget.reset(plan.target,.8,adaptive)
  budget.setWidePass(adaptive)
  // The recorded group already started at the level-four surface. Don't
  // confuse a cold Ultra render with the start of its recorded window.
  if(adaptive)budget.level=4
  const buffer=()=>{
    const s=budget.scale(maximum)
    return [Math.round(width*s),Math.round(height*s)]
  }
  let now=1000,lastDraw=now,elapsed=0,frames=0,skip=0
  const transitions=[],windows=[]
  for(const window of profile.windows){
    const slots=window.seconds*60,callbacks=Math.round(window.seconds*(control?60:window.rate))
    let previous=0,n=0,skips=0,sim=0
    const gaps=[],cpu=[],budgetStart=buffer()
    for(let i=1;i<=callbacks;i++){
      const slot=Math.round(i*slots/callbacks),dt=(slot-previous)/60
      previous=slot
      now+=dt*1000
      const t=clock.add(dt),start=performance.now()
      for(let j=0;j<t;j++)drive.step()
      const simMs=performance.now()-start
      sim+=simMs
      cpu.push(simMs)
      // Same ordering as animate(): every callback advances physics; only
      // submitted frames feed presentation adaptation.
      const target=budget.capped?30:plan.target
      if(!pace.due(now,target,target===30?'wide':false)){skips++;continue}
      const gap=now-lastDraw
      lastDraw=now
      gaps.push(gap)
      n++
      const revision=budget.revision
      if(budget.sample(Math.min(.15,gap/1000),true,maximum,true,pace.callbackRate))budget.rest()
      if(revision!==budget.revision)transitions.push({seconds:round((now-1000)/1000),reason:budget.reason,
        buffer:buffer(),softwareCap:budget.capped})
    }
    elapsed+=window.seconds;frames+=n;skip+=skips
    windows.push({seconds:window.seconds,reportedHz:window.rate,callbacks,countedDraws:n,
      syntheticCallbackHz:round(callbacks/window.seconds),syntheticDrawHz:round(n/window.seconds),
      syntheticGapP95Ms:round(p95(gaps)),skips,simCpuTotalMs:round(sim),simCpuCallbackP95Ms:round(p95(cpu)),
      observedPixels:product(window.observed),observedBuffer:window.observed,
      modelBufferStart:budgetStart,modelBufferEnd:buffer()})
  }
  const motion=drive.finish()
  return {route:profile.name,entry:profile.city?'City Summit':'Standalone',elapsed,ticks:clock.ticks,frames,skip,motion,windows,transitions}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  console.log(JSON.stringify({fixture:'reconstructed aggregate callback rates; actual Node solver CPU, modeled buffer area, no renderer or device GPU',
    presentation,profiles:Object.values(dryProfiles).map(p=>simulateDryLandscape(p))},null,2))
}
