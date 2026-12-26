import test from 'node:test'
import assert from 'node:assert/strict'
import {City,floorAt} from '../src/city/drive.js'
import {orbitArrival,orbitGate,orbitalDescentIndex,orbitEntryBlock,passesOrbitGate} from '../src/city/orbit-gate.js'
import {paintOrbitalMarker} from '../src/city/orbit-marker.js'
import {elevation,eventById,districtName,street} from '../src/city/atlas.js'
import {chunkIndex,chunks,insideSolid,solidsAt} from '../src/city/blocks.js'
import {streetsAt} from '../src/city/street-plan.js'
import {Exploration} from '../src/city/exploration.js'
import {climbs} from '../src/city/climbs.js'
import {passes} from '../src/touge-track.js'
import {isLocalPass,mountainRoute,routeFromPose,poseFromReplay} from '../src/mountain-contract.js'
import {TileWriter} from '../src/city/blocks-view.js'

const dt=1/120
function store(entries=[]){
  const values=new Map(entries)
  return {values,getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)}
}
test('the Orbital landmark is discovered by a real unranked City drive and keeps legacy saved IDs',()=>{
  const progress=store([['highway.city.explore1','Helios Plaza|canyon|ridge5'],['highway.city.orbitClear1','1']])
  const book=new Exploration().load(progress,[])
  assert.equal(book.routes,17)
  assert.equal(climbs.length,15)
  assert.equal(passes[orbitalDescentIndex]?.[0],orbitGate.name)
  const route=mountainRoute(orbitalDescentIndex)
  assert.equal(route.id,'ridge14')
  assert.ok(isLocalPass(route.index))
  assert.deepEqual([route.pose,route.replay,routeFromPose(route.index)?.id],[null,null,'ridge13'])
  assert.equal(routeFromPose(poseFromReplay(14))?.id,'ridge10','The old replay slot still belongs to Vesper')
  assert.equal(eventById[orbitGate.id],undefined,'Not a rank/warp activity')
  assert.deepEqual([...book.passes],['canyon','ridge5'])
  const game=new City(84,1,'sport')
  const {x,z}=orbitGate,launch=z+48
  assert.ok(game.travel('orbital',0,{x,z:launch,azimuth:0,altitude:elevation(x,launch)}))
  assert.equal(book.visit(game),undefined)
  const before=game.warps
  let unlocked
  for(let i=0;i<1600&&!unlocked;i++){
    game.step(dt,{throttle:.6,steer:0,brake:0})
    unlocked=book.visit(game)
  }
  assert.equal(game.hits,0)
  assert.equal(game.warps,before)
  assert.equal(unlocked,orbitGate)
  assert.deepEqual([...book.passes],['canyon','ridge5',orbitGate.id])
  assert.equal(book.visit(game),undefined,'No repeat unlock in the same visit')
  assert.equal(progress.getItem('highway.city.orbitClear1'),'1','Old platform-mode clear stays untouched')
  assert.equal(progress.getItem('highway.city.orbit1'),'1')
  // An old build doesn't know Orbital. Its ordinary write cannot erase it.
  progress.setItem('highway.city.explore1','Helios Plaza|canyon|ridge5|ridge1')
  const reopened=new Exploration().load(progress,[])
  assert.ok(reopened.passes.has(orbitGate.id))
  assert.ok(reopened.passes.has('ridge1'))
  assert.equal(progress.getItem('highway.city.explore1'),'Helios Plaza|canyon|ridge5|ridge1')
})

test('a map teleport parks on the approach and leaves discovery to physical driving',()=>{
  const progress=store([['highway.city.explore1','canyon']]),book=new Exploration().load(progress,[])
  const game=new City(84,1,'sport'),before=game.warps
  const {x,z,azimuth,altitude}=orbitArrival
  assert.ok(Math.abs(z-orbitGate.z)>orbitGate.radius)
  assert.equal(z,orbitGate.z+48)
  assert.equal(azimuth,0)
  assert.equal(altitude,elevation(x,z))
  assert.ok(street(x,z)<8)
  assert.equal(floorAt(x,z,altitude).ramp,null)
  assert.equal(insideSolid(x,altitude+.7,z,2.5),false)
  assert.ok(game.travel('orbital',0,orbitArrival))
  assert.equal(game.warps,before+1)
  assert.deepEqual([game.player.x,game.player.z,game.player.azimuth,game.player.v],[x,z,azimuth,0])
  assert.equal(book.visit(game),undefined)
  assert.equal(book.passes.has(orbitGate.id),false)
  assert.equal(progress.getItem('highway.city.orbit1'),undefined)
  assert.equal(progress.getItem('highway.city.orbitClear1'),undefined)
  const loaded=new Exploration().load(progress,[])
  assert.deepEqual([...loaded.passes],['canyon'])
  // Subsequent real exploration still owns the discovery receipt.
  let found
  for(let i=0;i<1600&&!found;i++){
    game.step(dt,{throttle:.6,steer:0,brake:0})
    found=loaded.visit(game)
  }
  assert.equal(found,orbitGate)
  assert.deepEqual([...loaded.passes],['canyon',orbitGate.id])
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
