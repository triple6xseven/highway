import test from 'node:test'
import assert from 'node:assert/strict'
import { Radio } from '../src/audio.js'

// Keep a history of calls, including future events which a track change
// must remove. No sound device is needed for these scheduler tests.
class Parameter {
  events = []
  setTargetAtTime(value,t,decay) { this.events.push({value,t,decay}) }
  setValueAtTime(value,t) { this.events.push({value,t}) }
  exponentialRampToValueAtTime(value,t) { this.events.push({value,t}) }
  cancelScheduledValues(time) { this.events = this.events.filter(e=>e.t<time) }
}

class Audio {
  currentTime = 0
  state = 'running'
  sampleRate = 64
  nodes = 0
  node(props) { this.nodes++; return {...props,connect(){},start(){}} }
  createGain() { return this.node({gain:new Parameter()}) }
  createBiquadFilter() { return this.node({frequency:new Parameter(),Q:{}}) }
  createOscillator() { return this.node({frequency:new Parameter(),detune:{},setPeriodicWave(){}}) }
  createDelay() { return this.node({delayTime:new Parameter()}) }
  createStereoPanner() { return this.node({pan:{}}) }
  createBufferSource() { return this.node() }
  createBuffer() { return {getChannelData:()=>new Float32Array(2*this.sampleRate)} }
  createPeriodicWave() {}
}

function player(t,track) {
  const prev = Object.getOwnPropertyDescriptor(globalThis,'window')
  Object.defineProperty(globalThis,'window',{value:{AudioContext:Audio},configurable:true})
  t.after(()=>{
    if(prev)Object.defineProperty(globalThis,'window',prev)
    else delete globalThis.window
  })
  const radio = new Radio()
  if(track)radio.setTrack(track)
  radio.unlock()
  assert.ok(radio.g)
  return radio
}

test('Background synth lookahead remains continuous when frames resume',t=>{
  for(const name of ['classic','afterglow']){
    const r=player(t,name)
    r.sequence(0)
    r.sequence(.12,0,0,0,0,2.4)
    assert(r.next>=2.52&&r.next<2.8)
    const {step,next}=r
    r.sequence(.18)
    assert.equal(r.next,next)
    assert.equal(r.step,step)
    r.sequence(1,0,0,0,0,2.4)
    assert(r.next>=3.4&&r.next<3.7)
  }
})

test('The boost range raises quiet radio and synth levels without changing 100 percent',async()=>{
  const {musicLevel}=await import('../src/audio.js')
  for(const [fm,gain] of [[true,.32],[false,.85]]){
    assert.equal(musicLevel(0,fm),0)
    assert.equal(musicLevel(100,fm),gain)
    assert.ok(musicLevel(200,fm)>gain*3)
    for(let i=1;i<=200;i++)assert.ok(musicLevel(i,fm)>musicLevel(i-1,fm))
  }
})

test('Each car and test ride has its own exhaust without adding a graph per vehicle',async t=>{
  const {profiles}=await import('../src/physics/profiles.js')
  const radio=player(t),ctx=radio.ctx,voices=new Set()
  const nodes=ctx.nodes
  ctx.createPeriodicWave=(real,imag)=>[...real.slice(1,21),...imag.slice(1,21)].join(',')
  radio.g.motorSound.engine.node.setPeriodicWave=wave=>voices.add(wave)
  for(let i=0;i<profiles.length+3;i++){
    const prototype=Math.max(0,i-profiles.length+1)
    radio.g.motorSound.play({...car,variant:prototype?0:i,prototype},i)
  }
  assert.equal(voices.size,profiles.length+3)
  assert.equal(ctx.nodes,nodes)
})

const car = {v:42,rpm:5000,brake:0,steer:0,nitro:1,variant:1}

