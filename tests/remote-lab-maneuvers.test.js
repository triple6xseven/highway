import test from 'node:test'
import assert from 'node:assert/strict'
import {command,physicsTests} from '../src/remote-lab-protocol.js'
import {labCar,labPilot,advanceLab,stationOf,createLabDrive} from '../src/remote-lab-drive.js'
import {labManeuver} from '../src/remote-lab-maneuvers.js'
const cfg={mode:'standalone',route:4,station:1500},controls={steer:0,throttle:.65,brake:0,handbrake:0}
const cmd=(action,extra={})=>command({type:'command',seq:1,action,scenario:cfg,...extra})
test('manual bursts admit only finite bounded pedals and fixed durations; physics is a named authored program',()=>{
  assert.deepEqual(cmd('manual',{durationMs:250,control:{...controls,other:'ignored'}}).control,controls)
  for(const durationMs of [0,1,3000,Infinity,NaN,'1000'])assert.equal(cmd('manual',{durationMs,control:controls}),null)
  for(const control of [{...controls,steer:1.01},{...controls,throttle:-.01},{...controls,brake:Infinity},{...controls,handbrake:NaN},{steer:0,throttle:.65,brake:0},null])assert.equal(cmd('manual',{durationMs:1000,control}),null)
  for(const name of physicsTests)if(name!=='city-drift')assert.equal(cmd('physics',{test:name}).test,name)
  assert.equal(cmd('physics',{test:'city-drift'}),null)
  assert.equal(command({type:'command',seq:1,action:'physics',scenario:{...cfg,mode:'city'},test:'city-drift'}).test,'city-drift')
  assert.equal(cmd('physics',{test:'eval(1)'}),null)
})
test('all named route/mode/position physical programs terminate within their tick budget; crashes are explicit',t=>{
  for(const name of physicsTests){
    let complete=0,collision=0,observedDrift=0,controlled=0
    for(const mode of name==='city-drift'?['city']:['city','standalone'])for(let route=0;route<17;route++)for(const station of [220,1500,2100]){
      const r=labCar({mode,route,station}),m=labManeuver({action:'physics',test:name},r,stationOf),scratch={input:{},aim:{}}
      while(!m.done)m.step(target=>labPilot(r,target,scratch.input,scratch.aim),c=>advanceLab(r,c))
      const result=m.report();assert(result.actualTicks<=result.plannedTicks);assert(result.phases.length>0)
      assert(result.phases.every(p=>p.ticks>0&&p.ticks<=p.plannedTicks))
      if(result.outcome==='complete'){complete++;assert.equal(result.actualTicks,result.plannedTicks);assert.equal(r.hits,0)}
      else{collision++;assert(result.outcome==='Collision'||result.outcome==='Left legal test area');assert(result.actualTicks<=result.plannedTicks)}
      if(result.phases.some(p=>p.driftSeconds>0))observedDrift++
      const qualified=result.outcome==='complete'&&result.observedSideslipSeconds>=.15&&Math.max(...result.phases.map(p=>p.peakSlip))<.9&&result.phases.at(-1).end.slipRad<.18&&result.phases.at(-1).end.speedMs>5
      if(name==='drift'||name==='city-drift')assert.equal(result.controlledDrift,qualified)
      if(qualified)controlled++
    }
    assert.equal(complete+collision,name==='city-drift'?51:102)
    if(name==='city-drift'){assert.equal(complete,51);assert(controlled>=35)}
    if(name==='brake'||name==='slalom')assert.equal(complete,102)
    if(name==='drift'){assert(complete>0);assert(observedDrift>0)}
    t.diagnostic(`${name}: ${complete} complete, ${collision} interrupted, ${observedDrift} with observed sideslip, ${controlled} controlled`)
  }
})
test('manual burst requires the selected prepared car and freezes simulation after exactly 120 ticks',()=>{
  const keys=['innerWidth','innerHeight','devicePixelRatio'],old=keys.map(k=>globalThis[k]);Object.assign(globalThis,{innerWidth:667,innerHeight:308,devicePixelRatio:1})
  try{
    const reports=[],renderer={getContext:()=>({isContextLost:()=>false}),info:{render:{frame:0}}};let r
    const world={renderer,target:30,adaptationVersion:0,requestCityVisuals:()=>'ready',adapt(){},draw(race){r=race;renderer.info.render.frame++},report:()=>({resolution:[440,203],renderViewport:[667,308],quality:'eco'})}
    const runner=createLabDrive({world:()=>world,settings:()=>({target:'30'}),receipt:(seq,status,data)=>reports.push({seq,status,data}),progress(){},status(){},build:'test'})
    const manual=cmd('manual',{durationMs:1000,control:controls})
    runner.apply(manual);assert.equal(reports.at(-1).status,'rejected');assert.equal(runner.stage,'idle')
    runner.apply(cmd('prepare'));let now=1000;runner.draw(now);assert.equal(runner.stage,'ready')
    const initial=r
    runner.apply({...manual,scenario:{...cfg,route:5}});assert.equal(reports.at(-1).status,'rejected');assert.equal(runner.stage,'ready')
    runner.apply(manual);for(let i=0;i<1000&&runner.stage!=='ready';i++)runner.draw(now+=34)
    assert.equal(r,initial);assert.equal(reports.at(-1).status,'complete');const d=reports.at(-1).data
    assert.equal(d.actualTicks,120);assert.equal(d.plannedTicks,120);assert(d.meters>0);assert.equal(d.outcome,'complete')
    const frozen=[stationOf(r),r.player.v,r.time];for(let i=0;i<20;i++)runner.draw(now+=34);assert.deepEqual([stationOf(r),r.player.v,r.time],frozen)
    runner.apply(cmd('manual',{durationMs:250,control:{...controls,throttle:0,brake:1}}));for(let i=0;i<1000&&runner.stage!=='ready';i++)runner.draw(now+=34)
    assert.equal(reports.at(-1).data.actualTicks,30);assert.equal(r,initial)
    runner.apply(manual);runner.draw(now+=34);runner.stop('Local input');const stopped=renderer.info.render.frame;runner.draw(now+=34);assert.equal(renderer.info.render.frame,stopped);assert.equal(reports.at(-1).status,'aborted')
  }finally{for(let i=0;i<keys.length;i++)if(old[i]===undefined)delete globalThis[keys[i]];else globalThis[keys[i]]=old[i]}
})

