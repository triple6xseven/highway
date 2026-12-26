import test from 'node:test'
import assert from 'node:assert/strict'
import {mountainSampler,tougeLength} from '../src/touge-track.js'

test('overlapping previews and a synchronous mountain sample finish one centreline',async t=>{
  const {mountainSampler:fresh}=await import('../src/touge-track.js?takeover')
  const s=fresh(4),a=s.prepare(),b=s.prepare(),N=tougeLength*2
  const Original=Float64Array
  let allocations=0
  t.mock.method(globalThis,'Float64Array',class extends Original{
    constructor(...args){super(...args);if(args[0]===N+1)allocations++}
  })
  for(let i=0;i<5;i++){assert.equal(a.next().done,false);assert.equal(b.next().done,false)}
  assert.equal(allocations,2)
  a.return()
  const ref=mountainSampler(4)
  t.mock.restoreAll()
  const expected=ref.point(908.25,-2,{})
  t.mock.method(globalThis,'Float64Array',class extends Original{
    constructor(...args){super(...args);if(args[0]===N+1)allocations++}
  })
  assert.deepEqual(s.point(908.25,-2,{}),expected)
  assert.equal(allocations,2)
  assert.equal(b.next().done,true)
})

test('sparse City samples match the full driven surface across every page seam and wrap',async()=>{
  const {climbs,end}=await import('../src/city/climbs.js')
  const {roadData,sampleRoad}=await import('../src/city/ridge-road.js?paged-reference')
  const lazy=await import('../src/city/ridge-road.js?paged')
  for(const g of climbs){
    const baked=roadData(g),p={},q={}
    for(const d of [end,0,-1,end+1,80.25,79,79.99,1123.7,384.3])
      assert.deepEqual(lazy.sampleRoad(g,d,p),sampleRoad(g,d,q))
    for(let d=-.25;d<=end+1;d+=.625)
      assert.deepEqual(lazy.sampleRoad(g,d,p),sampleRoad(g,d,q))
    assert.deepEqual(lazy.roadData(g),baked)
  }
})

test('a remote summit pose and a full drive never request a whole untouched profile in one call',async t=>{
  const {climbs,crest,end}=await import('../src/city/climbs.js')
  const {ridgePoint}=await import('../src/city/ridge-road.js?max-profile-work')
  const g=climbs[4]
  mountainSampler(g.index).point(0,0,{}) // Count profile work separately from route integration.
  const sin=Math.sin
  let ops=0,total=0
  t.mock.method(Math,'sin',x=>{ops++;return sin(x)})
  function read(d){ops=0;ridgePoint(g,d,-2.45);total+=ops;return ops}
  const cold=read(crest+9)
  assert(cold>0&&cold<300)
  assert.equal(read(crest+9),0,'no recomputation on a repeated remote pose')
  let peak=cold
  for(let d=end;d>=0;d--)peak=Math.max(peak,read(d))
  assert(peak<total/16,'no later request may inherit the old whole-profile hitch')
  const firstTrip=total
  for(let d=0;d<=end;d++)read(d)
  assert.equal(total,firstTrip,'reversal uses the same rows')
})
