// node tests/engine-cold-bench.mjs /path/to/clean/baseline/worktree
// Measures JS on the first cold vehicle tick only. No native wavetable
// construction, offline PCM, live radio, rendering, device FPS or phone timing.
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Radio} from '../src/audio.js'
import {profiles} from '../src/physics/profiles.js'

if(!process.argv[2])throw Error('Pass the baseline checkout as the first argument')
const {Radio:Baseline}=await import(pathToFileURL(resolve(process.argv[2],'src/audio.js')))
const car={v:42,rpm:5000,brake:0,steer:0,nitro:0,gear:2,boost:0}
const poses=[...profiles.map((_,variant)=>({...car,variant})),...[1,2,3].map(prototype=>({...car,prototype,variant:0}))]
const noop=()=>{}
function param(){return {setTargetAtTime:noop,setValueAtTime:noop,exponentialRampToValueAtTime:noop,cancelScheduledValues:noop}}
class MockAudio{
  currentTime=1;state='running';sampleRate=64;destination={};count=0
  createGain(){return {connect:noop,gain:param()}}
  createBiquadFilter(){return {connect:noop,frequency:param(),Q:{}}}
  createDelay(){return {connect:noop,delayTime:param()}}
  createOscillator(){return {connect:noop,start:noop,frequency:param(),setPeriodicWave:noop,detune:{}}}
  createBufferSource(){return {connect:noop,start:noop}}
  createBuffer(_,n){return {getChannelData:()=>new Float32Array(n)}}
  createPeriodicWave(r,i){this.count++;if(this.tables)this.tables.push(r,i);return {}}
}
globalThis.window={AudioContext:MockAudio}
function radio(Type){
  const r=new Type()
  r.set(false,true)
  r.unlock()
  assert.ok(r.g)
  return r
}
function tick(r,p,driving=true){
  r.ctx.currentTime+=.04
  r.tick(.04,p,0,driving,0,0,.4)
}
let coeffs=0
const old=radio(Baseline),fresh=radio(Radio)
for(const p of poses){
  old.ctx.tables=[];fresh.ctx.tables=[]
  tick(old,p);tick(fresh,p)
  assert.equal(fresh.ctx.tables.length,4)
  assert.deepEqual(fresh.ctx.tables,old.ctx.tables,'changed authored exhaust/intake spectrum')
  coeffs+=fresh.ctx.tables.reduce((n,a)=>n+a.length,0)
}
for(const r of [old,fresh]){
  const n=r.ctx.count
  tick(r,poses.at(-1))
  tick(r,poses[0],false)
  r.set(false,false)
  tick(r,poses[0])
  r.ctx.state='suspended'
  r.set(false,true)
  tick(r,poses[0])
  assert.equal(r.ctx.count,n,'warm, paused, muted, or suspended callback constructed an engine wave')
}
const distributions=[[],[]]
for(let rep=0;rep<140;rep++){
  for(const id of rep%2?[1,0]:[0,1]){
    const r=radio(id?Radio:Baseline)
    const before=r.ctx.count
    for(const p of poses){
      const start=performance.now();tick(r,p);const duration=performance.now()-start
      if(rep>=20)distributions[id].push(duration)
    }
    assert.equal(r.ctx.count-before,poses.length*2)
  }
}
function quantiles(samples){
  samples.sort((a,b)=>a-b)
  return Object.fromEntries([.50,.90,.95,.99].map(q=>['p'+(100*q),+samples[Math.floor(q*samples.length)].toFixed(4)]))
}
console.log(JSON.stringify({vehicles:poses.length,identicalCoefficients:coeffs,samplesPerVersion:distributions[0].length,
  baselineMs:quantiles(distributions[0]),candidateMs:quantiles(distributions[1])}))
