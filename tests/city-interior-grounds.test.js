import test from 'node:test'
import assert from 'node:assert/strict'
import {block,cell,elevation,street} from '../src/city/atlas.js'
import {chunkIndex,chunks} from '../src/city/blocks.js'
import {districtArt} from '../src/city/district-art.js'
import {fieldSites} from '../src/city/offroad-discovery.js'
import {interiorGrounds,paintInteriorGrounds,paintFieldPullIn} from '../src/city/interior-grounds.js'
import {trailClear} from '../src/city/trails.js'

function capture(tile,paint=paintInteriorGrounds){
  const quads=[]
  const result=paint({quad:(...args)=>quads.push(args),box(){},glow(){},brush(){}},tile)
  return {quads,result}
}

test('six authored City interiors render once in existing tiles without new draw or light work',()=>{
  const results=chunks.map(tile=>capture(tile)).filter(item=>item.result)
  assert.equal(results.length,interiorGrounds.length)
  assert.ok(results.flatMap(item=>item.quads).length*2<=900)
  for(const {x,z} of interiorGrounds){
    const tile=chunks[chunkIndex(x,z)]
    const {quads}=capture(tile)
    assert.deepEqual(capture(tile).quads,quads)
    assert.deepEqual(capture(tile,districtArt).quads.slice(0,quads.length),quads)
    assert.ok(new Set(quads.map(q=>q[4])).size>=4)
  }
})

test('interior inlays follow the exact terrain diagonal and never cover road or crests',()=>{
  for(const {x,z} of interiorGrounds){
    const tile=chunks[chunkIndex(x,z)]
    for(const [a,b,c,d,,mode] of capture(tile).quads){
      assert.equal(mode,4)
      assert.deepEqual([a[0],a[2]],[d[0],d[2]+cell])
      assert.deepEqual([c[0],c[2]],[d[0]+cell,d[2]])
      for(const [px,py,pz] of [a,b,c,d]){
        assert.ok(px%cell===0&&pz%cell===0)
        assert.ok(Math.abs(py-elevation(px,pz)-.085)<1e-8)
        assert.ok(Math.abs(px-tile.x)<block/2&&Math.abs(pz-tile.z)<block/2)
      }
      for(let dx=0;dx<=cell;dx++)for(let dz=0;dz<=cell;dz++){
        assert.ok(street(d[0]+dx,d[2]+dz)>=13)
        assert.ok(!trailClear(d[0]+dx,d[2]+dz,1))
      }
    }
  }
})

test('the three discoverable pull-ins are physically marked on the existing ground batch',()=>{
  let sites=0
  for(const tile of chunks){
    const {quads,result}=capture(tile,paintFieldPullIn)
    if(!result)continue
    sites++
    const site=fieldSites.find(s=>chunkIndex(s.x,s.z)===chunkIndex(tile.x,tile.z))
    assert.ok(site)
    assert.equal(quads.length,8)
    const painted=capture(tile,districtArt).quads
    assert.ok(painted.some((q,i)=>JSON.stringify(painted.slice(i,i+8))===JSON.stringify(quads)))
    for(const [a,b,c,d,,mode] of quads)for(const [x,y,z] of [a,b,c,d]){
      assert.equal(mode,2)
      assert.ok(Math.hypot(x-site.x,z-site.z)<4.5)
      assert.ok(y-elevation(x,z)<.11)
      assert.ok(street(x,z)>11)
    }
  }
  assert.equal(sites,fieldSites.length)
})
