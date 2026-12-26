import test from 'node:test'
import assert from 'node:assert/strict'
import {Radio} from '../src/audio.js'

const retired=['iron-circuit','black-signal','ghost-port','sunset-relay','violet-coast','neon-horizon',
  'lunar-drive','afterhours-bay','drift-pulse','apex-current','redline-signal','midnight-boost','asphalt-velocity']
// A mock audio graph, not a second sound engine. Ensure radio clock routing,
// lookahead bounds and old classic/Afterglow track names remain compatible.
class Parameter{
  events=[]
  setValueAtTime(v,t){this.events.push([v,t])}
  setTargetAtTime(v,t,d){this.events.push([v,t,d])}
  exponentialRampToValueAtTime(v,t){this.events.push([v,t])}
  cancelScheduledValues(t){this.events=this.events.filter(e=>e[1]<t)}
}
class Audio{
  state='running';currentTime=0;sampleRate=64;nodes=0
  node(fields={}){this.nodes++;return {...fields,connect(){},start(){}}}
  createGain(){return this.node({gain:new Parameter()})}
  createBiquadFilter(){return this.node({frequency:new Parameter(),Q:{}})}
  createOscillator(){return this.node({frequency:new Parameter(),detune:{},setPeriodicWave(){}})}
  createDelay(){return this.node({delayTime:new Parameter()})}
  createStereoPanner(){return this.node({pan:{}})}
  createBufferSource(){return this.node()}
  createBuffer(){return {getChannelData:()=>new Float32Array(2*this.sampleRate)}}
  createPeriodicWave(){}
}
test('Classic and Afterglow retain their clocks and reuse one graph on soundtrack retunes',t=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'window')
  Object.defineProperty(globalThis,'window',{value:{AudioContext:Audio},configurable:true})
  t.after(()=>previous?Object.defineProperty(globalThis,'window',previous):Reflect.deleteProperty(globalThis,'window'))
  const r=new Radio();r.setMenuMusic(true);r.unlock()
  const nodes=r.ctx.nodes
  assert(nodes>0)
  for(const [id,bpm] of [['classic',100],['afterglow',126]]){
    const step=60/bpm/4
    r.setTrack(id,true)
    assert.equal(r.track,id)
    r.sequence(r.ctx.currentTime,.2,.3,0,0,2.4)
    assert(r.next<=r.ctx.currentTime+2.4+step)
    assert(r.step>0&&r.step<=Math.ceil(2.4/step)+1)
    assert.equal(r.ctx.nodes,nodes)
    r.ctx.currentTime+=.1
    r.setTrack(id==='classic'?'afterglow':'classic')
    assert.equal(r.step,0)
    assert(r.g.musicVoices.every(v=>v.pitch.events.every(e=>e[1]<r.ctx.currentTime)))
  }
  for(const id of [...retired,'__proto__','unknown']){
    r.setTrack(id)
    assert.equal(r.track,'classic','Retired score cannot be scheduled')
  }
  assert.equal(r.ctx.nodes,nodes)
})
