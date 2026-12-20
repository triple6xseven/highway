import test from 'node:test'
import assert from 'node:assert/strict'
import {MeshBasicMaterial,Scene} from 'three'
import {City} from '../src/city/drive.js'
import {CityChallenges} from '../src/city/challenges.js'
import {activities,eventById,districtName,elevation,mapDistrict,meetSpots,street} from '../src/city/atlas.js'
import {chunkIndex,chunks,insideSolid} from '../src/city/blocks.js'
import {Geometry} from '../src/city/blocks-view.js'
import {buildMeets,paintMeet} from '../src/city/meet-view.js'
import {slots} from '../src/city/parked.js'
import {localBook} from '../src/city/records.js'
import {sites} from '../src/city/street-plan.js'

const arrivals=[
  {id:'solar-court',zone:4,name:'Helios Plaza',from:0,direction:1},
  {id:'relay-yard',zone:2,name:'Signal East',from:-600,direction:-1}
]
const dt=1/120

test('new night meets can be reached from city streets and checked in at rest',()=>{
  assert.equal(new Set(activities.map(a=>a.id)).size,activities.length)
  for(const {id,zone,name,from,direction} of arrivals){
    const m=meetSpots.find(m=>m.id===id)
    assert.equal(mapDistrict(m.x,m.z),zone)
    assert.equal(districtName(m.x,m.z),name)
    assert.equal(eventById[id].targetX,m.x)
    assert.equal(eventById[id].targetZ,m.z)
    assert.equal(street(m.x,from),0)
    const saved=new Map(),storage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)}
    const race=new City(1)
    race.events=new CityChallenges(localBook(storage),'Driver',true,()=>{})
    race.travel(id,0,{x:m.x,z:from,azimuth:direction>0?Math.PI:0})
    for(let i=0,braking=false;i<1900&&!race.events.book.found.has(id);i++){
      const p=race.player,d=(m.z-p.z)*direction-4
      if(d<1.6)braking=true
      race.step(dt,braking?(p.v>.35&&!p.reverse?{brake:1}:{}):{throttle:p.v>5?0:.24})
    }
    assert.ok(localBook(storage).found.has(id),'the check-in persisted')
    assert.equal(race.warps,1,'no teleport after starting on the street')
    assert.deepEqual([race.hits,race.streets.total,race.trafficFlow.destroyed],[0,0,0])
    assert.ok(Math.hypot(race.player.x-m.x,race.player.z-m.z)<12)
  }
})

test('new meet art uses one existing tile and the existing display-car batches',()=>{
  // The last pre-expansion street ID must still refer to the same signal.
  const lastLegacy=sites[11291]
  assert.deepEqual([lastLegacy.kind,lastLegacy.x,lastLegacy.z],['signal',972.32,252.26])
  const scene=new Scene()
  const update=buildMeets(scene,new MeshBasicMaterial())
  assert.equal(scene.children.length,4)
  for(const {id} of arrivals){
    const m=meetSpots.find(s=>s.id===id),cars=slots.find(group=>group.m===m).cars
    const lanterns=sites.filter(o=>o.kind==='bollard'&&Math.abs(o.x-m.x)===7.5&&Math.abs(o.z-m.z)<=14)
    assert.equal(lanterns.length,8)
    assert.ok(lanterns.every(o=>o.id>lastLegacy.id))
    assert.equal(cars.length,6)
    assert.ok(cars.every(c=>!insideSolid(c.x,c.y+.9,c.z,2.9)))
    const writer=new Geometry()
    writer.brush=()=>{}
    paintMeet(writer,chunks[chunkIndex(m.x,m.z)])
    const geometry=writer.finish()
    assert.equal(geometry.index.count/3,404)
    update({player:{x:m.x,z:m.z}}, {intersectsSphere:()=>true},true)
    assert.equal(scene.children.reduce((sum,mesh)=>sum+(mesh.visible?mesh.count:0),0),6)
    const race=new City(1)
    for(let seat=0;seat<4;seat++){
      assert.ok(race.travel(m.id,seat))
      const {x,z,altitude:y}=race.player
      assert.equal(y,elevation(x,z))
      assert.ok(!insideSolid(x,y+.9,z,2.3))
      for(const o of [...lanterns,...cars])assert.ok(Math.hypot(o.x-x,o.z-z)>2.8)
    }
  }
})
