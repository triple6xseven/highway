import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene} from 'three'
import {lastLightView} from '../src/city/light-view.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {mockBufferUploads} from './mock-buffer-uploads.js'

test('Last Light uploads only occupied instance rows, including after skipped draws or context restoration',t=>{
  const scene=new Scene(),gl=mockBufferUploads(),camera=new PerspectiveCamera()
  const render=lastLightView(scene,{reach:{value:340}},TileWriter)
  const one={id:4,x:2,z:-25,azimuth:0,v:11},two={id:5,x:-2,z:-34,azimuth:.1,v:15}
  const field={alive:3,ring:{x:0,z:0,radius:914},cars:[one,two],cells:[{x:0,z:-45},{x:120,z:-10}]}
  const g={arena:{field,mine:{},echoes:[]},player:{x:0,z:-10},time:1}
  const frustum={intersectsSphere:()=>true},names={mark:()=>false}
  const renderFrame=()=>{g.time+=.016;return render(g,camera,frustum,true,names)}
  let exact=0,full=0
  function upload(measure=false){
    const batches=scene.children[0].children.filter(x=>x.isInstancedMesh)
    assert.equal(batches.length,4)
    for(const mesh of batches){
      assert.equal(mesh.visible,mesh.count>0)
      if(!mesh.count)continue
      for(const field of [mesh.instanceMatrix,mesh.geometry.attributes.livery].filter(Boolean)){
        const n=mesh.count*field.itemSize,bytes=n*field.array.BYTES_PER_ELEMENT
        if(measure)assert.deepEqual(field.updateRanges.map(({start,count})=>[start,count]),[[0,n]])
        const before=gl.calls.length,gpu=gl.upload(field)
        assert.deepEqual(gpu.subarray(0,n),field.array.subarray(0,n))
        if(measure){
          const call=gl.calls[before]
          assert.deepEqual(call,{type:'update',bytes})
          exact+=call.bytes;full+=field.array.byteLength
        }
      }
    }
    return batches
  }
  renderFrame();const batches=upload()
  for(let i=0;i<60;i++){
    one.z-=.21;one.v=i%2?11:16
    two.place=i%4<2?2:0
    field.cells.length=i%7===0?0:1
    if(field.cells.length)field.cells[0]={x:0,z:-45}
    renderFrame()
    // Every third render is not submitted. Pending ranges must be replaced
    // by the newest fully rewritten visible prefix, not accumulated.
    if(i%3)upload(true)
  }
  assert(exact>0&&exact<full/3)
  for(const mesh of batches){
    gl.drop(mesh.instanceMatrix)
    if(mesh.geometry.attributes.livery)gl.drop(mesh.geometry.attributes.livery)
  }
  renderFrame();upload()
  t.diagnostic('Warm transferred bytes '+exact+' vs '+full+' with whole buffers')
})
