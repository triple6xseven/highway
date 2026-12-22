import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Scene,PerspectiveCamera,Matrix4,Frustum} from 'three'
import {sites} from '../src/city/street-plan.js'
import {makeStreetProps} from '../src/city/street-view.js'

// A/B with the real instance and light writers. This does not benchmark GPU
// or Safari. The input checkout must have the same street objects as candidate.
assert(process.argv[2],'Supply a baseline checkout')
const {makeStreetProps:before}=await import(pathToFileURL(resolve(process.argv[2],'src/city/street-view.js')))
function setup(build){
  const scene=new Scene(),u={reach:{value:0}},steps=build(scene,u,()=>{})
  let next
  do{next=steps.next()}while(!next.done)
  return [scene,u,next.value]
}
const camera=new PerspectiveCamera(66,896/414,.22,920),F=new Frustum(),M=new Matrix4()
const inputs=Array.from({length:720},(_,i)=>{
  const lane=i%180,p=Math.floor(i/180)
  return {x:[-1086,352,632,-487][p]+Math.sin(lane*.037)*104,
    z:[1068,377,369,-687][p]+Math.cos(lane*.051)*148,
    ang:lane*.081,eco:i%3===0,reach:[178,318,496,620][i%4],time:i*.092,
    damaged:sites.filter(s=>((s.id+13*i)%541===0)&&s.y<15).slice(0,20)}
})
function frame(fixture,v,i){
  const [,u,render]=fixture, {x,z,ang,eco,reach,time,damaged}=v
  u.reach.value=reach
  camera.position.set(x,5+Math.sin(ang)*1.3,z)
  camera.lookAt(x+Math.sin(ang)*42,3,z+Math.cos(ang)*42)
  camera.updateMatrixWorld()
  F.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  render({time,player:{x:x+2,z:z-3,altitude:4},streets:{active:new Map(damaged.map((s,n)=>[s.id,{at:time-n*.29,vx:7+n,vz:-11}]))}},camera,F,eco,i%11===0)
}
function digest(scene){
  const h=createHash('sha256')
  function data(a,n){const b=a.array;h.update(Buffer.from(b.buffer,b.byteOffset,a.itemSize*n*b.BYTES_PER_ELEMENT))}
  for(const node of scene.children){
    h.update(String(node.visible));h.update(JSON.stringify(node.geometry.drawRange))
    if(node.isInstancedMesh){
      h.update(String(node.count))
      data(node.instanceMatrix,node.count)
      data(node.instanceColor,node.count)
      data(node.geometry.getAttribute('event'),node.count)
    }else if(node.visible){
      const a=node.geometry.getAttribute('position');data(a,a.count)
    }
  }
  return h.digest('hex')
}
const a=setup(before),b=setup(makeStreetProps)
for(let i=0;i<inputs.length;i++){
  frame(a,inputs[i],i);frame(b,inputs[i],i)
  assert.equal(digest(a[0]),digest(b[0]),'Visible buffers must match at pose '+i)
}
const runs=[[],[]]
for(let k=0;k<8;k++)for(const ix of (k%2?[1,0]:[0,1])){
  const f=ix?b:a,t=performance.now()
  inputs.forEach((v,i)=>frame(f,v,i))
  runs[ix].push(performance.now()-t)
}
const p50=list=>[...list].sort((a,b)=>a-b)[list.length>>1].toFixed(2)
console.log(JSON.stringify({poses:inputs.length,identical:true,medianRunMs:runs.map(p50),raw:runs}))
