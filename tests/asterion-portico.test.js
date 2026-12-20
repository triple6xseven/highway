import assert from 'node:assert/strict'
import test from 'node:test'
import {chunkIndex,chunks,insideSolid,obstacles} from '../src/city/blocks.js'
import {eventById,street} from '../src/city/atlas.js'
import {asterionPortico} from '../src/city/asterion-portico.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {carved} from '../src/city/monuments.js'

const entrance=obstacles.filter(b=>b.kind==='column'&&b.area===3&&b.z===161&&Math.abs(b.x+480)===22)

test('Temple Drift porticoes replace exactly two existing tile ornaments without adding work',()=>{
  assert.equal(entrance.length,2)
  const legacy=obstacles.find(b=>b.kind==='column'&&b.area===3&&b.z===195)
  const mesh=new TileWriter(),glows=[]
  mesh.glow=(...args)=>glows.push(args)
  assert(carved(mesh,legacy))
  const previous=mesh.finish()
  assert.equal(glows.length,1)
  for(const column of entrance){
    const tile=chunks[chunkIndex(column.x,column.z)]
    assert(tile.solids.includes(column),'Original collision solid stays with its tile')
    assert(carved(mesh,column))
    const current=mesh.finish()
    assert.equal(glows.length,1,'No additional light point or shader material')
    assert(current.index.count<=previous.index.count,'Do not add triangles relative to each repeated column')
    const bytes=g=>g.index.array.byteLength+g.attributes.position.array.byteLength+g.attributes.tint.array.byteLength
    assert(bytes(current)<=bytes(previous),'Do not grow the two tile geometry batches')
    const p=current.attributes.position.array
    let furthest=0,highest=-Infinity
    for(let i=0;i<p.length;i+=3){
      const x=p[i],y=p[i+1],z=p[i+2]
      assert(street(x,z)>20,'Art never enters the drift lane')
      assert(Math.abs(x-tile.x)<60&&Math.abs(z-tile.z)<60,'Avoid inflating a tile draw/culling window across a seam')
      if(y<8)assert(Math.abs(x-column.x)<=column.w*.5+.0001&&Math.abs(z-column.z)<=column.d*.5+.0001,
        'Street-level silhouette stays in the unchanged collider footprint')
      else if(Math.abs(x-column.x)>column.w*.5+.0001)assert(y>=10.2||Math.sign(x-column.x)===Math.sign(column.x+480))
      furthest=Math.max(furthest,Math.abs(x-column.x))
      highest=Math.max(highest,y)
    }
    assert(furthest>10&&highest<=column.top,'Keep a broad silhouette below the old column bounds')
  }
  assert.equal(asterionPortico(mesh,legacy),false,'Other Asterion columns are unchanged')
  const drift=eventById.drift
  assert.equal(drift.z,220)
  assert.equal(drift.gates[0].z,148)
  for(let z=148;z<=220;z++)for(const x of [-490,-480,-470])assert(!insideSolid(x,1,z),'Drift approach still clear')
})
