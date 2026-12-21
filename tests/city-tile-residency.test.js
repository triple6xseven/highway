import test from 'node:test'
import assert from 'node:assert/strict'
import {Frustum,Matrix4,PerspectiveCamera,Scene} from 'three'
import {makeBlocks,facadeMaterial} from '../src/city/blocks-view.js'
import {eventById} from '../src/city/atlas.js'

function tiles(){
  const scene=new Scene(),u={passes:{value:null},reach:{value:375},horizonRange:{value:680}}
  const none=()=>{},canvas=new EventTarget(),allocated=new Map()
  let bound=null
  const gl={canvas,COPY_WRITE_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,FLOAT:3,UNSIGNED_BYTE:4,UNSIGNED_SHORT:5,UNSIGNED_INT:6,
    getParameter:()=>null,bindVertexArray:none,deleteVertexArray:none,createVertexArray:()=>({}),
    createBuffer(){const buffer={};allocated.set(buffer,0);return buffer},
    deleteBuffer(buffer){assert(allocated.delete(buffer),'delete each owned buffer exactly once')},
    bindBuffer(target,buffer){if(target===1)bound=buffer},
    bufferData(target,data){assert.equal(target,1);assert(allocated.has(bound));allocated.set(bound,data.byteLength)},
    bufferSubData(target,offset,data){assert.equal(target,1);assert(allocated.get(bound)>=offset+data.byteLength)}
  }
  const doc=globalThis.document
  globalThis.document={createElement(){
    const gradient=()=>({addColorStop:none})
    const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get(o,k){return o[k]??none}})
    return {width:0,height:0,getContext:()=>ctx}
  }}
  let draw
  try{
    const gen=makeBlocks(scene,u,none,facadeMaterial(u),facadeMaterial(u,true),gl)
    let step
    do step=gen.next();while(!step.done)
    draw=step.value
  }finally{if(doc===undefined)delete globalThis.document;else globalThis.document=doc}
  const camera=new PerspectiveCamera(66,1.9,.1,480),matrix=new Matrix4(),frustum=new Frustum()
  const city=eventById.slalom
  camera.position.set(city.x,4,city.z)
  camera.lookAt(city.x,2,city.z-80)
  camera.updateMatrixWorld()
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const sources=new Map(scene.children.filter(m=>m.userData.window).map(m=>[m,m.geometry]))
  const render=()=>draw({x:city.x,z:city.z,mx:0,mz:0},false,frustum,camera.position,false,1/60,true)
  return {draw,render,residency:()=>u.cityResident.value,stream:u.cityStream,allocated,canvas,sources}
}

test('changing worlds flushes actual City tile allocations without throwing away static tiles',()=>{
  const t=tiles(),{draw,render,stream,allocated,sources}=t
  const staticBytes=stream.staticBytes
  render()
  const warm=Array.from(sources).filter(([mesh])=>mesh.userData.source)
  assert(warm.length>=2)
  const sizes=[t.residency(),stream.liveBytes]
  assert(stream.liveBytes>1024&&stream.uploadedBytes>1024&&staticBytes>stream.liveBytes)
  const upload=stream.uploadedBytes
  draw.release()
  assert.equal(t.residency(),0)
  assert.equal(stream.liveBytes,0)
  assert.equal(stream.spareBytes,0)
  assert.equal(allocated.size,0,'Includes unused pre-classified element buffer names')
  assert.equal(stream.staticBytes,staticBytes)
  for(const [mesh,g] of sources){assert.equal(mesh.geometry,g);assert.equal(mesh.visible,false)}
  draw.release()
  render()
  assert.deepEqual([t.residency(),stream.liveBytes],sizes)
  assert.equal(stream.uploadedBytes,upload*2,'Exactly the visible City tiles are re-uploaded on actual return')
  for(const [mesh,source] of warm)assert.equal(mesh.userData.source,source)
  draw.release()
  assert.equal(allocated.size,0)
})

test('a short ridge mouth crossing retains City; a long ride trims one per frame and context restore cannot reveal stale City meshes',()=>{
  const t=tiles(),{draw,render,stream,allocated,canvas,sources}=t
  render()
  const active=t.residency(),upload=stream.uploadedBytes
  draw.hide(0)
  draw.hide(1499)
  assert.equal(t.residency(),active)
  render()
  assert.equal(stream.uploadedBytes,upload,'Returning during the grace period reuses City buffers')
  draw.hide(2100)
  draw.hide(3599)
  assert.equal(t.residency(),active)
  draw.hide(3600)
  assert.equal(t.residency(),active-1)
  for(let i=1;i<=active;i++)draw.hide(3600+i*16)
  assert.equal(t.residency(),0)
  assert.equal(stream.liveBytes,0)
  assert.equal(allocated.size,0)
  render()
  assert.equal(t.residency(),active)
  allocated.clear() // the old GPU generation is now invalid
  canvas.dispatchEvent(new Event('webglcontextrestored'))
  assert.equal(t.residency(),0)
  assert.equal(stream.liveBytes,0)
  for(const [mesh,g] of sources){assert.equal(mesh.geometry,g);assert.equal(mesh.visible,false)}
  render()
  assert.equal(t.residency(),active)
  assert.equal(stream.uploadedBytes,upload*3)
  draw.release()
  assert.equal(allocated.size,0)
})
