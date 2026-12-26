import test from 'node:test'
import assert from 'node:assert/strict'
import {nightCircuitTrackIds,nightCircuitStepLength,nightCircuitLoopSteps,playNightCircuit} from '../src/night-circuit-score.js'
import {Radio} from '../src/audio.js'

function instrument(events,name){
  const pitch={
    setValueAtTime(value,t){events.push([name,'pitch',value,t])},
    exponentialRampToValueAtTime(value,t){events.push([name,'slide',value,t])}
  }
  const volume={setTargetAtTime(value,t,decay){events.push([name,'volume',value,t,decay])}}
  return {pitch,volume}
}
function score(track){
  const events=[],g={pads:Array.from({length:4},(_,i)=>instrument(events,'pad'+i))}
  for(const name of ['bass','lead','shimmer','chime','kick','classicKick','snare','hat'])g[name]=instrument(events,name)
  const envelope=(param,t,peak,decay,attack=.008)=>{
    param.setTargetAtTime(peak,t,attack/3)
    param.setTargetAtTime(0,t+attack,decay)
  }
  const bars=[]
  for(let i=0;i<nightCircuitLoopSteps;i++){
    const start=events.length
    playNightCircuit(g,track,i,i*nightCircuitStepLength[track],.3,.5,envelope)
    assert(events.length-start<85,'bounded events per step')
    if(i%16===15)bars.push(events.length)
  }
  return {events,bars}
}

test('each 48-bar original station has its own tempo, instrumentation, rhythm and evolving form',()=>{
  assert.deepEqual(nightCircuitTrackIds,['iron-circuit','black-signal','ghost-port',
    'sunset-relay','violet-coast','neon-horizon','lunar-drive','afterhours-bay',
    'drift-pulse','apex-current','redline-signal','midnight-boost','asphalt-velocity'])
  assert.deepEqual(nightCircuitTrackIds.map(id=>Math.round(15/nightCircuitStepLength[id])),[136,108,148,96,84,112,78,102,132,124,154,142,166])
  const signatures=[],pitches=[],rhythms=[],forms=[]
  for(const track of nightCircuitTrackIds){
    const a=score(track),b=score(track)
    assert.deepEqual(a.events,b.events,'deterministic native score')
    assert(a.events.length>1500&&a.events.length<28000,`${track}: ${a.events.length} events`)
    assert.equal(a.bars.length,48)
    const perBar=a.bars.map((n,i)=>n-(a.bars[i-1]??0))
    assert(new Set(perBar).size>=8,'not a one-bar repeating beat')
    const voices=new Set()
    for(const [name,type,value,t,decay] of a.events){
      voices.add(name)
      assert([value,t].every(Number.isFinite)&&value>=0&&t>=0)
      if(type==='pitch'||type==='slide')assert(value>=27&&value<4000)
      else assert(value<=.5&&decay>0&&decay<.6)
    }
    assert.equal(voices.size,12,'all original fixed voices are available')
    signatures.push(a.events.filter(e=>e[0]==='classicKick'&&e[1]==='pitch').slice(0,40).map(e=>[e[2],e[3]]))
    // Normalize timing and pitch to compare score content, not merely tempo.
    const step=nightCircuitStepLength[track]
    pitches.push(a.events.filter(e=>e[0]==='lead'&&e[1]==='pitch').map(e=>Math.round(12*Math.log2(e[2]/440))))
    const kickSteps=a.events.filter(e=>e[0]==='classicKick'&&e[1]==='pitch').map(e=>Math.round(e[3]/step))
    rhythms.push(kickSteps)
    forms.push(perBar)
    console.log(track, 'duration seconds', (nightCircuitStepLength[track]*nightCircuitLoopSteps).toFixed(2), 'events',a.events.length)
  }
  for(let i=0;i<signatures.length;i++)for(let j=i+1;j<signatures.length;j++){
    for(const pair of [signatures,pitches,rhythms,forms])assert.notDeepEqual(pair[i],pair[j])
  }
})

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
test('all stations reuse the same graph, cancel lookahead on switching and cap the background queue',t=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'window')
  Object.defineProperty(globalThis,'window',{value:{AudioContext:Audio},configurable:true})
  t.after(()=>previous?Object.defineProperty(globalThis,'window',previous):Reflect.deleteProperty(globalThis,'window'))
  const r=new Radio();r.setMenuMusic(true);r.unlock()
  const nodes=r.ctx.nodes
  assert(nodes>0)
  for(const id of nightCircuitTrackIds){
    r.setTrack(id)
    assert.equal(r.track,id)
    r.sequence(r.ctx.currentTime,.2,.3,0,0,1e9)
    assert(r.next<=r.ctx.currentTime+2.4+nightCircuitStepLength[id])
    assert(r.step<=Math.ceil(2.4/nightCircuitStepLength[id])+1)
    assert.equal(r.ctx.nodes,nodes)
    r.ctx.currentTime+=.1
    r.setTrack('classic')
    assert.equal(r.track,'classic')
    assert.equal(r.step,0)
    assert(r.g.musicVoices.every(v=>v.pitch.events.every(e=>e[1]<r.ctx.currentTime)))
  }
  r.setTrack('afterglow');assert.equal(r.track,'afterglow')
  r.setTrack('__proto__');assert.equal(r.track,'classic')
  assert.equal(r.ctx.nodes,nodes)
})
