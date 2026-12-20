import test from 'node:test'
import assert from 'node:assert/strict'
import {TileWriter} from '../src/city/blocks-view.js'
import {chunks,chunkIndex} from '../src/city/blocks.js'
import {districtArt} from '../src/city/district-art.js'
import {districtName,street} from '../src/city/atlas.js'
// Populates the unchanged plaza and contact layout before baking the tile.
import {streetsAt} from '../src/city/street-plan.js'

test('Opal Garden turns one existing footpath toward the harp avenue without extra geometry or collision props',()=>{
  const tile=chunks[chunkIndex(-900,-60)]
  assert.equal(districtName(tile.x,tile.z),'Opal Garden')
  assert.deepEqual(streetsAt(tile.x,tile.z)
    .filter(p=>Math.abs(p.x-tile.x)<12&&Math.abs(p.z-tile.z)<12)
    .map(p=>[p.id,p.kind]),[[9582,'table'],[9583,'bench'],[9584,'hedge'],[9585,'bench'],[9586,'hedge']])
  const mesh=new TileWriter()
  mesh.glow=()=>assert.fail('Ground inlays do not need a light point')
  mesh.brush=()=>assert.fail('Ground inlays do not need a terrain stamp')
  districtArt(mesh,tile)
  const g=mesh.finish(),{position,tint}=g.attributes
  assert.equal(g.index.count,348)
  assert.equal(position.count,228)
  assert.equal(g.index.array.byteLength+position.array.byteLength+tint.array.byteLength,4344)
  g.computeBoundingBox()
  assert.ok(Math.abs(g.boundingBox.min.x+948)<.001)
  assert.ok(Math.abs(g.boundingBox.max.x+852.1)<.001)
  assert.ok(Math.abs(g.boundingBox.min.z+72)<.001)
  assert.ok(Math.abs(g.boundingBox.max.z+48.06)<.001)
  for(let i=0;i<position.count;i++)assert.ok(street(position.getX(i),position.getZ(i))>=11.9)
})