test('Classic defaults to the opening 100 BPM pattern even during submerged nitro',t=>{
  const radio=player(t)
  const g=radio.g
  assert.equal(radio.track,'classic')
  assert.equal(g.dry.gain.value,.75)
  assert.equal(g.wet.gain.value,0)
  assert.equal(g.echo.delayTime.value,60/100/4*3)
  for(let i=0;i<30;i++){
    radio.ctx.currentTime=i/60
    radio.tick(1/60,car,0,true,1,1)
  }
  assert.equal(g.pads[0].volume.events[1].t,14*60/100/4)
  assert.deepEqual(g.classicKick.pitch.events.map(e=>e.value),[171,48,171,48])
  assert.ok(Math.abs(g.classicKick.pitch.events[2].t-.6)<1e-8)
  assert.equal(g.kick.volume.events.length,0)
  assert.equal(g.shimmer.volume.events.length,0)
  assert.equal(g.chime.volume.events.length,0)
  assert.ok(g.jet.volume.events.some(e=>e.value>0))
})

test('Afterglow retains its 126 BPM kick, underwater theme and Moonfall chime',t=>{
  const radio=player(t,'afterglow')
  const g=radio.g
  assert.equal(g.echo.delayTime.value,60/126/4*3)
  radio.tick(1/60,car,.4,true,1,1)
  assert.deepEqual(g.kick.pitch.events.map(e=>e.value),[171,52])
  assert.equal(g.classicKick.volume.events.length,0)
  assert.ok(g.shimmer.volume.events.some(e=>e.value>0))
  assert.ok(g.chime.volume.events.some(e=>e.value>0))
  assert.equal(g.dry.gain.value,0)
  assert.equal(g.wet.gain.value,1)
})

test('rapid track changes reuse all voices, release pending notes and keep motor automation bounded',t=>{
  const radio=player(t)
  const {ctx,g}=radio
  const nodes=ctx.nodes
  for(let i=0;i<240;i++){
    ctx.currentTime=i/60
    radio.tick(1/60,car,.5,true,1,1)
    const activeStep=radio.step
    radio.setTrack(radio.track)
    assert.equal(radio.step,activeStep)
    radio.setTrack(i%2?'classic':'afterglow')
    for(const v of g.musicVoices){
      assert.equal(v.volume.events.at(-1).value,0)
      assert.ok(v.pitch.events.every(e=>e.t<=ctx.currentTime))
    }
    radio.unlock()
  }
  assert.equal(radio.ctx,ctx)
  assert.equal(ctx.nodes,nodes)
  assert.equal(g.engine.pitch.events.length,1)
  assert.equal(g.jet.volume.events.length,1)
  assert.equal(g.water.frequency.events.length,1)
  radio.tick(0,car,0,false)
  ctx.currentTime=3600
  radio.tick(1/60,{...car,rpm:6100},0,true)
  assert.equal(g.engine.pitch.events.length,2)
  assert.ok(radio.step<=3)
  assert.ok(radio.next>3600)
})

test('Garage revs share a bounded engine graph, respect mute and leave no sound after closing',t=>{
  const radio=player(t)
  const {ctx,g}=radio
  const nodes=ctx.nodes
  radio.setMix({engine:53})
  for (let n=0;n<40;n++) {
    ctx.currentTime+=.1
    radio.preview({...car,variant:n%5,boost:1,rpm:3000+n*100})
    assert.equal(g.engineGate.gain.events.at(-1).value,1)
    assert.equal(g.buses.engine.gain.events.at(-1).value,.53)
    assert.equal(g.radio.gain.events.at(-1).value,0)
    assert.equal(g.motor.gain.events.at(-1).value,0)
  }
  assert.equal(ctx.nodes,nodes)
  assert.equal(g.engine.pitch.events.at(-1).value,6900/120)
  radio.set(false,false)
  assert.equal(g.effects.gain.events.at(-1).value,0)
  radio.preview(null)
  assert.equal(g.engineGate.gain.events.at(-1).value,0)
})

