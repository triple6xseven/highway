import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildBasslineSoundfield,makeBasslineSoundfield,soundfieldMinClearance} from '../src/course-design/bassline-soundfield.js'
import {mountainSampler,tougeLength} from '../src/touge-track.js'

const sampler=mountainSampler(16)
test('soundfield is a bounded indexed four-trace acoustic ribbon for the entire course',()=>{
  const g=buildBasslineSoundfield(sampler),a=g.attributes
  assert.equal(g.index.count/3,4800)
  assert.equal(a.position.count,7200)
  const bytes=g.index.array.byteLength+Object.values(a).reduce((n,v)=>n+v.array.byteLength,0)
  assert(bytes<350000,bytes)
  assert(Object.values(a).every(v=>v.array.every(Number.isFinite)))
  assert.equal(a.waveSignal.getX(a.position.count-1),tougeLength)
  // Worst possible shader input: center clamps at 9.2, edge <=.46.
  // Route sampled at 8m. Independently bound chord vs real deck elevation.
  const p=new T.Vector3(),l=new T.Vector3(),r=new T.Vector3()
  let clearance=Infinity
  for(let s=0;s<tougeLength;s+=8){
    sampler.point(s,0,l);sampler.point(s+8,0,r)
    for(let i=0;i<=8;i+=.25){
      sampler.point(s+i,0,p)
      clearance=Math.min(clearance,soundfieldMinClearance+T.MathUtils.lerp(l.y,r.y,i/8)-p.y)
    }
  }
  assert(clearance>5.5,clearance)
  // All the vertices of each segment share the nearest-lap anchor, so no
  // long accidental connecting triangle during loop wrapping.
  for(let i=0;i<a.position.count;i+=6)for(let k=1;k<6;k++)
    for(const axis of ['getX','getY','getZ'])assert.equal(a.waveAnchor[axis](i),a.waveAnchor[axis](i+k))
  console.log({triangles:g.index.count/3,bytes,clearance})
  g.dispose()
})
test('soundfield only draws for real audio, borrows per-view uniforms and releases all resources',()=>{
  const scene=new T.Scene(),u={valleyRange:{value:300},musicActive:{value:0},musicEnergy:{value:new T.Vector3()},musicPhase:{value:new T.Vector3()},musicAccent:{value:new T.Vector3()}}
  const layer=makeBasslineSoundfield(scene,u),tr=new T.Matrix4(),eye=new T.Vector3(),lap=sampler.point(tougeLength,0,new T.Vector3()),update=()=>layer.update(sampler,tr,eye,lap)
  update();assert.equal(scene.children.length,0)
  u.musicActive.value=1;update()
  const [mesh]=scene.children;assert(mesh.visible)
  const g=mesh.geometry,v=Object.values(g.attributes).map(x=>x.version)
  for(const key of ['musicActive','musicEnergy','musicPhase','musicAccent','valleyRange'])assert.equal(mesh.material.uniforms[key],u[key])
  for(let i=0;i<200;i++){u.musicPhase.value.x=i/200;eye.z=i;update()}
  assert.deepEqual(Object.values(g.attributes).map(x=>x.version),v)
  u.musicActive.value=0;update();assert.equal(mesh.visible,false)
  let dispose=0;g.addEventListener('dispose',()=>dispose++)
  layer.parkGPU();assert.equal(dispose,1);layer.lost();assert.equal(dispose,2)
  layer.release();assert.equal(dispose,3);assert.equal(scene.children.length,0)
})
