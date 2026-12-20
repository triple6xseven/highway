import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {angle,clamp,elevation,meetSpots,street} from '../src/city/atlas.js'
import {City} from '../src/city/drive.js'
import {CityChallenges} from '../src/city/challenges.js'
import {chunkIndex,chunks,insideSolid} from '../src/city/blocks.js'
import {Geometry} from '../src/city/blocks-view.js'
import {paintMeet} from '../src/city/meet-view.js'
import {localBook} from '../src/city/records.js'
import {sites} from '../src/city/street-plan.js'
import {slots} from '../src/city/parked.js'

const approaches=[
  {id:'orchids',road:-360,mid:-440,lantern:6516,car:12},
  {id:'lanterns',road:600,mid:-445,lantern:6524,car:18}
]

test('the Orchid and Lantern cross streets carry five lane offsets both ways without striking a show car or a lamp',()=>{
  for(const {id,road,mid} of approaches)for(const dir of [-1,1])for(const offset of [-6.6,-3.3,0,3.3,6.6]){
    const x=mid-dir*55,z=road+offset,heading=dir*Math.PI/2
    const game=new City(173,0,'sport'),p=game.player
    assert(game.travel(id,0,{x,z,azimuth:heading,altitude:elevation(x,z)}))
    let error=0,peak=0
    for(let i=0;i<2000&&(p.x-x)*dir<110;i++){
      const steer=clamp(angle(heading-p.azimuth)*.9+(z-p.z)*dir*.05,-.3,.3)
      game.step(1/120,{throttle:1,steer})
      error=Math.max(error,Math.abs(z-p.z))
      peak=Math.max(peak,p.v)
    }
    assert((p.x-x)*dir>=110&&peak>19&&error<3.4,'normal gas must cross at speed, without leaving the lane')
    assert.deepEqual([game.hits,game.streets.total,game.trafficFlow.destroyed],[0,0,0],id+' lane '+offset+' heading '+dir)
  }
})

test('the two meetings can be checked in at rest from the public street using the existing discovery keys',()=>{
  for(const {id,road} of approaches){
    const m=meetSpots.find(s=>s.id===id),x=m.x
    const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
    const game=new City(173,0,'sport'),p=game.player
    game.events=new CityChallenges(localBook(storage),'Driver',true,()=>{})
    assert(game.travel(id,0,{x,z:road,altitude:elevation(x,road),azimuth:0}))
    let braking=false
    for(let i=0;i<2800&&!game.events.book.found.has(id);i++){
      if(p.z-m.z<5.5)braking=true
      game.step(1/120,braking?(p.v>.35&&!p.reverse?{brake:1}:{}):{throttle:p.v>4.5?0:.26})
    }
    assert(localBook(storage).found.has(id),id+' check-in must persist')
    assert.deepEqual([game.warps,game.hits,game.streets.total,game.trafficFlow.destroyed],[1,0,0,0])
    assert(Math.hypot(p.x-m.x,p.z-m.z)<12)
  }
})

test('both forecourts clear the carriageway, and only the two collections of eight original lamp IDs move',()=>{
  const moving=new Set()
  for(const {id,lantern,car} of approaches){
    const m=meetSpots.find(s=>s.id===id),cars=slots.find(group=>group.m===m).cars
    assert.deepEqual(cars.map(c=>c.id),Array.from({length:6},(_,i)=>car+i))
    for(const c of cars){
      assert(!insideSolid(c.x,c.y+.9,c.z,2.9))
      assert(street(c.x,c.z)>13.5,'an entire display car must be outside the traffic lane')
    }
    for(let i=0;i<8;i++){
      const o=sites[lantern+i]
      moving.add(o.id)
      assert.equal(o.kind,'bollard')
      assert.equal(Math.abs(m.x-o.x),7.5)
      assert([6,14].includes(Math.abs(m.z-o.z)))
      assert(street(o.x,o.z)>11.5)
    }
    for(const o of sites){
      if(o.id>=lantern&&o.id<lantern+8)continue
      const r=o.radius??o.w
      assert(!(Math.abs(o.x-m.x)<9+r&&Math.abs(o.z-m.z)<18+r),
        'keep the whole forecourt free of existing trees and street furniture')
    }
    const writer=new Geometry()
    writer.brush=()=>{}
    paintMeet(writer,chunks[chunkIndex(m.x,m.z)])
    const geometry=writer.finish()
    try{assert.equal(geometry.index.count/3,404,'same static paving, lamps and gate budget')}
    finally{geometry.dispose()}
    const game=new City(173,0,'sport')
    for(let seat=0;seat<4;seat++){
      assert(game.travel(id,seat))
      const {x,z,altitude:y}=game.player
      assert(!insideSolid(x,y+.9,z,2.3))
      for(const o of [...cars,...sites.slice(lantern,lantern+8)])
        assert(Math.hypot(o.x-x,o.z-z)>2.8,'LAN entry must be clear')
    }
  }
  // Existing street-hit recordings address props by this sequential index.
  // Ignore appended additions so future sites do not invalidate this guard.
  const legacy=sites.slice(0,11308).filter(o=>!moving.has(o.id))
  assert.equal(createHash('sha256').update(JSON.stringify(legacy)).digest('hex'),
    '914c48ac3c0c6dbc77efc01a6a9641ecc9c59b2c3aa5828bb17617cfd78a104e')
})
