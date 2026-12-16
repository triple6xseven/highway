import test from 'node:test'
import assert from 'node:assert/strict'
import { assist } from '../src/assist.js'
import { Arcade } from '../src/arcade.js'
import { createInput } from '../src/input.js'

const idle=()=>({steer:0,boost:false,brake:false,nitro:false})

test('Arcade uses direct thumb steering and coasts after a release',t=>{
  const hud=Object.assign(new EventTarget(),{closest:()=>null,setPointerCapture(){}})
  const control={style:{setProperty(){}},classList:{toggle(){},remove(){}}}
  const environment={
    document:{getElementById:id=>id==='hud'?hud:control},
    window:new EventTarget(),
    screen:{}
  }
  for(const [name,value] of Object.entries(environment)){
    const original=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{value,configurable:true})
    t.after(()=>{
      if(original)Object.defineProperty(globalThis,name,original)
      else delete globalThis[name]
    })
  }
  const p={x:12,vx:0}
  const input=createInput(()=>true,()=>{},()=>{},()=>p,()=>'thumb',()=>false,()=>true,()=>'classic',{analog:{layout:2,fixedPad:false,pushNitro:true}})
  function pointer(type,x,y){
    hud.dispatchEvent(Object.assign(new Event(type),{pointerId:1,button:0,clientX:x,clientY:y}))
    return input.sample(1/60,100)
  }
  assert.deepEqual(pointer('pointerdown',120,240),idle())
  const gas=pointer('pointermove',150,218)
  assert(gas.steer>.4&&gas.steer<.6&&gas.boost&&!gas.nitro)
  assert.deepEqual(pointer('pointermove',185,170),{...idle(),steer:1,nitro:true,boost:true})
  const brake=pointer('pointermove',98,278)
  assert(brake.steer<0&&brake.brake&&!brake.nitro&&!brake.boost)
  assert.deepEqual(pointer('pointerup',98,278),idle())
})

test('Auto holds gas in Race and Drift without changing the steering or nitro',()=>{
  for(const slide of [false,true]){
    const state={...idle(),steer:-.7,nitro:true}
    assist(null,state,false,slide)
    assert.deepEqual(state,{...idle(),steer:-.7,nitro:true,boost:true})
  }
})

test('manual steering, nitro and braking take priority in Arcade',()=>{
  const race=new Arcade()
  const state={...idle(),steer:.67,nitro:true}
  assist(race,state,true,false)
  assert.deepEqual(state,{...idle(),steer:.67,nitro:true,boost:true})
  const brake={...idle(),brake:true}
  assist(race,brake,true,false)
  assert.deepEqual(brake,{...idle(),brake:true})
})

test('Auto avoids a parked player when collisions are on and leaves ghost cars alone',()=>{
  for(const collisions of [true,false]){
    const race=new Arcade(17,0,{seat:0,traffic:false,collisions})
    const car={s:80,v:0,x:race.player.x}
    race.match={contact:collisions?{}:null,previous:{car}}
    let clearance=Infinity
    for(let frame=0;frame<6*60;frame++){
      const state=idle()
      assist(race,state,true,false)
      race.step(1/120,state)
      race.step(1/120,state)
      if(Math.abs(race.player.s-car.s)<5)clearance=Math.min(clearance,Math.abs(race.player.x-car.x))
    }
    assert(race.player.s>car.s+20)
    assert(collisions?clearance>2.2:clearance<.1)
    assert.equal(race.traffic.length,0)
  }
})

test('Auto checks the last guest even before other drivers send their first sample',()=>{
  const race=new Arcade(17,0,{seat:0,traffic:false,collisions:true})
  const car={s:13,v:0,x:race.player.x}
  race.player.v=38
  race.match={contact:{},extras:[{}, {previous:{car}}]}
  const state=idle()
  assist(race,state,true,false)
  assert(state.brake&&!state.boost)
})

test('the Arcade pilot brakes when a full row blocks the road',()=>{
  const race=new Arcade()
  race.player.v=42
  race.traffic=Array.from({length:8},(_,lane)=>({s:17,x:(lane-3.5)*3.8,v:15}))
  const state=idle()
  assist(race,state,true,false)
  assert(state.brake&&!state.boost)
  assert.equal(state.steer,0)
})

test('the Arcade pilot escapes a slower lane and passes traffic at 30 and 60 Hz',()=>{
  for(const variant of [0,1,2]){
    for(const hz of [30,60]){
      const race=new Arcade(7,variant)
      let changed=false
      for(let i=0;i<35*hz;i++){
        const state=idle()
        assist(race,state,true,false)
        assert(Math.abs(state.steer)<=1)
        for(let tick=0;tick<120/hz;tick++)race.step(1/120,state)
        if(Math.abs(race.player.x+1.9)>3)changed=true
      }
      assert(changed&&race.player.passes>5)
      assert(race.player.s>1200)
      assert.equal(race.hits,0)
    }
  }
})
