import test from 'node:test'
import assert from 'node:assert/strict'
import {Frustum,Matrix4,PerspectiveCamera,Scene} from 'three'
import {makeBlocks,facadeMaterial} from '../src/city/blocks-view.js'
import {eventById,size} from '../src/city/atlas.js'
import {drawWindow,drawSpatialWindow} from '../src/draw-window.js'
import {cityShelters} from '../src/city/tape-beach-shelter-plan.js'
import {marbleMeet} from '../src/city/marble-gate.js'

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
  return {draw,render,residency:()=>u.cityResident.value,stream:u.cityStream,allocated,canvas,sources,u}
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

test('City tile draws match the linear scan at intersections, world seams and breakable landmarks',t=>{
  const {draw,sources,u}=tiles()
  const actual=[...sources.keys()]
  const originals=actual.map(m=>({...m.userData.window,coarse:null}))
  const endpoints=[...cityShelters,marbleMeet,eventById.slalom,
    {x:size*.5-2,z:-size*.5+3},{x:-size*.5-2,z:size*.5+3}]
  const sink={setDrawRange(start,count){this.start=start;this.count=count}}
  let planes=0,old=0,current=0,cases=0,visible=0,hidden=0
  try{
    for(const aspect of [896/414,414/896]){
      const camera=new PerspectiveCamera(aspect>1?58:82,aspect,.23,915)
      const matrix=new Matrix4(),frustum=new Frustum()
      for(const plane of frustum.planes){
        let v=plane.constant
        Object.defineProperty(plane,'constant',{get(){planes++;return v},set(n){v=n}})
      }
      for(const at of endpoints)for(const range of [270,405,464])for(let i=0;i<8;i++){
        const angle=i*Math.PI*.25,eye=camera.position
        eye.set(at.x+3*Math.sin(angle),i%3===0?1.8:17,at.z+5*Math.cos(angle))
        camera.lookAt(eye.x+30*Math.cos(angle),eye.y-2,eye.z+30*Math.sin(angle))
        camera.updateMatrixWorld()
        frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
        u.reach.value=range
        draw({x:eye.x,z:eye.z,mx:0,mz:0},false,frustum,eye,true,1/60,true)
        for(let j=0;j<actual.length;j++){
          const m=actual[j],g=m.geometry,w=m.userData.window,s=g.boundingSphere,c=s.center,d=m.position
          // Mirror only the previous tile eligibility. The original, ungrouped
          // walk supplies the expected result and the exact submitted indices.
          const near=(d.x+c.x-eye.x)**2+(d.z+c.z-eye.z)**2<(range+s.radius+13)**2
          if(!near||!frustum.intersectsBox(m.userData.bounds)){assert(!m.visible);continue}
          planes=0
          const show=drawWindow(sink,originals[j],d,frustum,eye,range)
          old+=planes
          assert.equal(m.visible,show)
          if(show){visible++;assert.equal(g.drawRange.start,sink.start);assert.equal(g.drawRange.count,sink.count)}
          else hidden++
          planes=0
          drawSpatialWindow(sink,w,d,frustum,eye,range)
          current+=planes
        }
        cases++
      }
    }
    assert(visible>0&&hidden>0)
    assert(current<old*.85,'rejected window groups should reduce frustum work on this matrix')
    t.diagnostic(JSON.stringify({cases,visible,hidden,planeReads:[old,current]}))
  }finally{draw.release()}
})
