import assert from 'node:assert/strict'
import test from 'node:test'
import {elevation,meetSpots,street} from '../src/city/atlas.js'
import {chunkIndex,chunks,insideSolid} from '../src/city/blocks.js'
import {slots} from '../src/city/parked.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {paintSunsetGate} from '../src/city/sunset-gate.js'

test('The Sunset Club marquee fits the prior apron and upright footprint',()=>{
  const spot=meetSpots.find(m=>m.id==='promenade'),z=spot.z-16.5,y=elevation(spot.x,z),m=new TileWriter()
  assert(paintSunsetGate(m,spot,z,y))
  const geo=m.finish(),p=geo.attributes.position.array,c=geo.attributes.tint.array
  const tile=chunks[chunkIndex(spot.x,spot.z)]
  assert(geo.index.count>450&&geo.index.count<=720,'One existing opaque tile, at most 240 triangles')
  for(let i=0;i<p.length;i+=3){
    const x=p[i],h=p[i+1]-y,d=p[i+2],side=Math.abs(x-spot.x)
    assert(street(x,d)>26,'The adjacent runway and road stay open')
    assert(Math.abs(x-tile.x)<60&&Math.abs(d-tile.z)<60,'No change outside the meet tile')
    if(side<5.13)assert(h>=4.35,'Little cars and the chase view have the full existing entrance opening')
    if(h<3.68){
      assert(Math.abs(side-5.9)<.40&&Math.abs(d-z)<.43,'Low supports retain the old footprint')
      assert(slots.find(g=>g.m===spot).cars.every(car=>Math.abs(d-car.z)>2.16||Math.abs(x-car.x)>1.02))
    }
    assert([0,2,4].includes(c[i/3*4+3]),'Only existing tile surfaces')
  }
  for(let dz=spot.z-26;dz<=spot.z+18;dz++)assert(!insideSolid(spot.x,elevation(spot.x,dz)+1,dz,1.3),'Meet approach remains passable')
  for(const other of meetSpots)if(other!==spot)assert.equal(paintSunsetGate(m,other,z,y),false)
  assert.equal(m.elements,0,'Other meet gateways remain original')
})