test('road-car induction follows the pedal on the audio clock with no steady-state retriggers',t=>{
  for(const hz of [30,120]){
    const radio=player(t),motor=radio.g.motorSound
    const {volume:exhaust}=motor.engine,{volume:inlet}=motor.inlet
    const p={...car,variant:0,nitro:0,gear:2,shift:0,boost:.4}
    const nodes=radio.ctx.nodes
    const hold=(start,end)=>{
      for(let f=start*hz;f<end*hz;f++)motor.play(p,f/hz)
    }
    hold(0,2)
    assert.equal(inlet.events.length,1)
    assert.equal(exhaust.events.length,1)
    const cruise=inlet.events[0]
    assert.ok(cruise.value>0)
    assert.ok(cruise.decay>exhaust.events[0].decay)
    p.boost=1
    hold(2,4)
    assert.equal(inlet.events.length,2)
    assert.ok(inlet.events[1].value>cruise.value*1.6)
    p.shift=.14
    hold(4,5)
    assert.equal(inlet.events.length,3)
    assert.ok(inlet.events[2].value<inlet.events[1].value)
    assert.ok(inlet.events[2].decay<cruise.decay)
    p.shift=0
    p.boost=0
    p.rpm=900
    hold(5,6)
    assert.ok(exhaust.events.at(-1).value>0)
    assert.equal(radio.ctx.nodes,nodes)
  }
})

test('Nitro adds a soft rising cue and holds a warm jet without frame-by-frame retriggers',t=>{
  for(const adrenaline of [false,true]){
    const radio=player(t),{ctx,g}=radio
    const base={...car,v:76,nitro:0,adrenaline}
    const tick=(time,nitro,driving=true)=>{ctx.currentTime=time;radio.tick(1/60,{...base,nitro},0,driving)}
    tick(.8,0)
    const wind=g.wind.pitch.events.at(-1).value
    tick(1,1)
    const {ignite,jet,spool}=g
    const [rise,end]=ignite.pitch.events
    const [swell,fade]=ignite.volume.events
    assert.ok(rise.value<130&&end.value>rise.value&&end.t-rise.t<.15)
    assert.ok(swell.value>.08&&swell.value<.19&&swell.decay>.005)
    assert.equal(fade.value,0)
    assert.ok(fade.t-swell.t>.016&&fade.decay<.11)
    assert.ok(jet.pitch.events.at(-1).value<1600)
    assert.ok(g.wind.pitch.events.at(-1).value-wind<=260)
    for(let i=1;i<=200;i++)tick(1+i/30,1)
    assert.equal(ignite.pitch.events.length,2,'one ignition over a held boost')
    assert.equal(jet.volume.events.length,2,'zero then held jet; no new automation each tick')
    assert.equal(spool.volume.events.length,2)
    tick(8,0)
    assert.equal(jet.volume.events.at(-1).value,0)
    assert.equal(spool.volume.events.at(-1).value,0)
    tick(8.04,1)
    assert.equal(ignite.pitch.events.length,4,'another deliberate press has an ignition')
  }
})

test('Pausing or muting releases nitro tails without replaying ignition on resume',t=>{
  const r=player(t),{ctx,g}=r
  r.set(false,true)
  const tick=(time,nitro,driving=true)=>{ctx.currentTime=time;r.tick(1/60,{...car,nitro},0,driving)}
  tick(1,1)
  const cue=()=>g.ignite.pitch.events.length
  assert.equal(cue(),2)
  tick(1.012,.72,false) // pause while the old envelope still has a scheduled event
  assert.equal(g.ignite.volume.events.at(-1).value,0)
  assert.ok(g.ignite.volume.events.every(e=>e.t<=1.012))
  assert.equal(g.jet.volume.events.at(-1).value,0)
  assert.equal(g.motor.gain.events.at(-1).value,0)
  tick(1.045,.64)
  assert.equal(cue(),2,'resume did not create an ignition from frozen input')
  tick(1.08,0)
  tick(1.12,1)
  assert.equal(cue(),4)
  r.set(false,false)
  assert.equal(g.effects.gain.events.at(-1).value,0)
  assert.equal(g.spool.volume.events.at(-1).value,0)
  tick(1.2,0)
  tick(1.25,1)
  assert.equal(cue(),4,'pressing while muted does not queue a sound')
  ctx.currentTime=1.3
  r.set(false,true)
  tick(1.31,1)
  assert.equal(cue(),4,'unmuting a held boost does not synthesize another ignition')
  assert.ok(g.jet.volume.events.at(-1).value>0)
  tick(1.35,0)
  tick(1.39,1)
  assert.equal(cue(),6)
})

