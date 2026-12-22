import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Frustum,PerspectiveCamera,Matrix4} from 'three'
import {obstacles} from '../src/city/blocks.js'
import {makeBlocks,facadeMaterial} from '../src/city/blocks-view.js'
import {wrap,size} from '../src/city/grid.js'

// Use the real City builder: a full-radius centred frustum makes all skyline
// sources observable in their authored order; camera cuts exercise row reuse.
test('City skyline stores only eligible boxes and writes their exact affine matrices',()=>{
  const scene=new Scene(),u={passes:{value:null},reach:{value:0},horizonRange:{value:2200}}
  const no=()=>{},gl={canvas:{addEventListener:no},getParameter:()=>null,bindVertexArray:no,deleteVertexArray:no,
    bindBuffer:no,createVertexArray:()=>({}),createBuffer:()=>({}),bufferData:no,bufferSubData:no,deleteBuffer:no}
  const doc=globalThis.document,ctx=new Proxy({createLinearGradient:()=>({addColorStop:no}),createRadialGradient:()=>({addColorStop:no})},{get(o,k){return o[k]??no}})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  let draw
  try{
    const gen=makeBlocks(scene,u,no,facadeMaterial(u),facadeMaterial(u,true),gl)
    let step
    do step=gen.next();while(!step.done)
    draw=step.value
  }finally{if(doc===undefined)delete globalThis.document;else globalThis.document=doc}
  const mesh=scene.children[0],source=obstacles.filter(b=>b.top>=5&&!['keep','portal','sceneProp'].includes(b.kind))
  assert.equal(mesh.instanceMatrix.count,source.length)
  assert(source.length<obstacles.length)
  const camera=new PerspectiveCamera(65,896/414,.12,3800),f=new Frustum(),m=new Matrix4()
  const rows=new Map(source.map(b=>[b,new Float32Array(m.makeScale(b.w*.997,b.h*.998,b.d*.997).setPosition(b.x,b.y+b.h*.5,b.z).elements)]))
  const e=camera.position,p={x:0,z:0,mx:0,mz:0}
  const original=f.intersectsBox
  for(let t=0;t<27;t++){
    e.set(p.x=Math.sin(t*.38)*766+(t%3-1)*size,4+t%7*2,p.z=Math.cos(t*.56)*823+(t%2)*size)
    camera.lookAt(e.x+Math.sin(t)*40,0,e.z+Math.cos(t)*40);camera.updateMatrixWorld()
    f.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    // Use this same frustum to recover the existing authored visibility test.
    if(t%9===0)f.intersectsBox=()=>true
    else f.intersectsBox=original
    draw(p,true,f,e,true,0,true)
    const expected=source.filter(b=>{
      if(t%9===0)return true
      const x=e.x+wrap(b.x-e.x),z=e.z+wrap(b.z-e.z),dx=b.w*.5,dz=b.d*.5
      return f.intersectsBox({min:{x:x-dx,y:b.y,z:z-dz},max:{x:x+dx,y:b.y+b.h,z:z+dz}})
    })
    assert.equal(mesh.count,expected.length)
    for(let i=0;i<mesh.count;i++)assert.deepEqual(mesh.instanceMatrix.array.subarray(i*16,i*16+16),rows.get(expected[i]))
  }
})
