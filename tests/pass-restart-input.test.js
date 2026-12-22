import test from 'node:test'
import assert from 'node:assert/strict'
import {createInput} from '../src/input.js'
import {passRestartInput} from '../src/pass-restart-input.js'
import {City} from '../src/city/drive.js'
import {climbs} from '../src/city/climbs.js'
import {Drift} from '../src/drift.js'
import {startPass,activatePass,passCommand,stepPass} from '../src/touge-run.js'
import {resetPassCar} from '../src/ride-contact.js'
import {tuneRuleset,stepSeconds} from '../src/physics/version.js'

function controls(t,getDrive){
  const nodes=Object.fromEntries(['hud','thumbGuide','stick','left','right','gas','brake','handbrake','nitro'].map(id=>[id,
    Object.assign(new EventTarget(),{id,setPointerCapture(){},classList:{toggle(){},add(){},remove(){}},
      style:{setProperty(){}},getBoundingClientRect:()=>({width:0,height:0})})]))
  const win=Object.assign(new EventTarget(),{innerWidth:800,innerHeight:400})
  const doc=Object.assign(new EventTarget(),{hidden:false,getElementById:id=>nodes[id],elementFromPoint:()=>null})
  nodes.hud.contains=node=>Object.values(nodes).includes(node)
  for(const [name,value] of Object.entries({window:win,screen:{},document:doc})){
    const old=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{value,configurable:true})
    t.after(()=>old?Object.defineProperty(globalThis,name,old):delete globalThis[name])
  }
  let playing=true
  const input=createInput(()=>playing,()=>{},()=>{},()=>getDrive().player,()=>'touch',
    ()=>true,()=>false,()=>'sport',{analog:{}})
  function gas(type,id=19,y=315){
    nodes.gas['on'+type](Object.assign(new Event(type),{pointerId:id,button:0,pointerType:'touch',clientX:720,clientY:y}))
  }
  return {input,gas,suspend(){playing=false},resume(){playing=true}}
}

for(const mode of ['standalone','city']){
  for(const path of ['drive','pause']){
    test(mode+' '+path+' Retry keeps the real held accelerator across a timings reset',t=>{
      const city=mode==='city',gate=climbs[2],g=city?new City(12,1):new Drift(12,1)
      if(!city)assert(startPass(g,'practice',-1,{index:2}))
      const reset=()=>{
        if(city)assert(g.startRidge(gate,-1))
        else resetPassCar(g,true)
      }
      if(city)reset()
      const {input,gas,suspend,resume}=controls(t,()=>g)
      const handoff=passRestartInput(input)
      const grid=city?g.player.climb:0
      const distance=()=>city?g.player.climb-grid:g.player.s
      const step=()=>{
        const command=input.sample(stepSeconds)
        if(city)g.step(stepSeconds,command)
        else if(activatePass(g,command)){g.step(stepSeconds,command);stepPass(g)}
      }
      gas('pointerdown')
      gas('pointermove',19,297) // 70%, not forced to full throttle.
      for(let i=0;i<240;i++)step()
      assert(distance()>2)
      const warp=g.warps||0
      if(path==='pause'){
        suspend()
        handoff.pause(g)
        assert.equal(input.sample(stepSeconds).throttle,0)
      }
      handoff.retry(g,()=>{
        if(path==='pause'){
          resume()
          handoff.leave() // main's screenChange('drive') after Pause
          input.clear()
        }
        reset()
        input.restart()
        return true
      })
      assert.equal(g.warps,warp+1)
      assert(Math.abs(distance())<.05)
      assert.equal(input.sample(stepSeconds).throttle,.7)
      for(let i=0;i<240;i++)step()
      assert(distance()>2,'the actual car leaves the line without a new contact')
      gas('pointerup')
      assert.equal(input.sample(stepSeconds).throttle,0)
      assert(!input.manualDriveActive())
    })
  }
}

for(const ended of ['pointerup','pointercancel','lostpointercapture','rejected','unrelated','resume','guest joins','handoff warp','split attaches']){
  test('a cancelled or unrelated pass operation never carries Gas: '+ended,t=>{
    const g=new Drift(4,1),different=new Drift(5,1)
    assert(startPass(g,'practice',1,{index:2}))
    assert(startPass(different,'practice',1,{index:4}))
    const {input,gas,resume,suspend}=controls(t,()=>g)
    const handoff=passRestartInput(input)
    gas('pointerdown')
    suspend();handoff.pause(g)
    if(ended.startsWith('pointer')||ended==='lostpointercapture')gas(ended)
    resume()
    if(ended==='guest joins')g.match={seat:0}
    if(ended==='handoff warp')g.warps=1
    if(ended==='resume'){
      handoff.leave()
      input.clear()
    }else handoff.retry(ended==='unrelated'?different:g,drive=>{
      if(ended==='rejected')return false
      handoff.leave();input.clear()
      const connected=drive.match
      if(connected)drive.match=null
      resetPassCar(drive,true)
      return true
    },ended!=='split attaches')
    for(let i=0;i<240;i++){
      const cmd=input.sample(stepSeconds)
      assert.equal(cmd.throttle,0)
      assert.equal(activatePass(g,cmd),false,'no fabricated throttle starts the timer')
    }
    assert.equal(g.player.s,0)
  })
}

for(const release of [true,false])test('Pass Recover clears old actuator state, '+(release?'released gas stays parked':'held touch drives the very first tick'),t=>{
  const g=new Drift(668,31)
  assert(startPass(g,'practice',1,{index:0,preset:'pro'}))
  const p=g.player,{input,gas}=controls(t,()=>g)
  function step(){
    const cmd=input.sample(stepSeconds)
    assert(activatePass(g,cmd))
    g.step(stepSeconds,passCommand(g,cmd));stepPass(g)
    return cmd
  }
  gas('pointerdown')
  for(let i=0;i<800&&!p.shift;i++)step()
  assert(p.shift>0&&p.boost>.9,'recover during a real loaded upshift')
  if(release)gas('pointerup')
  resetPassCar(g,false)
  const s=p.s
  assert(p.v===0&&p.boost===0&&p.brake===0&&p.handbrake===0&&p.shift===0)
  const first=step()
  assert.equal(first.throttle,release?0:1)
  assert.equal(p.boost>0,!release,'the next real sample reaches the engine')
  for(let i=0;i<119;i++)step()
  if(release)assert.equal(p.s,s,'must not coast from stale throttle on the sloping course')
  else assert(p.s>s+1,'no second tap')
})

test('old recovery mechanics are preserved for archived sessions',()=>{
  const g=new Drift(668,31)
  assert(startPass(g,'practice',1,{index:0,preset:'sport'}))
  g.surface.version=tuneRuleset
  Object.assign(g.player,{boost:.75,brake:.6,handbrake:.4,shift:.12})
  resetPassCar(g,false)
  assert.deepEqual(['boost','brake','handbrake','shift'].map(key=>g.player[key]),[.75,.6,.4,.12])
})
