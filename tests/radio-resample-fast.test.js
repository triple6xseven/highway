import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'

const worker=readFileSync(new URL('../src/radio-worker.js',import.meta.url),'utf8')
// Independently evaluate the original cubic for sample offsets across frames
// and partial output blocks. The real worker's frame reader is replaced only
// with deterministic decoded PCM; its complete buffer/phase logic runs.
function reference(rates,outputRate,blocks){
  const left=new Float32Array(1155),right=new Float32Array(1155),rows=[]
  let phase=0,remaining=0,rate=0,frame=0
  const cubic=(a,i,t)=>a[i+1]+.5*t*((a[i+2]-a[i])+t*((2*a[i]-5*a[i+1]+4*a[i+2]-a[i+3])+t*(3*(a[i+1]-a[i+2])+a[i+3]-a[i])))
  const sample=(n,i)=>Math.sin((n*1152+i)*.047)*.52+Math.cos((n*1152+i)*.113)*.18
  for(let block=0;block<blocks;block++){
    const l=new Float32Array(16384),r=new Float32Array(16384)
    let written=0
    while(written<l.length){
      if(!remaining){
        rate=rates[frame%rates.length]
        remaining=frame%3===0?576:1152
        for(let i=0;i<remaining;i++){left[i+3]=sample(frame,i);right[i+3]=-sample(frame,i)*.37}
        frame++
      }
      const limit=remaining*outputRate
      while(phase<limit&&written<l.length){
        const i=Math.floor(phase/outputRate),t=(phase-i*outputRate)/outputRate
        l[written]=cubic(left,i,t);r[written]=cubic(right,i,t);written++;phase+=rate
      }
      if(phase>=limit){phase-=limit;left.copyWithin(0,remaining,remaining+3);right.copyWithin(0,remaining,remaining+3);remaining=0}
    }
    rows.push({l,r})
  }
  return rows
}
async function actual(rates,rate,blocks){
  const rows=[]
  const context=vm.createContext({self:{postMessage(row){rows.push(row)}},Float32Array,rates,rate})
  vm.runInContext(worker+`
    let frame=0; outputRate=rate;
    nextFrame=async()=>{
      sourceRate=rates[frame%rates.length];remaining=frame%3===0?576:1152;
      for(let i=0;i<remaining;i++){
        const k=frame*1152+i,v=Math.sin(k*.047)*.52+Math.cos(k*.113)*.18;
        left[i+3]=v;right[i+3]=-v*.37;
      }
      frame++;
    }`,context)
  for(let i=0;i<blocks;i++)await vm.runInContext('readBlock()',context)
  return rows
}
for(const [rates,out] of [[[44100],44100],[[48000],48000],[[44100],48000],[[48000],44100],[[44100,44100,48000,44100],44100],[[48000,44100,48000,48000],48000]]){
  test(`radio PCM preserves cubic result across ${rates.join('/')} → ${out} and output block seams`,async()=>{
    const old=reference(rates,out,4),next=await actual(rates,out,4)
    for(let i=0;i<old.length;i++)for(const ch of ['l','r']){
      assert.deepEqual(new Uint8Array(next[i][ch].buffer),new Uint8Array(old[i][ch].buffer))
    }
  })
}
