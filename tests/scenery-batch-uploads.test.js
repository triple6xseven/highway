import test from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,Scene} from 'three'
import {coastline} from '../src/coast.js'
import {mockBufferUploads} from './mock-buffer-uploads.js'

function rig(){
  const scene=new Scene()
  const u={wide:{value:0},circuit:{value:0},clock:{value:0},flow:{value:0}}
  const visibility={road:428,factor:1}
  const at=(d,x,to)=>to.set(x+.001*d,Math.sin(.013*d),-d)
  at.depth=d=>d
  at.yaw=d=>.09*Math.sin(.014*d)
  const update=coastline(scene,{palm:new BoxGeometry(),manta:new BoxGeometry()},{at,u,visibility})
  return {meshes:scene.children.filter(m=>m.isInstancedMesh),u,visibility,update}
}

test('roadside scenery uploads only the matrices and coverage read by the next instanced draw',t=>{
  const variants=[rig(),rig()]
  let gl=[mockBufferUploads(),mockBufferUploads()]
  let bytes=[0,0],draws=0,hidden=0
  for(let i=0;i<180;i++){
    if(i===90)gl=[mockBufferUploads(),mockBufferUploads()] // context restored
    for(const {u,visibility,update} of variants){
      u.circuit.value=+(i>=85&&i<119)
      u.wide.value=+(i%13<3)
      u.clock.value=i/60
      u.flow.value=(i%21)/21
      visibility.factor=i%28<9?0:1
      visibility.road=284+144*visibility.factor
      update(i*17.291,141,i<12,i%21<5,i%57<14)
    }
    if(i%11<3)continue // pending writes before any GPU submission
    for(let n=0;n<variants[0].meshes.length;n++){
      const left=variants[0].meshes[n],right=variants[1].meshes[n]
      assert.deepEqual([right.count,right.visible],[left.count,left.visible])
      if(!left.visible){hidden++;continue}
      draws++
      for(const field of [m=>m.instanceMatrix,m=>m.geometry.attributes.hwOpacity]){
        const a=field(left),b=field(right)
        a.clearUpdateRanges() // previous full-buffer upload policy, same geometry and draw
        const oldGpu=gl[0].upload(a),newGpu=gl[1].upload(b)
        const used=right.count*b.itemSize
        assert.deepEqual(newGpu.subarray(0,used),oldGpu.subarray(0,used))
        assert.deepEqual(newGpu.subarray(0,used),b.array.subarray(0,used))
        const before=gl[0].calls.at(-1),after=gl[1].calls.at(-1)
        assert.equal(before.type,after.type)
        if(after.type==='allocate')assert.equal(after.bytes,b.array.byteLength)
        else {
          assert.equal(before.bytes,a.array.byteLength)
          assert.equal(after.bytes,used*b.array.BYTES_PER_ELEMENT)
          bytes[0]+=before.bytes;bytes[1]+=after.bytes
        }
      }
    }
  }
  assert(draws>300&&hidden>50)
  assert(bytes[1]<bytes[0]*.8)
  t.diagnostic(`${draws} batch draws, ${bytes[0]} → ${bytes[1]} update bytes (initial/restored allocations excluded)`)
})
