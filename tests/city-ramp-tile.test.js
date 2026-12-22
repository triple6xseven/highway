import test from 'node:test'
import assert from 'node:assert/strict'
import {half,ramps,wrap} from '../src/city/atlas.js'
import {chunks,chunkIndex} from '../src/city/blocks.js'
import {floorAt} from '../src/city/drive.js'

function touches(r,x,z){
  const along=(r.dir??1)*wrap(z-r.z)
  return along>=0&&along<=r.d&&Math.abs(wrap(x-r.x))<=r.w*.5
}

test('tile ramp candidates preserve the atlas order and every periodic footprint',()=>{
  let populated=0
  for(const tile of chunks){
    const local=tile.floorRamps??[]
    assert.deepEqual(local,ramps.filter(r=>local.includes(r)))
    if(local.length)populated++
    for(const dx of [-60,-54,-24,0,24,54,59.999])
      for(const dz of [-60,-54,-24,0,24,54,59.999]){
        const x=tile.x+dx,z=tile.z+dz
        const indexed=chunks[chunkIndex(x,z)].floorRamps??[]
        assert.deepEqual(indexed.filter(r=>touches(r,x,z)),ramps.filter(r=>touches(r,x,z)))
      }
  }
  assert(populated>0&&populated<chunks.length/8,'ordinary road samples should not scan launch ramps')
  for(const r of ramps){
    for(const j of [0,.001,.12,.58,.999,1])for(const i of [-.5,-.499,0,.499,.5]){
      for(const dx of [-2*half,0,2*half])for(const dz of [-2*half,0,2*half]){
        const x=r.x+r.w*i+dx,z=r.z+(r.dir??1)*r.d*j+dz
        const local=chunks[chunkIndex(x,z)].floorRamps??[]
        assert.deepEqual(local.filter(q=>touches(q,x,z)),ramps.filter(q=>touches(q,x,z)))
      }
    }
  }
})

test('height-gated ramp landings and parallel road checks retain exact contact data',()=>{
  for(const r of ramps){
    const x=r.x,z=r.z+(r.dir??1)*r.d*.5
    const contact=floorAt(x,z,500)
    assert.equal(contact.ramp,r)
    assert(!floorAt(x,z,-500).ramp)
    assert(!floorAt(x+r.w*.5+.02,z,500).ramp)
    const shifted=floorAt(x+2*half,z-2*half,500)
    assert.equal(shifted.ramp,r)
    assert.deepEqual([shifted.y,shifted.gx,shifted.gz],[contact.y,contact.gx,contact.gz])
  }
})
