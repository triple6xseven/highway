import test from 'node:test'
import assert from 'node:assert/strict'
import {basilicaScenery,paintBasilicaPerimeter,sceneryRoadClearance} from '../src/city/basilica-perimeter.js'
import {activities,block,gates,street} from '../src/city/atlas.js'
import {chunks,chunkIndex,solidsAt} from '../src/city/blocks.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {climbs} from '../src/city/climbs.js'
import {relics} from '../src/city/relics.js'
import {streetsAt} from '../src/city/street-plan.js'

test('three formerly sparse south roads carry visual landmarks at regular intervals',()=>{
  const scenic=[...new Set(basilicaScenery.map(b=>b.cell))]
  assert.ok(scenic.length>=25)
  assert.equal(new Set(basilicaScenery.map(b=>b.form)).size,6)
  for(const road of [360,480,600]){
    const stations=basilicaScenery.filter(b=>b.vertical&&Math.abs(b.x-road)<=32&&b.z>=720)
      .map(b=>b.z).sort((a,b)=>a-b)
    assert.ok(stations.length>=5,'too few landmarks near road '+road)
    stations.unshift(720)
    stations.push(1068)
    for(let i=1;i<stations.length;i++)assert.ok(stations[i]-stations[i-1]<100,
      'empty frontage on x='+road+' between z='+stations[i-1]+' and z='+stations[i])
  }
  for(const z of [720,840,960])assert.ok(basilicaScenery
    .filter(b=>!b.vertical&&b.x<665&&Math.abs(b.z-z)<29).length>=3,'no continuity on z='+z)
})

test('infill is a bounded visual-only layer, clear of roads, route gates, props and relics',()=>{
  for(const b of basilicaScenery){
    const overlaps=(x,z,w,d)=>Math.abs(x-b.x)<b.hw+w&&Math.abs(z-b.z)<b.hd+d
    assert.equal(b.cell,chunkIndex(b.x,b.z))
    for(const i of [-1,0,1])for(const j of [-1,0,1]){
      const x=b.x+i*b.hw,z=b.z+j*b.hd
      assert.equal(chunkIndex(x,z),b.cell)
      assert.ok(street(x,z)>=sceneryRoadClearance)
    }
    assert.ok(!solidsAt(b.x,b.z).some(o=>overlaps(o.x,o.z,o.w*.5+2,o.d*.5+2)))
    assert.ok(!streetsAt(b.x,b.z).some(o=>overlaps(o.x,o.z,o.radius+1,o.radius+1)))
    assert.ok(!gates.some(o=>overlaps(o.x,o.z,o.width*.5+5,9)))
    assert.ok(!activities.some(o=>o.zone===8&&overlaps(o.x,o.z,o.id==='violet'?21:8,o.id==='violet'?19:9)))
    assert.ok(!relics.some(o=>overlaps(o.x,o.z,5.5,5.5)))
    assert.ok(!climbs.some(o=>overlaps(o.x,o.z+46*o.dir,12,56)))
  }
  const writer=new TileWriter()
  let triangles=0,bytes=0,lights=0
  writer.glow=()=>lights++
  for(const id of new Set(basilicaScenery.map(b=>b.cell))){
    const c=chunks[id]
    paintBasilicaPerimeter(writer,c)
    const geometry=writer.finish()
    geometry.computeBoundingBox()
    const {min,max}=geometry.boundingBox
    assert.ok(min.x>=c.x-block/2&&max.x<=c.x+block/2&&min.z>=c.z-block/2&&max.z<=c.z+block/2)
    assert.ok(geometry.index.count/3<=540)
    assert.ok(geometry.attributes.position.array.every(Number.isFinite))
    triangles+=geometry.index.count/3
    bytes+=geometry.attributes.position.array.byteLength+geometry.attributes.tint.array.byteLength+geometry.index.array.byteLength
    geometry.dispose()
  }
  assert.ok(triangles>=3100&&triangles<6400)
  assert.ok(bytes<143360)
  assert.ok(lights<66)
  console.log({landmarks:basilicaScenery.length,triangles,bytes,lights})
})
