import test from 'node:test'
import assert from 'node:assert/strict'
import {gapEvidence,installStreamProbe,specifiedBytes,streamSummary} from './descent-stream-probe.js'
import {City} from '../src/city/drive.js'
import {climbs,crest} from '../src/city/climbs.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {stepSeconds} from '../src/physics/version.js'

test('scene upload bytes respect the WebGL2 offset/length overload and sliced views',()=>{
 const view=new Uint16Array(new ArrayBuffer(40),4,9)
 assert.deepEqual([specifiedBytes(view),specifiedBytes(view,2),specifiedBytes(view,2,4),specifiedBytes(new Uint8Array(4).buffer),specifiedBytes(null)],[18,14,8,4,0])
})
test('submit groups associate the following draw gap with its preceding workload',()=>{
 const row={s:1500,start:0,ms:2,built:0,resident:5,geometry:82,uploads:2,bytes:19,storage:128}
 const s=streamSummary([row,{...row,s:1600,start:18,ms:7,built:1,resident:6,geometry:85},{...row,s:1720,start:100,uploads:0,bytes:0}])
 assert.equal(s.groups['complete+upload'].peakNextDrawStartGapMs,82)
 assert.equal(s.groups['no-complete+upload'].peakNextDrawStartGapMs,18)
 assert.equal(s.groups['no-complete+no-upload'].peakNextDrawStartGapMs,null)
 assert.equal(s.groups['no-complete+no-upload'].allocationOnlyBytes,128)
 assert.equal(s.crossed120mBoundaries,2)
 assert.equal(s.buildFrames[0].frame,2)
})
test('Violet Fang has an uninterrupted 220 m Gas-only segment plus overshoot',()=>{
 const city=new City(23,29,'sport'),route=climbs[4],start=1500,lane=ridgePoint(route,crest-start,0)
 assert.equal(route.name,'Violet Fang');lane.azimuth+=Math.PI
 assert(city.travel(route.id,0,lane))
 const hits=city.hits,warps=city.warps
 for(let i=0;i<2400&&crest-city.player.climb-start<250;i++)city.step(stepSeconds,{steer:0,throttle:1})
 assert(crest-city.player.climb-start>=250)
 assert.equal(city.hits,hits);assert.equal(city.warps,warps)
})

test('elapsed draw gaps split at exact boundaries, including simulation on skipped callbacks',()=>{
 const callbacks=[
  {raf:0,start:1,end:20,simStart:2,simEnd:4,hudStart:12,hudEnd:18},
  {raf:30,start:31,end:41,simStart:32,simEnd:40,paced:true},
  {raf:60,start:66,end:90,simStart:66,simEnd:79,hudStart:84,hudEnd:89}
 ]
 const frames=[{start:5,ms:7,callback:0,built:1,bytes:19},{start:80,ms:3,callback:2,built:2,bytes:47}]
 const {longestDrawGaps:[g],longestCallback:c}=gapEvidence(frames,callbacks)
 assert.deepEqual(g,{fromDraw:1,toDraw:2,gapMs:75,previousSections:1,previousUploadBytes:19,
  callbackIntervals:2,pacedSkips:1,peakCallbackEntryGapMs:35,previousDrawMs:7,simMs:21,hudMs:6,
  otherCallbackMs:5,outsideObservedCallbackMs:36})
 assert.deepEqual(c,{from:1,to:2,entryGapMs:35,rafStampGapMs:30,previousCallbackMs:10,previousDrawMs:0,
  simMs:8,hudMs:0,otherCallbackMs:2,outsideObservedCallbackMs:25,previousWasPaced:true})
})
test('equal 100 ms draw gaps separate elapsed submission time from unattributed time outside callbacks',()=>{
 for(const inside of [2,82]){
  const frames=[{start:10,ms:inside,callback:0},{start:110,ms:1000,callback:1}]
  const callbacks=[{raf:0,start:8,end:12+inside},{raf:100,start:108,end:1110}]
  const {longestDrawGaps:[g],longestCallback:c}=gapEvidence(frames,callbacks)
  assert.equal(g.gapMs,100);assert.equal(c.entryGapMs,100);assert.equal(c.previousDrawMs,inside)
  assert.equal(g.previousDrawMs,inside);assert.equal(g.outsideObservedCallbackMs,96-inside)
  assert.equal(g.otherCallbackMs,4);assert.equal(g.simMs+g.hudMs,0)
 }
 assert.deepEqual(gapEvidence([],[]),{callbacks:0,longestCallback:null,longestDrawGaps:[]})
})

test('capture hooks use a common clock, stop after disarming and clear previous captures',t=>{
 let now=0,touch
 t.mock.method(performance,'now',()=>now)
 const gl={},world={renderer:{getContext:()=>gl,info:{memory:{geometries:2}}},passBuilt:0,
  streamFixtureCounters:{resident:1},draw(){now+=8}},
  target={addEventListener(_,fn){touch=fn}},
  probe=installStreamProbe(world,()=>1500,target)
 const gas={isTrusted:true,pointerType:'touch',target:{closest:()=>true}}
 probe.arm()
 touch({...gas,isTrusted:false})
 probe.callback(()=>{world.draw()},0)
 touch(gas)
 probe.callback(()=>{probe.sim(now,3);now+=3;world.draw();probe.hud(()=>{now+=5})},1)
 now+=55
 probe.callback(()=>{probe.paced();now+=2},50)
 now+=16
 probe.callback(()=>{world.draw()},85)
 const {frames,callbacks,overflow}=probe.stop()
 assert.equal(overflow,false);assert.equal(frames.length,2);assert.equal(callbacks.length,3)
 const {longestDrawGaps:[g]}=gapEvidence(frames,callbacks)
 assert.deepEqual([g.gapMs,g.previousDrawMs,g.simMs,g.hudMs,g.otherCallbackMs,g.outsideObservedCallbackMs,g.pacedSkips],
  [86,8,0,5,2,71,1])
 probe.callback(()=>world.draw(),100)
 assert.equal(callbacks.length,3);assert.equal(frames.length,2)
 probe.arm();assert.deepEqual(probe.stop(),{frames:[],callbacks:[],overflow:false})
})
