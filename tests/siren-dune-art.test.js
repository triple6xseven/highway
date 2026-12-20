import test from 'node:test'
import assert from 'node:assert/strict'
import {TileWriter} from '../src/city/blocks-view.js'
import {chunks,chunkIndex} from '../src/city/blocks.js'
import {streetscape} from '../src/city/monuments.js'
import {paintSirenDunes} from '../src/city/siren-dune-art.js'
import {trails} from '../src/city/trails.js'
import {elevation,street} from '../src/city/atlas.js'

test('Siren Dunes reuses both existing tile draws without entering the dirt route or exceeding the old skyline budget',()=>{
  const trail=trails.find(t=>t.id==='siren'),left=trail.x-Math.abs(trail.swing)-12,right=trail.x+Math.abs(trail.swing)+12
  for(const z of [420,540]){
    const tile=chunks[chunkIndex(trail.x,z)],mesh=new TileWriter()
    mesh.glow=()=>assert.fail('The replacement adds no glow sprites')
    mesh.brush=()=>assert.fail('The replacement adds no terrain stamps')
    streetscape(mesh,tile)
    const g=mesh.finish(),{position,tint}=g.attributes,{index}=g
    // Each previous tile skyline used 150 faces and 3,396 B of packed geometry.
    assert.ok(index.count/3<=150)
    assert.ok(index.array.byteLength+position.array.byteLength+tint.array.byteLength<=3396)
    assert.ok(index.count>0)
    for(let i=0;i<index.count;i+=3){
      const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)]
      const xs=ids.map(at=>position.getX(at))
      assert.ok(Math.max(...xs)<=left||Math.min(...xs)>=right,'Triangle intrudes into the protected 24 m trail corridor')
      for(const at of ids){
        const x=position.getX(at),z=position.getZ(at)
        assert.ok(street(x,z)>11)
        if(i<216)assert.ok(Math.abs(position.getY(at)-elevation(x,z)-.027)<.0001,'Dune color must hug the exact terrain')
      }
    }
  }
  assert.equal(paintSirenDunes({},chunks[chunkIndex(trail.x,660)]),false)
})
