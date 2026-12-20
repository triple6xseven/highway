import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {passSky} from '../src/touge-sky.js'
import {mountainSampler} from '../src/touge-track.js'
import {performance} from 'node:perf_hooks'
// Compare the complete sky updater with a clean baseline checkout.
if(!process.argv[2])throw Error('Usage: node tests/bench-mountain-sky-cadence.mjs BASELINE_CHECKOUT')
const {passSky:baseline}=await import(pathToFileURL(resolve(process.argv[2],'src/touge-sky.js')))
const poses=[],origin={position:new Vector3()}
for(let r=0;r<11;r++){
 const s=mountainSampler(r)
 for(let n=0;n<240;n++){
  const t=10+n*10
  const view=new PerspectiveCamera(55+.5*Math.cos(t),n%3===0?1195/552:896/414,.23,915)
  const yaw=s.heading(t)+(r%2?Math.PI:0)
  view.rotation.set(-.12-.07*Math.sin(t*.01),yaw,.07*Math.cos(t*.012),'YXZ')
  view.updateProjectionMatrix()
  poses.push({r,t,h:r%2?Math.PI:0,view})
 }
}
function setup(fn){
 const g=new Group(),u=fn(g,{rough:{value:null},clock:{value:0}})
 return {g,u}
}
const old=setup(baseline),next=setup(passSky)
const ranges=g=>g.children.map(m=>m.geometry.drawRange.start+':'+m.geometry.drawRange.count).join(',')
for(const p of poses){
 for(const a of [old,next])a.u(origin,p.h,p.t,p.view,p.r)
 assert.equal(ranges(old.g),ranges(next.g),'route '+p.r+' station '+p.t)
}
function run(a,repeat){let check=0;const start=performance.now();for(let n=0;n<repeat;n++)for(const p of poses){a.u(origin,p.h,p.t,p.view,p.r);check+=a.g.children[0].geometry.drawRange.start}return {time:performance.now()-start,check}}
for(let i=0;i<5;i++){run(old,4);run(next,4)}
const samples=[[],[]],diff=[]
for(let i=0;i<30;i++){
 const a=i%2?[next,old]:[old,next],x=run(a[0],8),y=run(a[1],8)
 if(x.check!==y.check)throw Error('checksum')
 const [b,c]=i%2?[y.time,x.time]:[x.time,y.time]
 samples[0].push(b);samples[1].push(c);diff.push(1-c/b)
}
const q=(xs,f)=>[...xs].sort((a,b)=>a-b)[Math.floor((xs.length-1)*f)]
console.log(JSON.stringify({poses:poses.length,drawsPerBatch:poses.length*8,medianMs:samples.map(a=>q(a,.5)),p95Ms:samples.map(a=>q(a,.95)),pairedMedianSaving:q(diff,.5),pairedWins:diff.filter(x=>x>0).length,pairs:diff.length}))
