import test from 'node:test'
import assert from 'node:assert/strict'
import {elevation} from '../src/city/atlas.js'
import {insideSolid} from '../src/city/blocks.js'
import {City} from '../src/city/drive.js'
import {CityMatch,snapshot} from '../src/city/session.js'
import {StreetReplay} from '../src/city/street.js'
import {tapeBeachShelters,shelterRubbleSeconds,shelterFallSeconds} from '../src/city/tape-beach-shelter-plan.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {paintTapeBeach} from '../src/city/tape-beach-art.js'
import {prepareTileWindow} from '../src/city/tile-window.js'
import {prepareShelterTile,shelterMatrices,updateShelterTile} from '../src/city/tape-beach-shelter-render.js'

const dt=1/120
const [west,east]=tapeBeachShelters

function park(g,x,z,azimuth=0){
  assert(g.travel('long',0,{x,z,azimuth,altitude:elevation(x,z)}))
}

function hit(g,shade){
  const b=shade.posts[0].foundation,speed=27
  park(g,b.x-shade.side*14,b.z+Math.sign(b.z-shade.z)*.74,shade.side*Math.PI*.5)
  const p=g.player,prior=g.hits,warps=g.warps
  Object.assign(p,{v:speed,mx:shade.side*speed,mz:0})
  Object.assign(p.dynamics,{frontWheel:speed,rearWheel:speed,longitudinal:speed})
  for(let i=0;i<600&&!g.streets.shelters[shade.id];i++)g.step(dt,{throttle:1})
  assert.equal(g.hits,prior+1)
  assert.equal(g.warps,warps)
  const event=g.streets.shelters[shade.id]
  assert(event)
  return event
}

function isStanding(g,shade){
  const other=shade.posts[1].post
  return insideSolid(other.x,other.y+.8,other.z,0,false,g.streets.shelters)
}

test('two actual support hits stay independent during City travel, remote parking, a rebuild and backwards replay',()=>{
  const g=new City(1,0,'sport'),replay=new StreetReplay()
  const a=hit(g,west)
  replay.record(g.streets,g.time)
  const b=hit(g,east)
  replay.record(g.streets,g.time)
  assert(b.at>a.at)
  assert(!isStanding(g,west)&&!isStanding(g,east))
  const fresh=new City(1,0,'sport')
  assert(isStanding(fresh,west)&&isStanding(fresh,east),'a new City owns its own furniture')

  // Use CityMatch's rolling peer pose rather than inventing a second local
  // seat. This checks the local driver's rebuild guard, not wire replication.
  const gate=g.match=new CityMatch(7,{},true,{nick:'Passenger'},0,{send:()=>true},new Map(),true)
  park(g,0,180)
  park(fresh,west.x,west.z)
  gate.attachRolling(g,{car:snapshot(fresh.player),time:g.time})
  const after=b.at+shelterRubbleSeconds+1
  g.time=after
  g.streets.tick(g,dt)
  replay.record(g.streets,g.time)
  assert.strictEqual(g.streets.shelters[west.id],a,'do not rebuild around the remote car')
  assert(!isStanding(g,west)&&isStanding(g,east),'unoccupied stop should independently rebuild')

  park(fresh,0,360)
  gate.attachRolling(g,{car:snapshot(fresh.player),time:g.time})
  g.time+=1
  g.streets.tick(g,dt)
  replay.record(g.streets,g.time)
  assert(isStanding(g,west)&&isStanding(g,east))
  for(const [time,x,z] of [[g.time,null,null],[after,a,null],[b.at,a,b],[a.at,a,null],[a.at-.01,null,null],[after,a,null]]){
    replay.seek(time)
    assert.strictEqual(replay.shelters[west.id],x)
    assert.strictEqual(replay.shelters[east.id],z)
  }
})

test('one visible stop can move and reset while a settled neighbour does no per-piece work',()=>{
  const matrices=shelterMatrices()
  function bake(shade){
    const writer=new TileWriter()
    assert(paintTapeBeach(writer,{x:shade.tileX,z:shade.tileZ}))
    const geom=writer.finish()
    try{return prepareShelterTile(shade,geom,prepareTileWindow(geom))}
    finally{geom.dispose()}
  }
  const a=bake(west),b=bake(east)
  const event=(s,at)=>({id:s.id,at,z:s.posts[0].post.z,vx:s.side*27,vz:0})
  const old=event(west,0),recent=event(east,9)
  const parts=s=>matrices.slice(s.id*4,s.id*4+4).map(m=>m.toArray())
  const intact=parts(east)
  updateShelterTile(a,old,shelterFallSeconds,false,matrices)
  const settled=parts(west)
  assert.notDeepEqual(settled,intact)
  const points=a.pieces
  // Throw if resting meshes are sampled again, even if a future regression
  // rewrites the very same matrices (a visual equality test alone misses it).
  Object.defineProperty(a,'pieces',{configurable:true,get(){throw Error('Settled pieces traversed again')}})
  for(let i=1;i<=180;i++){
    const t=recent.at+i*dt
    updateShelterTile(a,old,t,false,matrices)
    updateShelterTile(b,recent,t,false,matrices)
  }
  assert.notDeepEqual(parts(east),intact)
  updateShelterTile(b,null,20,false,matrices)
  assert.deepEqual(parts(east),intact)
  assert.deepEqual(parts(west),settled)
  Object.defineProperty(a,'pieces',{value:points})
  updateShelterTile(a,null,20,false,matrices)
  assert.deepEqual(parts(west),intact)
})

test('a parked driver can keep one stop broken longer than the bounded replay history at other stops',()=>{
  const g=new City(1,0,'sport'),replay=new StreetReplay(),lingering=hit(g,west)
  const gate=g.match=new CityMatch(7,{},true,{nick:'Passenger'},0,{send:()=>true},new Map(),true)
  park(g,west.x,west.z)
  gate.attachRolling(g,{car:snapshot(g.player),time:g.time})
  park(g,0,180)
  replay.record(g.streets,g.time)
  for(let i=0;i<64;i++){
    // Deliver legal high-speed hits directly at the second stop; retain
    // normal clearance and cooldown checks without simulating an hour's drive.
    g.time+=1
    assert(g.streets.fractureShelter({...east.posts[0].foundation,shelterId:east.id},g.time,25,25,0))
    replay.record(g.streets,g.time)
    g.time+=shelterRubbleSeconds+1
    g.streets.tick(g,dt)
    assert.equal(g.streets.shelters[east.id],null)
    replay.record(g.streets,g.time)
  }
  assert.strictEqual(g.streets.shelters[west.id],lingering)
  replay.seek(g.time)
  assert.strictEqual(replay.shelters[west.id],lingering,'playing the latest frame may not restore a stop that still lies on the ground')
  replay.seek(g.time-3)
  assert.strictEqual(replay.shelters[west.id],lingering)
  assert.equal(replay.shelters[east.id]?.id,east.id,'recent activity at another stop still scrubs normally')
  const lastParked=g.time
  gate.attachRolling(g,{car:snapshot(g.player),time:g.time})
  g.time+=1
  g.streets.tick(g,dt)
  replay.record(g.streets,g.time)
  replay.seek(g.time)
  assert.equal(replay.shelters[west.id],null,'the long-held stop did rebuild when its bay cleared')
  replay.seek(lastParked)
  assert.strictEqual(replay.shelters[west.id],lingering,'scrubbing over that rebuild still knows the old pose')
})
