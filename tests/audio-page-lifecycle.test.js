import assert from 'node:assert/strict'
import test from 'node:test'
import {Radio} from '../src/audio.js'

class Param{
  events=[]
  setTargetAtTime(v,t){this.events.push([v,t])}
  setValueAtTime(v,t){this.events.push([v,t])}
  linearRampToValueAtTime(v,t){this.events.push([v,t])}
  exponentialRampToValueAtTime(v,t){this.events.push([v,t])}
  cancelScheduledValues(t){this.events=this.events.filter(([,at])=>at<t)}
}
class Context extends EventTarget{
  currentTime=1;state='running';sampleRate=64;destination={};resumes=[];suspends=[];closes=0;nodes=[]
  node(fields={}){
    const node={...fields,edges:[],stops:[],connect(target){this.edges.push(target);return target},
      disconnect(){this.edges=[]},start(){},stop(at){this.stops.push(at)}}
    this.nodes.push(node)
    return node
  }
  createGain(){return this.node({gain:new Param()})}
  createBiquadFilter(){return this.node({frequency:new Param(),Q:{}})}
  createOscillator(){return this.node({frequency:new Param(),detune:new Param(),setPeriodicWave(){}})}
  createDelay(){return this.node({delayTime:new Param()})}
  createStereoPanner(){return this.node({pan:new Param()})}
  createWaveShaper(){return this.node()}
  createBufferSource(){return this.node({playbackRate:new Param()})}
  createBuffer(){return {getChannelData:()=>new Float32Array(128),duration:2}}
  createPeriodicWave(){}
  suspend(){return new Promise(resolve=>this.suspends.push(()=>{this.state='suspended';resolve()}))}
  resume(){return new Promise(resolve=>this.resumes.push(()=>{this.state='running';resolve()}))}
  close(){this.closes++;this.state='closed';return Promise.resolve()}
}
const last=p=>p.events.at(-1)?.[0]??p.value
const future=(p,t)=>p.events.some(([v,at])=>v>0&&at>=t)
const car={variant:0,gear:2,v:42,rpm:5000,brake:0,steer:0,nitro:.5,boost:1}
const wait=async()=>{await Promise.resolve();await Promise.resolve()}

function audio(t){
  const win=Object.getOwnPropertyDescriptor(globalThis,'window'),doc=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'window',{configurable:true,value:{AudioContext:Context}})
  Object.defineProperty(globalThis,'document',{configurable:true,value:{hidden:false}})
  t.after(()=>{
    if(win)Object.defineProperty(globalThis,'window',win);else delete globalThis.window
    if(doc)Object.defineProperty(globalThis,'document',doc);else delete globalThis.document
  })
  const r=new Radio()
  r.unlock()
  return r
}

test('default minimize shuts the whole speaker and cancels pending score, rain and effects before WebKit suspends',t=>{
  const r=audio(t),{ctx,g}=r
  r.setTrack('afterglow')
  r.tick(1/60,car,0,true,.2,0,1)
  r.pass();r.crash();r.chord([43,55,59]);r.horn()
  assert(g.thunder({bolt:1,thunder:1,boltAge:.66,delay:.64,weight:1,direction:1}))
  const tails=ctx.nodes.filter(n=>n.stops.length)
  assert.equal(tails.length,9)
  assert(last(g.wind.volume)>0)
  assert(g.musicVoices.some(v=>future(v.volume,1)))
  assert(g.output.edges[0].edges[0]===g.speaker&&g.speaker.edges[0]===ctx.destination)
  r.setPageSound(false,false)
  assert.equal(ctx.state,'running','the browser has not resolved suspend yet')
  for(const param of [g.speaker.gain,g.radio.gain,g.effects.gain,g.wind.volume,g.ignite.volume,g.bell.volume,
    ...g.musicVoices.map(v=>v.volume)]){
    assert.equal(last(param),0)
    assert.equal(future(param,1),false)
  }
  assert(tails.every(n=>n.stops.length===2&&n.edges.length===0))
  const before=ctx.nodes.length
  r.tick(1/60,car,0,true,.2,0,1);r.chord([43,55]);r.horn();r.unlock(true)
  r.setPageSound(false,false)
  assert.equal(ctx.nodes.length,before)
  assert.equal(ctx.suspends.length,1,'visibilitychange and pagehide share one pending suspend')
})

