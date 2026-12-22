import test from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,InstancedMesh,Matrix4,MeshBasicMaterial,Object3D,Scene} from 'three'
import {fadeBatch,flush,opacityAt,put} from '../src/visibility.js'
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

test('paired coast reflectors preserve both verge poses/fades across rear, wet and circuit changes',()=>{
  const scene=new Scene(),v={road:320,factor:.25}
  const u={wide:{value:0},clock:{value:0},flow:{value:0},circuit:{value:0}}
  let offset=0
  const at=(d,x,out)=>out.set(x+Math.sign(x)*u.wide.value*7.6+Math.sin(d*.01),Math.sin((d-offset)*.017),offset-d)
  const heading=d=>u.circuit.value?Math.sin((d-offset)*.017):0
  at.yaw=heading;at.depth=d=>Math.abs(d-offset)
  const tick=coastline(scene,{palm:new BoxGeometry(),manta:new BoxGeometry()},{u,at,visibility:v})
  const marker=scene.children.find(m=>m.instanceMatrix?.count===182),reference=new Object3D(),stored=new Matrix4()
  for(const [s,wide,circuit,range,rear] of [[0,0,0,320,false],[480,1,0,428,true],[1948,0,1,350,true],
    [383.84,0,1,284,false],[1188.5,1,0,428,false],[-120.5,0,0,284,true],[1e6,0,1,428,false]]){
    u.wide.value=wide;u.circuit.value=circuit;v.road=range;offset=rear?range:0
    tick(s,54,false,false,'crown')
    let idx=0
    for(let i=Math.floor((s-15)/5.5);i*5.5<s+range;i++){
      const d=i*5.5-s,depth=at.depth(d)
      if(d< -28||depth>=range)continue
      for(const x of [8.62,-8.62]){
        at(d,x,reference.position);reference.position.y+=.92
        reference.rotation.set(0,heading(d),0,'YXZ');reference.updateMatrix()
        marker.getMatrixAt(idx,stored)
        assert.deepEqual(Float32Array.from(stored.elements),Float32Array.from(reference.matrix.elements))
        assert.equal(marker.geometry.attributes.hwOpacity.getX(idx++),Math.fround(opacityAt(depth,range)))
      }
    }
    assert.equal(marker.count,idx)
  }
})
