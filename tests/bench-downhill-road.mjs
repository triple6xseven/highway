import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
// Two local checkouts with dependencies installed; no network, WebGL or device telemetry.
const baseline=process.argv[2]
assert(baseline,'usage: node tests/bench-downhill-road.mjs <baseline-checkout>')
const here=new URL('../',import.meta.url),path=(root,part)=>new URL(part,root)
const {Scene,Vector3}=await import('three')
const builds=await Promise.all([pathToFileURL(resolve(baseline)+'/'),here].map(async root=>{
  const [{surface},track,bytes]=await Promise.all([import(path(root,'src/surface.js')),import(path(root,'src/touge-track.js')),readFile(path(root,'public/road.wasm'))])
  const wasm=(await WebAssembly.instantiate(bytes)).instance.exports
  const scene=new Scene(),road=surface(scene,wasm)
  return {road,mesh:scene.children[0],track}
}))
const update=(b,s,index,dir,rear)=>b.road.update(s,79,true,false,rear,b.track.tougeCourse(dir,index))
let n=0,samples=0
for(let idx=0;idx<11;idx++)for(const dir of [-1,1])for(const rear of [false,true])for(const s of [-1000000,-1,0,17.4,125.632,398.18,731.75,1422.5,1603,2118.061,2399.993,2400,4e7]){
 for(const b of builds)update(b,s,idx,dir,rear)
 const old=builds[0].mesh.geometry,newG=builds[1].mesh.geometry
 for(const name of ['position','uv']){
   const a=old.attributes[name].array,b=newG.attributes[name].array
   assert.equal(Buffer.compare(Buffer.from(a.buffer,a.byteOffset,a.byteLength),Buffer.from(b.buffer,b.byteOffset,b.byteLength)),0)
 }
 for(const [d,x] of [[0,0],[43.86,-3],[204,1.3],[-13.73,2.77]]) {
   assert.deepEqual(builds[0].road.at(d,x,new Vector3()),builds[1].road.at(d,x,new Vector3()))
   samples++
 }
 n++
}
console.log('Byte identical XYZ + UV:',n,'frames;',samples,'world at() samples.')
function run(b,mode,rev=0){
  const count=750
  let dirty=0
  for(let i=0;i<5;i++){
    const idx=[0,5,8,9,10][i],dir=(i+rev)%2===0?-1:1,rear=(i+rev)%3===0,entry=690.49+41*i
    update(b,entry,idx,dir,rear)
    const attr=b.mesh.geometry.attributes.position
    const before=attr.version
    for(let k=0;k<count/5;k++){
       update(b,mode==='stationary'?entry:entry+(k+1)*.86,idx,dir,rear)
    }
    dirty+=(attr.version-before)*attr.array.byteLength
  }
  return dirty
}
for(const mode of ['moving','stationary']){
 const times=[[],[]],dirty=[]
 for(let rep=0;rep<19;rep++)for(const j of (rep%2===0?[0,1]:[1,0])){
    const t=performance.now(); dirty[j]=run(builds[j],mode,rep%2); const dur=performance.now()-t
    if(rep>=3) times[j].push(dur)
 }
 const nums=times.map(a=>a.sort((a,b)=>a-b)).map(a=>[a[Math.floor(a.length*.5)],a[Math.ceil(a.length*.95)-1]].map(n=>Number(n.toFixed(2))))
 console.log(mode, '750 updates + 5 route entries; 16 alternating batches per version, p50/p95 (ms)',nums,'position bytes marked dirty in 750 updates',dirty)
}
