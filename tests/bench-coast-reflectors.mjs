import {Scene,BoxGeometry,Object3D} from 'three'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {surface} from '../src/surface.js'
import {coastline as next} from '../src/coast.js'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
// node tests/bench-coast-reflectors.mjs <baseline-checkout-with-dependencies>
assert(process.argv[2],'Supply a baseline checkout')
const {coastline:old}=await import(pathToFileURL(resolve(process.argv[2],'src/coast.js')))
const {instance}=await WebAssembly.instantiate(await readFile(new URL('../public/road.wasm',import.meta.url)))
const road=surface(new Scene(),instance.exports,null),u=road.u
const visibility={road:428,factor:1},paired=[old,next].map(fn=>{const scene=new Scene();let offset=0;const at=(d,x,v)=>road.at(d-offset,x+Math.sign(x)*u.wide.value*7.6,v); at.depth=d=>Math.abs(d-offset);at.yaw=d=>road.at.yaw(d-offset);return {scene,update:fn(scene,{palm:new BoxGeometry(),manta:new BoxGeometry()},{u,at,visibility}),set:x=>offset=x}})
const buf=arr=>Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength)
let bytes=0,poses=0,markers=0
for(let i=0;i<1800;i++){
  const s=i*3.71-91,mode=Math.floor(i/150)%3,behind=i%111<15,stage=[false,true,'crown'][Math.floor(i/50)%3]
  visibility.road=284+144*(1+Math.sin(i*.027))*.5;const offset=behind?visibility.road:0
  road.update(s,79,mode===2,mode===1,behind);u.clock.value=i/60
  for(const a of paired){a.set(offset);a.update(s-offset,79,i%13===0,i%5===0,stage)}
  const [a,b]=paired.map(x=>x.scene.children)
  for(let id=0;id<a.length;id++){
    const m=a[id],n=b[id];assert.equal(m.visible,n.visible);if(!m.isInstancedMesh)continue
    assert.equal(m.count,n.count)
    for(const k of ['mat','fade']){
      const val=x=>k==='mat'?x.instanceMatrix.array.subarray(0,x.count*16):x.geometry.attributes.hwOpacity.array.subarray(0,x.count)
      const aa=buf(val(m));assert(aa.equals(buf(val(n))));bytes+=aa.length
    }
    if(m.instanceMatrix.count===182)markers+=m.count
  }
  poses++
}
console.log({poses,markers,bytes})
const times=[[],[]],calls=[0,0],orig=Object3D.prototype.updateMatrix
for(let j=0;j<2;j++){
  Object3D.prototype.updateMatrix=function(){calls[j]++;return orig.call(this)}
  for(let i=0;i<1000;i++){
    const s=i*.87+440;road.update(s,79,false,true,false);paired[j].set(0);paired[j].update(s,79,false,false,false)
  }
  Object3D.prototype.updateMatrix=orig
}
console.log('all coast matrix compositions in 1000 moving highway frames',calls)
const groups=5000;visibility.road=380;road.update(550,79,false,true,false)
for(let run=-4;run<21;run++)for(let j of run%2?[1,0]:[0,1]){
  const start=performance.now(),a=paired[j];a.set(0)
  for(let i=0;i<groups;i++){u.clock.value=i/60;a.update(440+.87*i,79,false,false,false)}
  if(run>=0)times[j].push(performance.now()-start)
}
const med=a=>a.toSorted((a,b)=>a-b)[Math.floor(a.length/2)]
console.log('p50 ms/5000 coast-only updates',times.map(med),'paired faster',times[0].filter((x,i)=>x>times[1][i]).length)
