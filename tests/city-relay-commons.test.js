import test from 'node:test'
import assert from 'node:assert/strict'
import {angle,block,clamp,elevation,meetSpots,street} from '../src/city/atlas.js'
import {chunks,chunkIndex,insideSolid} from '../src/city/blocks.js'
import {City} from '../src/city/drive.js'
import {districtArt} from '../src/city/district-art.js'
import {parked} from '../src/city/parked.js'
import {relayCommons,paintRelayCommons} from '../src/city/relay-commons.js'
import {sites} from '../src/city/street-plan.js'

const tile=chunks[chunkIndex(relayCommons.x,relayCommons.z)]
function capture(tile,paint=paintRelayCommons){
  const faces=[]
  const rendered=paint({
    quad(...args){faces.push(args)},
    box(){},
    glow(){},
    brush(){}
  },tile)
  return {faces,rendered}
}

test('Relay Commons fits one static city batch and emits its mural only on the real tower facade',()=>{
  let cells=0
  for(const other of chunks)if(capture(other).rendered)cells++
  assert.equal(cells,1)
  const {faces}=capture(tile)
  const points=faces.flatMap(quad=>quad.slice(0,4))
  const floor=points.filter(([,y])=>y<1),facade=points.filter(([,y])=>y>=1)
  const tower=tile.solids.find(b=>b.kind==='tower'&&Math.abs(b.x-565.82)<.05)
  const wall=tower.x-tower.w*.5
  assert.ok(faces.length>=65&&faces.length<=92)
  assert.ok(faces.some(quad=>quad.at(-1)===7),'soft movement stays in the existing glass finish')
  assert.ok(points.every(p=>p.every(Number.isFinite)))
  assert.ok(points.every(([x,,z])=>Math.abs(x-tile.x)<block/2&&Math.abs(z-tile.z)<block/2))
  assert.ok(floor.every(([x,y,z])=>street(x,z)>=15&&y<=elevation(x,z)+.09))
  assert.ok(facade.length>100)
  assert.ok(facade.every(([x,y,z])=>x<wall&&x>=wall-.12&&y<tower.top&&Math.abs(z-tower.z)<tower.d*.5))
  assert.ok(capture({...tile,solids:[]}).faces.every(quad=>quad[0][1]<1),
    'a missing tower leaves no floating display')
  assert.deepEqual(capture(tile).faces,faces,'deterministic rebuild')
  const once=capture(tile,districtArt).faces
  const start=once.findIndex(face=>JSON.stringify(face)===JSON.stringify(faces[0]))
  assert.ok(start>=0)
  assert.deepEqual(once.slice(start,start+faces.length),faces,'actually painted by the runtime district builder')
})

test('cross-street approach and arrival stay clear of street objects, parked cars and slabs',()=>{
  const meet=meetSpots.find(m=>m.id==='relay-yard')
  assert.ok(Math.hypot(meet.x-relayCommons.x,meet.z-relayCommons.z)<34)
  for(const x of [546.5,548,549.5])for(let z=-634;z<=-600;z++){
    assert.ok(!insideSolid(x,elevation(x,z)+.7,z,1.25),'clear of building slabs')
    assert.ok(sites.every(o=>Math.abs(x-o.x)>o.w+1.25||Math.abs(z-o.z)>o.d+1.25),'clear of dynamic props')
    assert.ok(parked.every(o=>Math.hypot(x-o.x,z-o.z)>3.6),'clear of meeting cars')
  }
})

test('an actual City car can enter off the south cross street and stop inside the court with no hit',()=>{
  const city=new City(173,0,'sport'),p=city.player
  assert.ok(city.travel('relay-yard',0,{x:548,z:-600,azimuth:0}))
  let stopped=false
  for(let i=0;i<2200;i++){
    const inside=p.z<relayCommons.z+.9
    if(inside&&p.v<.34){stopped=true;break}
    const steer=clamp(angle(-p.azimuth)*.8+(548-p.x)*.025,-.18,.18)
    city.step(1/120,inside?{brake:1,steer}:{throttle:p.v>4.8?0:.32,steer})
  }
  assert.ok(stopped&&Math.hypot(p.x-relayCommons.x,p.z-relayCommons.z)<3)
  assert.deepEqual([city.warps,city.hits,city.streets.total,city.trafficFlow.destroyed],[1,0,0,0])
})
