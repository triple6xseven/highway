import test from 'node:test'
import assert from 'node:assert/strict'
import {Frustum,Scene} from 'three'
import {makeBlocks,facadeMaterial} from '../src/city/blocks-view.js'
import {eventById,wrap} from '../src/city/atlas.js'
import {glowReach} from '../src/city/glow-window.js'
import {prepareGlowWindow as prepareReference} from './city-glow-reference.js'
import {mockBufferUploads} from './mock-buffer-uploads.js'

test('the actual City building lights retain their ordered RGB contributors and skip dark middle rows',()=>{
  const scene=new Scene(),u={passes:{value:null},reach:{value:402},horizonRange:{value:680}}
  const no=()=>{},gl={canvas:{addEventListener:no},getParameter:()=>null,bindVertexArray:no,deleteVertexArray:no,
    bindBuffer:no,createVertexArray:()=>({}),createBuffer:()=>({}),bufferData:no,bufferSubData:no}
  const doc=globalThis.document
  globalThis.document={createElement(){
    const gradient=()=>({addColorStop:no}),ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{
      get(o,k){return o[k]??no}
    })
    return {width:0,height:0,getContext:()=>ctx}
  }}
  let update
  try{
    const gen=makeBlocks(scene,u,no,facadeMaterial(u),facadeMaterial(u,true),gl)
    let step
    do step=gen.next();while(!step.done)
    update=step.value
  }finally{if(doc===undefined)delete globalThis.document;else globalThis.document=doc}
  const batch=scene.children.find(m=>m.isPoints),geometry=batch.geometry,ref=geometry.clone()
  assert(geometry.index?.isBufferAttribute, 'Production building batch needs a stable point index')
  ref.setIndex(null)
  const trim=prepareReference(ref),p=geometry.attributes.position
  const mock=mockBufferUploads(),range=u.reach.value
  const frustum=new Frustum();frustum.intersectsBox=()=>false
  let before=0,after=0,changes=0
  for(let f=0;f<360;f++){
    const eye={x:eventById.slalom.x,y:3,z:eventById.slalom.z-f*88/3.6/60}
    // Toggle detail during the drive; both modes keep the actual authored
    // batch and update its bounded window as the camera crosses cells.
    update({...eye,mx:0,mz:0},Math.floor(f/60)%2===1,frustum,eye,true,0,true)
    assert.equal(batch.visible,true,'architectural halos survive High → Eco → High')
    trim(eye,range)
    const start=ref.drawRange.start,end=start+ref.drawRange.count
    const index=mock.upload(geometry.index).subarray(0,geometry.drawRange.count)
    const lit=i=>Math.hypot(wrap(p.getX(i)-eye.x),wrap(p.getZ(i)-eye.z))<=glowReach*range
    assert.deepEqual(Array.from(index).filter(lit),Array.from({length:ref.drawRange.count},(_,i)=>start+i).filter(i=>i<end&&lit(i)))
    for(let i=1;i<index.length;i++)assert(index[i]>index[i-1])
    before+=ref.drawRange.count;after+=index.length
    changes=mock.calls.filter(c=>c.type==='update').length
  }
  assert(after<before*.4,'Authored Signal East trajectory must cut most original point vertex invocations')
  assert(changes>0&&changes<10, 'Driving through cell boundaries should rewrite the compact index only a few times')
  assert.equal(p.version,0)
})
