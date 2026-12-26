import test from 'node:test'
import assert from 'node:assert/strict'
import {climbByIndex,entryGate,crest} from '../src/city/climbs.js'
import {City,floorAt} from '../src/city/drive.js'
import {basslineArrival,basslineGate,basslineDescentIndex,passesBasslineGate} from '../src/city/bassline-gate.js'
import {paintBasslineMarker} from '../src/city/bassline-marker.js'
import {elevation,eventById,districtName,street} from '../src/city/atlas.js'
import {chunkIndex,chunks,insideSolid,solidsAt} from '../src/city/blocks.js'
import {streetsAt} from '../src/city/street-plan.js'
import {Exploration} from '../src/city/exploration.js'
import {mountainRoute,routeFromPose,poseFromReplay} from '../src/mountain-contract.js'
import {cityStandaloneDescent,cityDescentBlock} from '../src/city/descent-entry.js'
import {TileWriter} from '../src/city/blocks-view.js'

test('Bassline keeps standalone layout identity with an append-only physical City and replay pose',()=>{
  const route=mountainRoute(basslineDescentIndex)
  assert.equal(route,cityStandaloneDescent(16))
  assert.equal(route.name,basslineGate.name)
  assert.deepEqual([route.shared,route.layout],[false,2])
  assert.deepEqual([route.id,route.pose,route.replay,routeFromPose(16),eventById[basslineGate.id]],['ridge16',15,18,undefined,undefined])
  assert.equal(routeFromPose(poseFromReplay(14))?.id,'ridge10')
  assert.equal(routeFromPose(poseFromReplay(18)),route)
})

test('old landmark visits do not reveal a new native road; the legacy discovery still migrates exactly once',()=>{
  const data=new Map([['highway.city.explore1','canyon'],['highway.city.orbit1','1'],['highway.city.cathedral1','1']]),storage={
    getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)
  }
  const book=new Exploration().load(storage,[]),g=new City(84,1,'sport')
  assert.equal(book.routes,17)
  assert.equal(cityDescentBlock(g,basslineGate.name),'')
  assert.equal(districtName(basslineGate.x,basslineGate.z),'Signal East')
  const before=g.warps
  assert(g.travel(basslineGate.travel,0,basslineArrival))
  const p=g.player
  assert.equal(g.warps,before+1)
  assert.deepEqual([p.x,p.z,p.azimuth,p.v,p.ridge],[basslineArrival.x,basslineArrival.z,basslineArrival.azimuth,0,0])
  assert.equal(book.visit(g),undefined)
  assert(!data.has('highway.city.bassline1'))
  let passed=false
  for(let i=0;i<1600&&!passed;i++){
    g.step(1/120,{throttle:.6,steer:0,brake:0})
    passed=passesBasslineGate(g)
    assert.equal(book.visit(g),undefined)
  }
  assert.equal(g.hits,0)
  assert.equal(g.warps,before+1)
  assert(passed)
  assert(!book.passes.has('ridge16'))
  assert(!data.has('highway.city.bassline1'))
  // The actual drive-in lens has a different physical mouth. The player
  // is never launched by passing the historical decorative equalizer.
  const gate=climbByIndex(16),x=gate.x-entryGate.side*gate.dir,z=gate.z-3*gate.dir
  assert(g.travel('glass',0,{x,z,altitude:elevation(x,z),azimuth:0}))
  for(let i=0;i<1400&&!g.portalStart;i++){g.step(1/120,{throttle:.65});book.visit(g)}
  assert(p.ridge===gate.pose&&p.climb>crest&&g.portalStart)
  assert(book.passes.has('ridge16'))
  assert.equal(data.get('highway.city.bassline1'),'1')
  data.set('highway.city.explore1','canyon|ridge5')
  assert.deepEqual([...new Exploration().load(storage,[]).passes].sort(),['canyon','eclipse-cathedral','orbital-descent','ridge16','ridge5'])
  for(const field of [{v:0},{airborne:true},{prototype:1},{ridge:1},{altitude:p.altitude+40}])
    assert.equal(passesBasslineGate({...g,player:{...p,...field}}),false)
})
test('entrance corridor has no solids/ramps and low-cost sculpture remains behind the shoulder',()=>{
  const {x,z,markerX:m}=basslineGate
  for(let dx=-9;dx<=9;dx+=3)for(let dz=-14;dz<=50;dz+=3){
    const y=elevation(x+dx,z+dz)
    assert.equal(insideSolid(x+dx,y+.7,z+dz,1.3),false)
    assert.equal(floorAt(x+dx,z+dz,y+3).ramp,null)
  }
  assert.ok(!solidsAt(m,z).some(b=>Math.abs(m-b.x)<b.w/2+6&&Math.abs(z-b.z)<b.d/2+7))
  assert.ok(!streetsAt(m,z).some(b=>Math.hypot(m-b.x,z-b.z)<7+b.radius))
  const writer=new TileWriter(),tile=chunks[chunkIndex(m,z)]
  let glows=0
  writer.glow=()=>glows++
  paintBasslineMarker(writer,tile)
  const geometry=writer.finish()
  const points=geometry.attributes.position
  for(let i=0;i<points.count;i++)assert.ok(street(points.getX(i),points.getZ(i))>=14)
  assert.equal(glows,1)
  assert.ok(geometry.index.count/3<=180)
  geometry.dispose()
})
