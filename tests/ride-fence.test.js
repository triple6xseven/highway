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
  let submissions=0,polls=0,deleted=0
  const gl={SYNC_GPU_COMMANDS_COMPLETE:1,isContextLost:()=>false,
    fenceSync(){submissions++;now+=210;return {}},
    clientWaitSync(){polls++},
    deleteSync(){deleted++}}
  const renderer={getContext:()=>gl,info:{render:{calls:1,triangles:2}}}
  const world={renderer,adaptationVersion:-1},game={city:false,player:{}}
  frame.hud(now,1,world,2,game)
  assert.equal(now,1000,'normal driving does not sample a fence')
  assert.equal(frame.wantsGpu,false)
  node('serverGpuProbes').checked=true
  node('serverRecord').onclick()
  assert.equal(frame.wantsGpu,true)
  let report
  const draw=RideTrace.prototype.draw
  t.mock.method(RideTrace.prototype,'draw',function(...args){
    draw.apply(this,args)
    report=this
  })
  const timing=frame.timing
  timing.begin(1000)
  frame(1000)
  for(let i=0;i<9;i++)timing.mark(i)
  now+=3
  timing.mark(9)
  frame.hud(1000,1,world,2,game)
  timing.mark(10)
  timing.end(1)
  assert.equal(report.work,213)
  assert.equal(report.exit,1213)
  assert.equal(report.otherWork,210)
  now=1300
  timing.begin(now)
  frame(now)
  for(let i=0;i<10;i++)timing.mark(i)
  frame.hud(now,1,world,2,game)
  timing.mark(10)
  timing.end(1)
  assert.deepEqual(timing.report('local').spans[0].dominant,{callback:'previousDraw',stage:'queueFence',ms:210})
  assert.equal(submissions,1,'an expensive fence cannot recur in that recording')
  assert.equal(polls,0,'a slow submission must not cause another driver call')
  frame.idle()
  assert.equal(deleted,1,'the one outstanding fence is released outside active drive')
})

test('A slow fence poll also disables future samples and is not reported as outside work',t=>{
  const nodes=new Map()
  const node=id=>{
    if(!nodes.has(id))nodes.set(id,{textContent:'',addEventListener(){},setAttribute(){}})
    return nodes.get(id)
  }
  const stub=(key,value)=>{
    const original=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(()=>original?Object.defineProperty(globalThis,key,original):Reflect.deleteProperty(globalThis,key))
  }
  stub('document',{getElementById:node,addEventListener(){}})
  stub('addEventListener',()=>{})
  stub('navigator',{userAgent:''})
  stub('matchMedia',()=>({matches:false}))
  stub('innerWidth',800);stub('innerHeight',400);stub('devicePixelRatio',2)
  let now=1000,polls=0,submissions=0
  t.mock.method(performance,'now',()=>now)
  const frame=installRideLog(node('rideLogToggle'),node('rideLogCopy'),node('rideLogStatus'),
    ()=>({transport:{sent:0,skipped:0},extra:{area:()=>'Ember Circuit',slide:()=>false}}),()=>{})
  const gl={SYNC_GPU_COMMANDS_COMPLETE:1,WAIT_FAILED:-1,TIMEOUT_EXPIRED:0,isContextLost:()=>false,
    fenceSync(){submissions++;return {}},deleteSync(){},clientWaitSync(){polls++;now+=220;return 0}}
  const world={renderer:{getContext:()=>gl,info:{render:{calls:1,triangles:2}}},adaptationVersion:-1},game={city:false,player:{}}
  assert.equal(frame.wantsGpu,false)
  node('serverGpuProbes').checked=true
  node('serverRecord').onclick()
  assert.equal(frame.wantsGpu,true)
  const timing=frame.timing
  for(const stamp of [1000,1030,1270]){
    now=stamp
    timing.begin(stamp)
    frame(stamp)
    for(let i=0;i<10;i++)timing.mark(i)
    frame.hud(stamp,0,world,0,game)
    timing.mark(10);timing.end(1)
  }
  const s=timing.report('local').spans[0]
  assert.deepEqual(s.dominant,{callback:'previousDraw',stage:'queuePoll',ms:220})
  assert.equal(s.outsideMaxMs,20)
  assert.equal(submissions,1)
  assert.equal(polls,1)
})
