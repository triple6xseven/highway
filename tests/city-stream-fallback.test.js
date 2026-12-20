import test from 'node:test'
import assert from 'node:assert/strict'
import {BufferAttribute,BufferGeometry} from 'three'
import {tileBuffers} from '../src/city/tile-buffers.js'

test('A failed city tile allocation leaves the source intact and can be retried',()=>{
  let next=0,partial=true
  const uploads=[],deleted=[]
  const gl={
    createBuffer(){return partial&&next===1?null:++next},
    deleteBuffer(buffer){deleted.push(buffer)},
    bindBuffer(){},bufferSubData(){assert.fail('first upload cannot be a refill')},
    bufferData(_,data){uploads.push(data.byteLength)}
  }
  const stream={reused:0,refills:0,spareBytes:0,liveBytes:0}
  const pool=tileBuffers(gl,stream)
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new BufferAttribute(new Float32Array(12),3))
  geometry.setAttribute('tint',new BufferAttribute(new Uint8Array(16),4))
  geometry.setIndex([0,1,2,0,2,3])
  geometry.setDrawRange(3,3)
  const tile={geometry,userData:{}}

  assert.equal(pool.enter(tile),false)
  assert.equal(tile.geometry,geometry)
  assert.equal(tile.userData.source,undefined)
  assert.deepEqual(deleted,[1])
  assert.deepEqual(uploads,[])
  assert.equal(stream.uploadedBytes,0)
  assert.equal(stream.liveBytes,0)

  partial=false
  assert.equal(pool.enter(tile),true)
  assert.equal(tile.userData.source,geometry)
  assert.notEqual(tile.geometry,geometry)
  assert.deepEqual(tile.geometry.drawRange,geometry.drawRange)
  assert.deepEqual(uploads,[48,16])
  assert.equal(stream.uploadedBytes,64)
  assert.equal(stream.liveBytes,64)
})
