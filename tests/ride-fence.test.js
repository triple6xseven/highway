import test from 'node:test'
import assert from 'node:assert/strict'
import {installRideLog} from '../src/ride-log.js'
import {RideTrace} from '../src/ride-trace.js'

test('the extended log samples a fence within the measured callback, never in normal play',t=>{
  const nodes=new Map()
  const node=id=>{
    if(!nodes.has(id))nodes.set(id,{textContent:'',addEventListener(){},setAttribute(){}})
    return nodes.get(id)
  }
  const stub=(key,value)=>{
    const original=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(()=>{
      if(original)Object.defineProperty(globalThis,key,original)
      else Reflect.deleteProperty(globalThis,key)
    })
  }
  stub('document',{getElementById:node,addEventListener(){}})
  stub('addEventListener',()=>{})
  stub('navigator',{userAgent:''})
  stub('matchMedia',()=>({matches:false}))
  stub('innerWidth',800)
  stub('innerHeight',400)
  stub('devicePixelRatio',2)
  let now=1000
  t.mock.method(performance,'now',()=>now)
  const frame=installRideLog(node('rideLogToggle'),node('rideLogCopy'),node('rideLogStatus'),
    ()=>({transport:{sent:0,skipped:0},extra:{area:()=>'Ember Circuit',slide:()=>false}}),()=>{})
  const gl={SYNC_GPU_COMMANDS_COMPLETE:1,isContextLost:()=>false,
    fenceSync(){now+=210;return {}},clientWaitSync(){}}
  const renderer={getContext:()=>gl,info:{render:{calls:1,triangles:2}}}
  const world={renderer,adaptationVersion:-1},game={city:false,player:{}}
  frame.hud(now,1,world,2,game)
  assert.equal(now,1000,'normal driving does not sample a fence')
  node('serverRecord').onclick()
  let report
  const draw=RideTrace.prototype.draw
  t.mock.method(RideTrace.prototype,'draw',function(...args){
    draw.apply(this,args)
    report=this
  })
  frame(1000)
  now+=3
  frame.hud(1000,1,world,2,game)
  assert.equal(report.work,213)
  assert.equal(report.exit,1213)
  assert.equal(report.otherWork,210)
})