test('only opt-in background music keeps the speaker open; visible audio returns on the same graph',t=>{
  const r=audio(t),{ctx,g}=r
  r.tick(1/60,car,0,true,0,0,1)
  r.setPageSound(true,false)
  r.setMenuMusic(true)
  r.sequence(ctx.currentTime,0,0,0,0,2)
  assert.equal(last(g.speaker.gain),1)
  assert(last(g.radio.gain)>0)
  assert.equal(last(g.effects.gain),0)
  assert.equal(last(g.wind.volume),0)
  assert.equal(ctx.suspends.length,0)
  r.setPageSound(true,true)
  ctx.currentTime++
  r.tick(1/60,car,0,true,0,0,1)
  assert(last(g.wind.volume)>0)
  assert.equal(last(g.effects.gain),1)
  assert.equal(r.g,g)
})

test('late gesture resume cannot reopen a re-hidden speaker; a real return can resume without reconstructing the audio graph',async t=>{
  const r=audio(t),{ctx,g}=r
  ctx.state='suspended'
  r.unlock(true)
  assert.equal(ctx.resumes.length,1)
  r.setPageSound(false,false)
  ctx.resumes.shift()()
  await wait()
  assert.equal(last(g.speaker.gain),0)
  assert.equal(ctx.suspends.length,1,'stale resume asks the now-running context to park again')
  r.setPageSound(true,true)
  ctx.suspends.shift()()
  await wait()
  assert.equal(ctx.resumes.length,1,'return observed while suspend was in flight reconciles')
  r.setPageSound(false,false)
  ctx.resumes.shift()()
  await wait()
  assert.equal(last(g.speaker.gain),0)
  assert.equal(ctx.suspends.length,1)
  r.close()
  assert.equal(ctx.closes,1)
  assert.equal(r.ctx,null)
  assert.equal(last(g.speaker.gain),0)
})

test('both local seats mute before their shared context suspends, and hidden resume cannot unmute them',t=>{
  audio(t)
  const split=Radio.splitEffects({},true),[left,right]=split.voices
  left.tick(1/60,car,0,true,0,0,1)
  right.tick(1/60,car,0,true,0,0,1)
  document.hidden=true
  split.suspend();split.resume()
  assert.equal(left.ctx,right.ctx)
  assert.equal(left.ctx.suspends.length,1)
  assert.deepEqual([left,right].map(v=>last(v.g.speaker.gain)),[0,0])
  document.hidden=false
  split.resume()
  assert.deepEqual([left,right].map(v=>last(v.g.speaker.gain)),[1,1])
})

test('a pending automatic resume does not swallow a trusted tap, nor queue every native event from the tap',async t=>{
  const r=audio(t),{ctx,g}=r
  ctx.state='suspended'
  r.unlock(true)
  for(let i=0;i<5;i++)r.unlock(true,true)
  assert.equal(ctx.resumes.length,2)
  r.setPageSound(false,false)
  ctx.resumes.shift()()
  ctx.resumes.shift()()
  await wait()
  assert.equal(ctx.suspends.length,1)
  assert.equal(last(g.speaker.gain),0)
})

