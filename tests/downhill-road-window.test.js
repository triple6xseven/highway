import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Scene,Vector3} from 'three'
import {surface} from '../src/surface.js'
import {tougeCourse} from '../src/touge-track.js'

const binary=await WebAssembly.compile(await readFile(new URL('../public/road.wasm',import.meta.url)))
function make(){
  const w=new WebAssembly.Instance(binary).exports,scene=new Scene(),road=surface(scene,w)
  road.u.valleyRange={value:335}
  return {road,mesh:scene.children[0],n:w.columns(),rows:w.rows()}
}
const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
// Independent per-band bound from every ORIGINAL vertex; no route samples,
// heading or approximation from the window implementation enter this oracle.
function verify({mesh,n,rows},other,eye,range){
  n=mesh.geometry.attributes.position.count/rows
  const rowIndices=n===42?234:(n-1)*6
  const pos=mesh.geometry.attributes.position.array
  const clipped=other.mesh.geometry,bands=clipped.drawRange.count/rowIndices
  assert(Number.isInteger(bands)&&bands>=0&&bands<rows)
  const xyz=(bands+1)*n*3
  assert.equal(raw(pos.subarray(0,xyz)).compare(raw(clipped.attributes.position.array.subarray(0,xyz))),0)
  for(let k=bands;k<rows-1;k++){
    let left=Infinity,back=Infinity,right=-Infinity,front=-Infinity
    for(let i=k*n*3,j=i+2*n*3;i<j;i+=3){
      left=Math.min(left,pos[i]);right=Math.max(right,pos[i])
      back=Math.min(back,pos[i+2]);front=Math.max(front,pos[i+2])
    }
    const dx=Math.max(0,left-eye.x,eye.x-right),dz=Math.max(0,back-eye.z,eye.z-front)
    assert(dx*dx+dz*dz>range*range,'a discarded band overlaps the shader range')
  }
  return rows-1-bands
}
test('all 16 folded ribbons: omit only a fully invisible suffix, including reverse laps and lateral camera seeks',()=>{
  const full=make(),limited=make(),eye=new Vector3()
  let removed=0,all=0
  for(let r=0;r<16;r++)for(const dir of [-1,1])for(const rear of [false,true]){
    const course=tougeCourse(dir,r)
    for(const s of [-1,.07,75.4,365,905.75,1473.4,1702.41,2399.94,2400.02,1e8]){
      full.road.update(s,71,true,false,rear,course)
      limited.road.update(s,71,true,false,rear,course,true)
      for(const [x,z,range] of [[-.8,7.3,219],[11,-8,335],[-95,100,285],[170,-190,213]]){
        eye.set(x,2.1,z)
        limited.road.u.valleyRange.value=range
        limited.road.finishMountain(eye)
        const skip=verify(full,limited,eye,range)
        removed+=skip;all+=skip===0
      }
    }
  }
  assert(removed>10000&&all>0,'both a bounded tail and a fully retained folded ribbon should occur')
})
test('a later Midnight hairpin returns inside the fade after the intervening road leaves it',()=>{
  const {road,mesh,n}=make(),eye=new Vector3()
  road.u.valleyRange.value=247
  road.update(56,71,true,false,false,tougeCourse(1,0),true)
  const far=road.at(294,0,new Vector3()),back=road.at(394,0,new Vector3())
  assert(Math.hypot(far.x,far.z)>257)
  assert(Math.hypot(back.x,back.z)<237)
  road.finishMountain(eye)
  const last=mesh.geometry.drawRange.count/(6*(n-1))*2-32
  assert(last>=394,'stopping at the first out-of-range bend would hide the returning road')
})
test('unsubmitted pose changes and an expanding parked range preserve pending GPU writes',()=>{
  const full=make(),limited=make(),course=tougeCourse(1,11),eye=new Vector3(.1,2.3,6)
  let written=0,last=0
  for(const [s,range,submit] of [[65,185,true],[65,250,false],[65,330,true],[65,213,false],
    [76.3,213,false],[78.2,185,false],[78.2,335,true],[78.2,185,true],[78.2,320,true]]){
    const changed=s!==last
    full.road.update(s,71,true,false,false,course)
    limited.road.update(s,71,true,false,false,course,true)
    limited.road.u.valleyRange.value=range
    limited.road.finishMountain(eye)
    verify(full,limited,eye,range)
    const g=limited.mesh.geometry,p=g.attributes.position
    const end=(g.drawRange.count/(6*(limited.n-1))+1)*limited.n*3
    if(changed)written=0
    const pending=p.updateRanges[0]
    if(end>written)assert(pending&&pending.start<=written&&pending.start+pending.count>=end)
    if(submit&&pending){written=Math.max(written,pending.start+pending.count);p.clearUpdateRanges()}
    last=s
  }
  limited.road.update(79,71,false,true,false);limited.road.finishMountain(eye)
  assert(limited.mesh.geometry.attributes.position.isInterleavedBufferAttribute)
})
