import test from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,InstancedMesh,Matrix4,MeshBasicMaterial,Scene} from 'three'
import {fadeBatch,flush,put} from '../src/visibility.js'
import {coastline} from '../src/coast.js'
import {mockBufferUploads} from './mock-buffer-uploads.js'

test('fade batches publish only rewritten visible rows across skipped draws, regrowth and restore',()=>{
  const mesh=fadeBatch(new InstancedMesh(new BoxGeometry(),new MeshBasicMaterial(),8))
  const attrs=[mesh.instanceMatrix,mesh.geometry.attributes.hwOpacity]
  const gl=mockBufferUploads(),matrix=new Matrix4()
  let time=0
  function frame(rows,draw=true,cold=false){
    time++
    mesh.count=0
    for(let i=0;i<rows;i++){
      put(mesh,matrix.makeTranslation(i,time,-i*time),i,10,.5+.01*time)
    }
    const versions=attrs.map(a=>a.version)
    flush(mesh)
    assert.equal(mesh.visible,rows>0)
    if(!rows)assert.deepEqual(attrs.map(a=>a.version),versions)
    if(!rows||!draw)return
    for(const a of attrs){
      const before=gl.calls.length,actual=gl.upload(a),n=a.itemSize*rows
      assert.deepEqual(actual.subarray(0,n),a.array.subarray(0,n))
      assert.deepEqual(gl.calls.slice(before),[cold?{type:'allocate',bytes:a.array.byteLength}:
        {type:'update',bytes:n*a.array.BYTES_PER_ELEMENT}])
    }
  }
  frame(2,true,true)
  frame(8,false)
  frame(0)
  frame(1)
  frame(3,false)
  frame(6)
  frame(8)
  for(const a of attrs)gl.drop(a)
  frame(2,true,true)
  frame(3)
})

test('coastline pools keep their visible matrices and fades while transferring fewer bytes',t=>{
  const scene=new Scene(),gl=mockBufferUploads()
  const u={wide:{value:0},clock:{value:0},flow:{value:0},circuit:{value:0}}
  const at=(d,x,out)=>out.set(x,0,-d)
  at.yaw=()=>0
  at.depth=Math.abs
  const tick=coastline(scene,{palm:new BoxGeometry(),manta:new BoxGeometry()},
    {u,at,visibility:{road:320,factor:.25}})
  let bytes=0,full=0
  const frames=120
  for(let f=0;f<frames;f++){
    u.clock.value=f/60
    tick(280+f/2,54,false,false,false)
    for(const mesh of scene.children){
      if(!mesh.isInstancedMesh||!mesh.visible)continue
      for(const a of [mesh.instanceMatrix,mesh.geometry.attributes.hwOpacity]){
        const n=mesh.count*a.itemSize,gpu=gl.upload(a),call=gl.calls.at(-1)
        assert.deepEqual(gpu.subarray(0,n),a.array.subarray(0,n))
        if(call.type==='allocate')continue
        bytes+=call.bytes
        full+=a.array.byteLength
      }
    }
  }
  t.diagnostic(`${frames} coastline frames, warmed matrix+fade buffer updates: ${bytes} bytes vs ${full} for full buffers`)
  assert(bytes>0&&bytes<full)
})
