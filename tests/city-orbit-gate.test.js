import test from 'node:test'
import assert from 'node:assert/strict'
import {City,floorAt} from '../src/city/drive.js'
import {orbitArrival,orbitGate,orbitalDescentIndex,orbitEntryBlock,passesOrbitGate} from '../src/city/orbit-gate.js'
import {paintOrbitalMarker} from '../src/city/orbit-marker.js'
import {elevation,eventById,districtName,street} from '../src/city/atlas.js'
import {chunkIndex,chunks,insideSolid,solidsAt} from '../src/city/blocks.js'
import {streetsAt} from '../src/city/street-plan.js'
import {Exploration} from '../src/city/exploration.js'
import {climbs,climbByIndex,entryGate,crest} from '../src/city/climbs.js'
import {passes} from '../src/touge-track.js'
import {isLocalPass,mountainRoute,routeFromPose,poseFromReplay} from '../src/mountain-contract.js'
import {TileWriter} from '../src/city/blocks-view.js'

const dt=1/120
function store(entries=[]){
  const values=new Map(entries)
  return {values,getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)}
}
test('old Orbital receipts migrate, while actual native driving alone unlocks the pass',()=>{
  const progress=store([['highway.city.explore1','Helios Plaza|canyon|ridge5'],['highway.city.orbitClear1','1']])
  const book=new Exploration().load(progress,[]),route=mountainRoute(orbitalDescentIndex),gate=climbByIndex(route.index)
  assert.equal(book.routes,17)
  assert.equal(climbs.length,17)
  assert.equal(passes[route.index]?.[0],orbitGate.name)
  assert.ok(isLocalPass(route.index))
  assert.deepEqual([route.id,route.pose,route.replay],['ridge14',16,19])
  assert.equal(routeFromPose(poseFromReplay(19)),route)
  assert.equal(routeFromPose(poseFromReplay(14))?.id,'ridge10')
  assert.equal(eventById[orbitGate.id],undefined)
  assert.deepEqual([...book.passes],['canyon','ridge5'])
  const game=new City(84,1,'sport'),{x,z}=orbitArrival
  assert.ok(game.travel('orbital',0,orbitArrival))
  const before=game.warps
  let passed=false
  for(let i=0;i<1600&&!passed;i++){
    game.step(dt,{throttle:.6})
    passed=passesOrbitGate(game)
    assert.equal(book.visit(game),undefined)
  }
  assert(passed&&game.hits===0&&game.warps===before)
  assert(!book.passes.has(gate.id))
  assert(!progress.getItem('highway.city.orbit1'))
  const gx=gate.x-entryGate.side*gate.dir,gz=gate.z-3*gate.dir
  assert(game.travel('glass',0,{x:gx,z:gz,altitude:elevation(gx,gz),azimuth:gate.dir>0?Math.PI:0}))
  for(let i=0;i<1400&&!game.portalStart;i++){game.step(dt,{throttle:.65});book.visit(game)}
  assert(game.player.ridge===gate.pose&&game.player.climb>crest&&game.portalStart)
  assert(book.passes.has(gate.id))
  assert(!book.passes.has(orbitGate.id))
  assert.equal(progress.getItem('highway.city.orbitClear1'),'1')
  assert.equal(progress.getItem('highway.city.orbit1'),'1')
  progress.setItem('highway.city.explore1','Helios Plaza|canyon|ridge5|ridge1')
  const reopened=new Exploration().load(progress,[])
  assert(reopened.passes.has(gate.id)&&reopened.passes.has('ridge1'))
  assert.equal(progress.getItem('highway.city.explore1'),'Helios Plaza|canyon|ridge5|ridge1')
})

test('native map arrival parks on the approach and leaves discovery to physical driving',()=>{
  const progress=store([['highway.city.explore1','canyon']]),book=new Exploration().load(progress,[])
  const game=new City(84,1,'sport'),before=game.warps,gate=climbByIndex(orbitalDescentIndex)
  assert(game.travel(gate.id))
  assert.equal(game.warps,before+1)
  assert.equal(game.player.ridge,0)
  assert.equal(book.visit(game),undefined)
  assert(!book.passes.has(gate.id))
  assert.equal(progress.getItem('highway.city.orbit1'),undefined)
  let found
  for(let i=0;i<1600&&!found;i++){game.step(dt,{throttle:.68});found=book.visit(game)}
  assert.equal(found,gate)
  assert(book.passes.has(gate.id))
  assert.equal(progress.getItem('highway.city.orbitClear1'),undefined)
})

test('an aircraft, parked car or different elevation does not discover the gate; shared entry is blocked',()=>{
  const {x,z}=orbitGate
  const car={x,z,v:9,altitude:elevation(x,z),ridge:0}
  const game={city:true,player:car}
  assert.equal(passesOrbitGate(game),true)
  for(const field of [{v:0},{airborne:true},{prototype:2},{ridge:1},{altitude:43},{z:z+50}]){
    assert.equal(passesOrbitGate({...game,player:{...car,...field}}),false)
  }
  assert.equal(orbitEntryBlock(game),'')
  for(const status of ['ready','failed','done'])
    assert.equal(orbitEntryBlock({...game,daily:{status}}),'','An inactive daily must not leave the map action disabled')
  for(const xSign of [-1,1])for(const zSign of [-1,1]){
    const a=x+xSign*12,b=z+zSign*12
    assert.ok(passesOrbitGate({...game,player:{...car,x:a,z:b,altitude:elevation(a,b)}}),'Either edge of the road detects the entrance')
    assert.equal(passesOrbitGate({...game,player:{...car,x:a+xSign*3,z:b,altitude:elevation(a,b)}}),false,'Driving off the marked street does not discover it')
  }
  for(const shared of [{openLAN:{}},{match:{}},{localRiders:[{}]},{splitTags:[]}]){
    assert.match(orbitEntryBlock({...game,...shared}),/Solo/)
  }
  for(const occupied of [{arena:{active:true}},{daily:{status:'running'}},{events:{slalom:2}},{events:{pulse:1}},
    {player:{...car,prototype:1}},{player:{...car,ridge:1}},{player:{...car,airborne:true}},{cinematic:true}])
    assert.match(orbitEntryBlock({...game,...occupied}),/current activity/)
})

test('the original lanes and landmarks are clear; gate sculpture belongs to one existing compact tile',()=>{
  const {x,z,markerX:m}=orbitGate
  assert.equal(districtName(x,z),'Helios Plaza')
  for(let dz=-19;dz<=19;dz++)for(let dx=-7;dx<=7;dx++){
    const ground=elevation(x+dx,z+dz)
    assert.equal(insideSolid(x+dx,ground+.7,z+dz,1.3),false)
    assert.equal(floorAt(x+dx,z+dz,30).ramp,null)
  }
  assert.ok(!solidsAt(m,z).some(b=>Math.abs(m-b.x)<b.w/2+6&&Math.abs(z-b.z)<b.d/2+7))
  assert.ok(!streetsAt(m,z).some(b=>Math.hypot(m-b.x,z-b.z)<7+b.radius))
  const writer=new TileWriter(),tile=chunks[chunkIndex(m,z)]
  let glows=0
  writer.glow=()=>glows++
  paintOrbitalMarker(writer,tile)
  const geometry=writer.finish()
  const points=geometry.attributes.position
  for(let i=0;i<points.count;i++)
    assert.ok(street(points.getX(i),points.getZ(i))>=14)
  assert.equal(glows,1)
  assert.ok(geometry.index.count/3<=154)
  geometry.dispose()
})