test('a running transition not requested by the game cannot leave a hidden audio graph processing silently',async t=>{
  const r=audio(t),team=Radio.splitEffects({},true)
  t.after(()=>{r.close();team.close()})
  for(const [owner,hide,show] of [
    [r,()=>r.setPageSound(false,false),()=>r.setPageSound(true,false)],
    [team.voices[0],()=>team.suspend(),()=>team.resume()]
  ]){
    const ctx=owner.ctx
    hide()
    ctx.suspends.shift()()
    await wait()
    // Interruption and recovery belong to the OS, not a pending Radio.resume().
    ctx.state='interrupted'
    ctx.dispatchEvent(new Event('statechange'))
    assert.equal(ctx.suspends.length,0)
    ctx.state='running'
    ctx.dispatchEvent(new Event('statechange'))
    ctx.dispatchEvent(new Event('statechange'))
    assert.equal(ctx.suspends.length,1,'park once without another JS frame or visibility event')
    assert.equal(last(owner.g.speaker.gain),0)
    ctx.suspends.shift()()
    await wait()
    assert.equal(ctx.state,'suspended')
    assert.equal(ctx.resumes.length,0)
    show()
    ctx.state='running'
    ctx.dispatchEvent(new Event('statechange'))
    assert.equal(ctx.suspends.length,0,'visible / explicitly permitted output remains playable')
  }
})

test('hide clears continuous motor oscillators and gates before a paused visible return',t=>{
  const r=audio(t),{ctx,g}=r
  r.tick(1/60,car,0,true,0,0,1)
  const level=last(g.engine.volume)
  assert(level>0)
  assert(last(g.engineGate.gain)>0)
  r.setPageSound(false,false)
  // The audio clock can stop immediately after visibilitychange. A scheduled
  // fade is not a completed fade, so the sources must be silent at this time.
  for(const param of [g.engine.volume,g.motorSound.inlet.volume,g.engineGate.gain,g.motor.gain,g.boostGate.gain]){
    assert.equal(last(param),0)
    assert.equal(future(param,ctx.currentTime),false)
  }
  r.setPageSound(true,true)
  assert.equal(last(g.engine.volume),0,'opening the effects bus in the paused menu should not leak old revs')
  ctx.currentTime++
  r.tick(1/60,car,0,true,0,0,1)
  assert.equal(last(g.engine.volume),level,'unchanged RPM and load must rearm continuous sound')
})

test('active recovery motif follows pause/hide, Chimes zero, and Effects mute without audible tails',t=>{
  for(const kind of ['background','effects','chimes']){
    const r=audio(t),before=r.ctx.nodes.length
    const stop=r.recoveryChime()
    assert.equal(typeof stop,'function');assert.equal(r.transient.size,1)
    assert.equal(r.recoveryChime(),undefined);assert.equal(r.ctx.nodes.length,before+4)
    if(kind==='background')r.setPageSound(true,false)
    if(kind==='effects')r.set(false,false)
    if(kind==='chimes')r.setMix({signals:0})
    assert.equal(r.transient.size,0)
    assert(r.ctx.nodes.slice(before).every(n=>!n.edges.length))
    stop();assert.equal(r.transient.size,0)
  }
})

test('retiring split audio releases both effects owners once and ignores delivered work from the retired pair',async t=>{
  audio(t)
  const split=Radio.splitEffects({},true),[left,right]=split.voices
  const ctx=left.ctx,outputs=[left.g.speaker.gain,right.g.speaker.gain]
  left.chord([43,55]);right.horn()
  const transient=ctx.nodes.filter(n=>n.stops.length)
  assert.equal(transient.length,4)
  const ended=transient[0].onended
  ctx.state='interrupted'
  split.resume()
  assert.equal(ctx.resumes.length,1)
  split.close();split.close()
  assert.equal(ctx.closes,1,'owned context closes exactly once')
  assert.deepEqual(outputs.map(last),[0,0],'both output gates close before the native close settles')
  assert(transient.every(n=>n.stops.length===2&&n.edges.length===0))
  assert.deepEqual(split.voices.map(v=>[v.ctx,v.g,v.pageOutput,v.transient.size]),[[null,null,false,0],[null,null,false,0]])
  const count=ctx.nodes.length
  // A browser event or promise can already be queued when ownership ends.
  ended()
  ctx.resumes.shift()()
  await wait()
  split.suspend();split.resume();left.chord([46,58]);right.horn()
  assert.equal(ctx.nodes.length,count)
  assert.equal(ctx.resumes.length,0)
  assert.equal(ctx.suspends.length,0)
  assert.deepEqual(outputs.map(last),[0,0])
})
