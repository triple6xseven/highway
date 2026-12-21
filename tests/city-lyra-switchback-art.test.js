import test from 'node:test'
import assert from 'node:assert/strict'
import {elevation,street} from '../src/city/atlas.js'
import {chunks,chunkIndex,obstacles} from '../src/city/blocks.js'
import {lyraLookouts,paintLyraSwitchback} from '../src/city/lyra-switchback-art.js'

test('three switchback landmarks are distinct, baked, elevated and outside road and collision boxes',()=>{
  const results=new Map()
  for(const tile of chunks){
    const vertices=[],swatches=new Set()
    let triangles=0
    const painted=paintLyraSwitchback({
      box(x,y,z,w,h,d,ink){
        vertices.push([x-w/2,y,z-d/2],[x+w/2,y+h,z+d/2])
        triangles+=12;swatches.add(ink)
      },
      quad(...args){vertices.push(...args.slice(0,4));swatches.add(args[4]);triangles+=2}
    },tile)
    if(painted)results.set(tile,{vertices,triangles,ink:[...swatches].sort().join(',')})
  }
  assert.equal(results.size,lyraLookouts.length)
  assert.equal(new Set([...results.values()].map(v=>v.ink)).size,lyraLookouts.length)
  for(const site of lyraLookouts){
    const {vertices,triangles}=results.get(chunks[chunkIndex(site.x,site.z)])
    const [x0,x1]=[Math.min(...vertices.map(v=>v[0])),Math.max(...vertices.map(v=>v[0]))]
    const [z0,z1]=[Math.min(...vertices.map(v=>v[2])),Math.max(...vertices.map(v=>v[2]))]
    assert.ok(triangles<=72)
    assert.ok(elevation(site.x,site.z)>17)
    assert.ok(vertices.every(v=>v.every(Number.isFinite)))
    for(const x of [x0,(x0+x1)/2,x1])for(const z of [z0,(z0+z1)/2,z1])
      assert.ok(street(x,z)>15,`turn art too close to road: ${x},${z}`)
    for(const b of obstacles)
      assert.ok(x1+1<b.x-b.w*.5||x0-1>b.x+b.w*.5||z1+1<b.z-b.d*.5||z0-1>b.z+b.d*.5)
  }
})
