import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Scene,Vector3} from 'three'

// Usage: node tests/bench-surface-work.mjs <baseline-checkout-with-dependencies>
// CPU time for real surface entry points; not GPU timings or complete frames.
assert(process.argv[2],'Supply a baseline checkout')
const roots=[pathToFileURL(resolve(process.argv[2])+'/'),new URL('../',import.meta.url)]
async function setup(root){
  const {surface}=await import(new URL('src/surface.js',root))
  const {tougeCourse}=await import(new URL('src/touge-track.js',root))
  const bytes=await readFile(new URL('public/road.wasm',root))
  const module=await WebAssembly.compile(bytes)
  function make(){
    const scene=new Scene(),wasm=new WebAssembly.Instance(module).exports
    const t=performance.now(),road=surface(scene,wasm)
    return {road,mesh:scene.children[0],ms:performance.now()-t}
  }
  return {make,tougeCourse,...make()}
}
const builds=await Promise.all(roots.map(setup))
const array=(obj,name)=>obj.mesh.geometry.attributes[name].array
const near=[-9,43.6,198,429],out=()=>new Vector3()
let frames=0
for(const s of [-0,0,71.25,316.16,933,1e8])for(const rear of [false,true])for(const seed of [0,233])
for(const mode of ['highway','arcade','pass','drift','drift']){
  for(const b of builds)b.road.update(s,seed,mode==='drift'||mode==='pass',mode==='arcade',rear,
    mode==='pass'?b.tougeCourse(-1,5):null)
  for(const key of ['position','uv','station']){
    const [a,b]=builds.map(x=>array(x,key))
    assert.equal(Buffer.compare(Buffer.from(a.buffer,a.byteOffset,a.byteLength),Buffer.from(b.buffer,b.byteOffset,b.byteLength)),0)
  }
  for(const d of near)assert.deepEqual(...builds.map(b=>b.road.at(d,1.3,out())))
  frames++
}
assert.deepEqual(...builds.map(b=>b.road.u.rough.value.image.data))
console.log('Equal XYZ, UV, station and world samples:',frames,'poses.', 'Equal asphalt: 1,048,576 bytes.')
const quant=(a,p)=>+a.toSorted((a,b)=>a-b)[Math.ceil(a.length*p)-1].toFixed(3)
const timed=process.env.SURFACE_REPS?Number(process.env.SURFACE_REPS):15
for(const kind of ['construct','moving','rest']){
 const times=[[],[]],dirty=[]
 for(let rep=-3;rep<timed;rep++)for(const j of rep%2===0?[0,1]:[1,0]){
   const b=builds[j];let ms,bytes=0
   if(kind==='construct')ms=b.make().ms
   else{
     const t=performance.now()
     for(const [drift,arcade] of [[false,false],[false,true],[true,false]]){
       b.road.update(480,591,drift,arcade,false)
       const attr=b.mesh.geometry.attributes.position.data,old=attr.version
       for(let i=0;i<120;i++)b.road.update(kind==='rest'?480:480+(i+1)*.86,591,drift,arcade,false)
       bytes+=(attr.version-old)*attr.array.byteLength
     }
     ms=performance.now()-t
   }
   if(rep>=0){times[j].push(ms);dirty[j]=bytes}
 }
 console.log(JSON.stringify({kind,warmup:3,pairs:timed,p50ms:times.map(a=>quant(a,.5)),p95ms:times.map(a=>quant(a,.95)),
   ...(kind==='construct'?{}:{updates:360,bytesMarked:dirty})}))
}