test('Local split boost stays with its own seat and keeps the configured sound mix',t=>{
  player(t) // install the mock AudioContext
  const {voices:[left,right]}=Radio.splitEffects({boost:47},true)
  assert.equal(left.ctx,right.ctx)
  const ctx=left.ctx
  const tick=(radio,time,nitro)=>{ctx.currentTime=time;radio.tick(1/60,{...car,nitro},0,true)}
  tick(left,1,1)
  tick(right,1,0)
  assert.equal(left.g.buses.boost.gain.events.at(-1).value,.47)
  assert.equal(right.g.buses.boost.gain.events.at(-1).value,.47)
  assert.equal(left.g.ignite.pitch.events.length,2)
  assert.equal(right.g.ignite.pitch.events.length,0)
  assert.equal(right.g.jet.volume.events.at(-1).value,0)
  tick(right,1.08,1)
  assert.equal(left.g.ignite.pitch.events.length,2)
  assert.equal(right.g.ignite.pitch.events.length,2)
  ctx.currentTime=1.12
  left.tick(0,car,0,false)
  assert.equal(left.g.jet.volume.events.at(-1).value,0)
  assert.ok(right.g.jet.volume.events.at(-1).value>0)
})

test('only explicit garage Nitro drives the isolated boost audio gate',t=>{
  const radio=player(t),{ctx,g}=radio
  const nodes=ctx.nodes
  radio.setMix({engine:53,boost:37})
  ctx.currentTime=.1
  radio.preview({...car,boost:1,nitro:.35}) // existing neutral-rev exhaust pop
  assert.equal(g.engineGate.gain.events.at(-1).value,1)
  assert.equal(g.boostGate.gain.events.at(-1).value,0)
  assert.ok(!g.jet.volume.events.some(e=>e.value>0))
  const demo={...car,boost:1,nitro:.8,nitroDemo:true}
  ctx.currentTime=.2
  radio.preview(demo)
  assert.equal(g.engineGate.gain.events.at(-1).value,1)
  assert.equal(g.boostGate.gain.events.at(-1).value,1)
  assert.equal(g.buses.boost.gain.events.at(-1).value,.37)
  assert.equal(g.motor.gain.events.at(-1).value,0,'road and tyre layers stay off')
  assert.ok(g.jet.volume.events.at(-1).value>0)
  assert.ok(g.ignite.volume.events.some(e=>e.value>0))
  ctx.currentTime=.21
  radio.preview(null)
  assert.equal(g.boostGate.gain.events.at(-1).value,0)
  assert.equal(g.engineGate.gain.events.at(-1).value,0)
  assert.equal(g.jet.volume.events.at(-1).value,0)
  assert.ok(g.ignite.volume.events.every(e=>e.t<=ctx.currentTime))
  radio.set(false,false)
  const shots=g.ignite.volume.events.length
  ctx.currentTime=.4
  radio.preview(demo)
  assert.equal(g.effects.gain.events.at(-1).value,0)
  assert.equal(g.ignite.volume.events.length,shots)
  radio.preview(null)
  radio.set(false,true)
  ctx.currentTime=1
  radio.tick(1/60,car,0,true)
  assert.equal(g.boostGate.gain.events.at(-1).value,1)
  assert.ok(g.jet.volume.events.at(-1).value>0)
  assert.equal(ctx.nodes,nodes)
})

test('an airborne or inverted car can keep revving but does not squeal its tyres',t=>{
  const r=player(t),a={...car,gear:2,handbrake:0,slip:.55}
  const tick=()=>{r.ctx.currentTime+=.04;r.tick(.04,a,0,true);return r.g.tyres.volume.events.at(-1).value}
  assert(tick()>.09,'grounded sliding wheels must be audible')
  a.airborne=true;assert.equal(tick(),0)
  a.airborne=false;a.tumbleRoll=Math.PI;a.dynamics={frontLoad:0,rearLoad:0};assert.equal(tick(),0)
  assert(r.g.engine.volume.events.at(-1).value>0,'engine is separate from the tyre layer')
  a.tumbleRoll=0;a.dynamics.frontLoad=3500;assert(tick()>.09,'tyre sound returns on contact')
})
