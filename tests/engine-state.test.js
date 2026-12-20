import test from 'node:test'
import assert from 'node:assert/strict'
import {Radio} from '../src/audio.js'
import {profiles} from '../src/physics/profiles.js'

// Record scheduled audio-clock events (not samples). In particular a lift can
// schedule several delayed notes even though the next car has already started.
class Param {
  events=[]
  setTargetAtTime(v,t){this.events.push({v,t})}
  setValueAtTime(v,t){this.events.push({v,t})}
  exponentialRampToValueAtTime(v,t){this.events.push({v,t})}
  cancelScheduledValues(t){this.events=this.events.filter(e=>e.t<t)}
  cancelAndHoldAtTime(t){this.cancelScheduledValues(t)}
}
class Context {
  currentTime=0; state='running'; sampleRate=64; gains=[]; destination={}
  node(props={}){return {...props,edges:[],connect(target){this.edges.push(target);return target},start(){}}}
  createGain(){const gain=new Param();this.gains.push(gain);return this.node({gain})}
  createOscillator(){return this.node({frequency:new Param(),detune:new Param(),setPeriodicWave(w){this.wave=w}})}
  createBiquadFilter(){return this.node({frequency:new Param(),Q:new Param()})}
  createStereoPanner(){return this.node({pan:new Param()})}
  createDelay(){return this.node({delayTime:new Param()})}
  createBufferSource(){return this.node()}
  createBuffer(ch,length){return {getChannelData:()=>new Float32Array(length)}}
  // Short coefficients are enough to compare the same authored source across
  // contexts; the separate listening test audits spectral differences.
  createPeriodicWave(r,i){return [...r.subarray(1,8),...i.subarray(1,8)]}
  close(){this.state='closed';return Promise.resolve()}
}
function radio(t){
  const before=Object.getOwnPropertyDescriptor(globalThis,'window')
  Object.defineProperty(globalThis,'window',{value:{AudioContext:Context},configurable:true})
  t.after(()=>before?Object.defineProperty(globalThis,'window',before):delete globalThis.window)
  const r=new Radio()
  r.set(false,true)
  r.unlock()
  assert.ok(r.g)
  return r
}
const kaido=profiles.findIndex(p=>p.name==='Kaido'),veloce=profiles.findIndex(p=>p.name==='Veloce')
const car=(variant,boost=0,gear=3)=>({variant,boost,gear,rpm:6500,brake:0,v:42,steer:0,nitro:0})
const last=g=>g.events.at(-1)?.v
const pending=(g,t)=>g.events.some(e=>e.t>t&&e.v>0)
function play(r,mode,p,time){
  r.ctx.currentTime=time
  if(mode==='garage')r.preview(p)
  else r.tick(1/30,p,0,true)
}
function release(r,mode,p,time){
  r.ctx.currentTime=time
  if(mode==='garage')r.preview(null)
  else r.tick(0,p,0,false)
}

test('every showroom model has the same exhaust/intake in Garage, free ride and both independent split seats',t=>{
  const main=radio(t)
  const team=Radio.splitEffects({engine:79},true),[left,right]=team.voices
  t.after(()=>team.close())
  assert.notEqual(left.ctx,main.ctx)
  assert.equal(left.ctx,right.ctx)
  assert.notEqual(left.g.engine.node,right.g.engine.node)
  const leftOut=left.g.output.edges[0],rightOut=right.g.output.edges[0]
  assert.ok(leftOut.pan.value<0 && rightOut.pan.value>0)
  assert.equal(leftOut.edges[0],left.ctx.destination)
  assert.equal(rightOut.edges[0],right.ctx.destination)
  const waves=r=>[r.g.engine.node.wave,r.g.motorSound.inlet.node.wave]
  const all=profiles.map((_,variant)=>{
    play(main,'garage',car(variant),variant+.2)
    assert.equal(last(main.g.engineGate.gain),1)
    assert.equal(last(main.g.motor.gain),0)
    return waves(main)
  })
  release(main,'garage',null,profiles.length+.2)
  assert.equal(last(main.g.engineGate.gain),0)
  for(let i=0;i<profiles.length;i++){
    const j=profiles.length-i-1,when=profiles.length+i+1
    play(main,'drive',car(i),when)
    assert.deepEqual(waves(main),all[i])
    assert.equal(last(main.g.motor.gain),1)
    const other=waves(right)
    play(left,'drive',car(i),when)
    assert.deepEqual(waves(right),other,'left voice changed the untouched right seat')
    play(right,'drive',car(j),when)
    assert.deepEqual(waves(left),all[i])
    assert.deepEqual(waves(right),all[j])
    assert.equal(last(left.g.radio.gain),0)
    assert.equal(last(right.g.radio.gain),0)
  }
  team.close()
  assert.equal(left.ctx.state,'closed')
  assert.equal(main.ctx.state,'running')
})

for(const mode of ['garage','drive'])for(const action of ['change car','leave and return']){
  test(mode+' / '+action+' cancels the last turbo lift without blocking a legitimate new shift',t=>{
    const r=radio(t)
    for(let i=1;i<=9;i++)play(r,mode,car(kaido,1),i/10)
    play(r,mode,car(kaido,0),1) // delayed crack and second wastegate puff
    const resetAt=1.03,oldTails=r.ctx.gains.filter(p=>pending(p,resetAt))
    assert.ok(oldTails.length>=2,'fixture must arm the delayed release, not just idle')
    if(action==='change car')play(r,mode,car(veloce),resetAt)
    else release(r,mode,car(kaido),resetAt)
    assert.ok(oldTails.every(p=>!pending(p,resetAt)),'previous car has a positive gain attack still queued after reset')
    // True upshift only 100 ms after the old lift: a stale cooldown would reject it.
    play(r,mode,car(kaido,1,2),1.06)
    play(r,mode,car(kaido,1,3),1.10)
    assert.ok(oldTails.some(p=>p.events.some(e=>e.t>=1.10 && e.v>0)),'new drivetrain never retriggered')
  })
}