test('standalone mobile maneuver aborts rather than catching up over a capture-sized callback gap',()=>{
  const keys=['innerWidth','innerHeight','devicePixelRatio'],old=keys.map(k=>globalThis[k])
  Object.assign(globalThis,{innerWidth:667,innerHeight:308,devicePixelRatio:1})
  try{
    const reports=[],renderer={getContext:()=>({isContextLost:()=>false}),info:{render:{frame:0}}}
    const world={renderer,target:30,adaptationVersion:0,requestCityVisuals:()=>'ready',adapt(){},draw(){renderer.info.render.frame++},
      report:()=>({resolution:[440,203],renderViewport:[667,308],quality:'eco'})}
    const runner=createLabDrive({world:()=>world,phone:true,settings:()=>({target:'30'}),
      receipt:(seq,status,data)=>reports.push({seq,status,data}),progress(){},status(){},build:'test'})
    runner.apply(cmd('physics',{test:'brake'}))
    const start=1000
    for(let i=0;i<=6;i++)runner.draw(start+i*(1000/30))
    const frames=renderer.info.render.frame
    runner.draw(start+200+600)
    assert.equal(runner.stage,'idle')
    const result=reports.at(-1),d=result.data
    assert.equal(result.status,'aborted')
    assert.equal(d.reason,'Interrupted maneuver clock')
    assert.equal(d.interruptions,1)
    assert.equal(d.actualTicks,24,'reproduce partial tick count from CI, not a synthetic complete run')
    assert.equal(d.plannedTicks,720)
    assert.equal(d.endM,1500.135)
    assert.equal(renderer.info.render.frame,frames,'no submission after terminal interruption')
    for(let i=1;i<=5;i++)runner.draw(start+800+i*34)
    assert.equal(renderer.info.render.frame,frames)
    assert.equal(reports.length,1,'no automatic retry or second receipt')
  }finally{for(let i=0;i<keys.length;i++)if(old[i]===undefined)delete globalThis[keys[i]];else globalThis[keys[i]]=old[i]}
})
