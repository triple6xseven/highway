import test from 'node:test'
import assert from 'node:assert/strict'
import {City,floorAt} from '../src/city/drive.js'
import {climbByIndex,entryGate,crest} from '../src/city/climbs.js'
import {cathedralArrival,cathedralGate,cathedralEntryBlock,cathedralDescentIndex,passesCathedralGate} from '../src/city/cathedral-gate.js'
import {paintCathedralMarker} from '../src/city/cathedral-marker.js'
import {elevation,eventById,districtName,street} from '../src/city/atlas.js'
import {chunkIndex,chunks,insideSolid,solidsAt} from '../src/city/blocks.js'
import {streetsAt} from '../src/city/street-plan.js'
import {Exploration} from '../src/city/exploration.js'
import {mountainRoute,routeFromPose,poseFromReplay} from '../src/mountain-contract.js'
import {cityStandaloneDescent} from '../src/city/descent-entry.js'
import {TileWriter} from '../src/city/blocks-view.js'

test('Cathedral preserves standalone identity and appends its independent native City/replay slot',()=>{
  const route=mountainRoute(cathedralDescentIndex)
  assert.equal(route,cityStandaloneDescent(15))
  assert.equal(route.name,cathedralGate.name)
  assert.deepEqual([route.id,route.pose,route.replay,routeFromPose(15)?.id,eventById[cathedralGate.id]],['ridge15',17,20,'ridge16',undefined])
  assert.equal(routeFromPose(poseFromReplay(14))?.id,'ridge10')
  assert.equal(routeFromPose(poseFromReplay(20)),route)
})

test('old landmark travel is safe; only the physical native mouth creates a new discovery',()=>{
  const data=new Map([['highway.city.explore1','canyon'],['highway.city.orbit1','1']]),storage={
    getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)
  }
  const book=new Exploration().load(storage,[]),g=new City(84,1,'sport')
  assert.equal(book.routes,17)
  assert.equal(cathedralEntryBlock(g),'')
  assert.equal(districtName(cathedralGate.x,cathedralGate.z),'Night Basilica')
  const before=g.warps
  assert(g.travel(cathedralGate.travel,0,cathedralArrival))
  const p=g.player
  assert.equal(g.warps,before+1)
  assert.deepEqual([p.x,p.z,p.azimuth,p.v,p.ridge],[cathedralArrival.x,cathedralArrival.z,cathedralArrival.azimuth,0,0])
  assert.equal(book.visit(g),undefined)
  assert(!data.has('highway.city.cathedral1'))
  let passed=false
  for(let i=0;i<1600&&!passed;i++){
    g.step(1/120,{throttle:.6,steer:0,brake:0})
    passed=passesCathedralGate(g)
    assert.equal(book.visit(g),undefined)
  }
  assert.equal(g.hits,0);assert.equal(g.warps,before+1);assert(passed)
  assert(!book.passes.has('ridge15'));assert(!data.has('highway.city.cathedral1'))
  const landmarkCar={...p}
  for(const field of [{v:0},{airborne:true},{prototype:1},{ridge:1},{altitude:p.altitude+40}])
    assert.equal(passesCathedralGate({...g,player:{...landmarkCar,...field}}),false)
  const gate=climbByIndex(15),x=gate.x-entryGate.side*gate.dir,z=gate.z-3*gate.dir
  assert(g.travel(gate.id,0,{x,z,altitude:elevation(x,z),azimuth:gate.dir>0?Math.PI:0}))
  for(let i=0;i<1400&&!g.portalStart;i++){g.step(1/120,{throttle:.65});book.visit(g)}
  assert(p.ridge===gate.pose&&p.climb>crest&&g.portalStart)
  assert(book.passes.has(gate.id));assert(!book.passes.has(cathedralGate.id))
  assert.equal(data.get('highway.city.cathedral1'),'1')
  data.set('highway.city.explore1','canyon|ridge5')
  assert.deepEqual([...new Exploration().load(storage,[]).passes].sort(),['canyon','ridge14','ridge15','ridge5'])

})
test('entrance corridor has no solids/ramps and low-cost sculpture remains behind the shoulder',()=>{
  const {x,z,markerX:m}=cathedralGate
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
  paintCathedralMarker(writer,tile)
  const geometry=writer.finish()
  const points=geometry.attributes.position
  for(let i=0;i<points.count;i++)assert.ok(street(points.getX(i),points.getZ(i))>=14)
  assert.equal(glows,1)
  assert.ok(geometry.index.count/3<=180)
  geometry.dispose()
})
