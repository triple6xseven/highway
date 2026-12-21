import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,PerspectiveCamera} from 'three'
import {makeTouge} from '../src/touge-scenery.js'
import {tougeCourse} from '../src/touge-track.js'

const index=5 // Cloud Orchard brings the largest far hillside sections into memory.
const range=220
function ride(detail,direction){
  const scene=new Scene(),camera=new PerspectiveCamera(66,896/414,.08,520)
  const u={clock:{value:0},valleyRange:{value:range},detail:{value:detail}}
  const course=tougeCourse(direction,index),draw=makeTouge(scene,u,null,index)
  const valley=scene.children[0]
  const records=new WeakMap(),gpu=new Set()
  let releases=0,bytes=0,gate=[],gateUploads=0
  function frame(s,back=false){
    camera.position.set(0,4,back?-9:9)
    camera.rotation.set(-.14,back?Math.PI:0,0,'YXZ')
    draw(camera,course,s,null,null,back)
    const shown=[]
    for(const chunk of valley.children){
      if(!chunk.visible)continue
      for(const mesh of chunk.children){
        if(!mesh.visible)continue
        const g=mesh.geometry
        let record=records.get(g)
        if(!record){
          let size=g.index?.array.byteLength??0
          for(const attribute of Object.values(g.attributes))size+=attribute.array.byteLength
          record={size}
          records.set(g,record)
          g.addEventListener('dispose',()=>{
            if(gpu.delete(g)){
              releases++
              bytes-=size
            }
          })
        }
        if(!gpu.has(g)){
          if(gate.includes(g))gateUploads++
          gpu.add(g)
          bytes+=record.size
        }
        // Visible sections must retain their exact draw window and pose,
        // even after a camera reversal or a seek back across reclaimed land.
        const position=g.attributes.position
        shown.push([mesh.type,chunk.position.z,g.drawRange.start,g.drawRange.count,
          position.getX(0),position.getY(0),position.getZ(0),position.count].join('/'))
      }
    }
    return shown.sort()
  }
  return {frame,draw,markGate(){gate=[...gpu]},get releases(){return releases},
    get gateUploads(){return gateUploads},get bytes(){return bytes},get built(){return u.passStream.built}}
}

test('compact routes release only far GPU sections without losing look-back or rebuilding on Retry',()=>{
  for(const direction of [1,-1]){
    const compact=ride(0,direction),full=ride(1,direction)
    try{
      const compare=(s,back=false)=>assert.deepEqual(compact.frame(s,back),full.frame(s,back))
      compare(0)
      compact.markGate()
      for(let s=12;s<2400;s+=12){
        compare(s)
        if(s%120===0)compare(s,true)
      }
      assert.equal(compact.built,full.built,'GPU retirement never removes CPU sections')
      const a=compact.built
      assert.equal(full.releases,0)
      assert(compact.releases>=6,'previously drawn far geometry was actually disposed')
      assert(compact.bytes<full.bytes*.87,'compact road has genuinely fewer resident draw buffers')
      compare(0)
      assert.equal(compact.built,a,'Retry reuses the already built slope')
      assert.equal(compact.gateUploads,0,'Pin the gate in both directions for a fast Retry')
      // The exact same geometry supplies the old sections once visible again.
      for(const s of [1120,1420,1360,820,1710,310,0])compare(s,true)
      assert.equal(compact.built,a,'Seeking back through the entire route never bakes it again')
      compact.draw.release()
      assert.equal(compact.bytes,0)
    }finally{compact.draw.release();full.draw.release()}
  }
})

test('parking the surface releases uploaded sections but restores the same geometry without a rebuild',()=>{
  const state=ride(0,1)
  try{
    const before=state.frame(180)
    assert(state.bytes>0)
    const built=state.built
    state.draw.parkGPU()
    assert.equal(state.bytes,0)
    const releases=state.releases
    state.draw.parkGPU()
    assert.equal(state.releases,releases)
    assert.deepEqual(state.frame(180),before)
    assert.equal(state.built,built)
    assert(state.bytes>0,'only the next visible draw reuploads buffers')
  }finally{state.draw.release()}
})
