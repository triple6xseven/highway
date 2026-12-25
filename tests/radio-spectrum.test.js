import test from 'node:test'
import assert from 'node:assert/strict'
import {radioSpectrum,spectrumLayout,spectrumBands} from '../src/radio-spectrum.js'

// No audio files, signal generation, AudioContext or stream requests.
// Only deterministic analyser bin values and graph ownership mocks.
function fixture(rate=48000){
  const bins=new Uint8Array(1024),listeners=new Set(),speaker={}
  const stats={creates:0,reads:0,connections:0,releases:0,outputDisconnects:0,fail:false}
  const source={edges:new Set([speaker]),connect(node){stats.connections++;this.edges.add(node)},
    disconnect(node){assert(node,'Never disconnect the primary music output');assert(this.edges.delete(node));stats.releases++}}
  const ctx={sampleRate:rate,state:'running',createAnalyser(){
    stats.creates++
    return {frequencyBinCount:bins.length,getByteFrequencyData(out){
      stats.reads++;if(stats.fail)throw Error('interrupted');out.set(bins)
    },disconnect(){stats.outputDisconnects++}}
  },addEventListener(type,fn){assert.equal(type,'statechange');listeners.add(fn)},
  removeEventListener(type,fn){listeners.delete(fn)}}
  const state=next=>{ctx.state=next;for(const listener of [...listeners])listener()}
  const meter=radioSpectrum(),sample=now=>meter.sample(source,ctx,now)
  return {bins,stats,source,speaker,ctx,listeners,state,meter,sample}
}

test('sixteen deterministic log bands respect actual desktop and phone sample rates',()=>{
  assert.equal(spectrumBands,16)
  for(const rate of [8000,22050,44100,48000,96000]){
    const {bounds,bassLow,bassHigh}=spectrumLayout(rate,1024)
    assert.equal(bounds.length,32)
    let prior=1
    for(let i=0;i<32;i+=2){
      const a=bounds[i],b=bounds[i+1]
      assert(a===prior&&a>=1&&a<b&&b<=1024)
      prior=b
    }
    assert.equal(prior,1024,'every non-DC bin through Nyquist is covered once')
    assert(bassLow>=1&&bassHigh>bassLow&&bassHigh<=1024)
  }
})
test('passive analysis is lazy, throttled and reuses a compact frame across 120Hz renders',()=>{
  const f=fixture(),{frame}=f.meter
  assert.equal(f.stats.creates,0)
  assert.equal(frame.active,false)
  const exact=frame.bands
  for(let i=0;i<=1200;i++){
    const got=f.sample(i*(1000/120))
    assert.equal(got,frame)
    assert.equal(got.bands,exact)
  }
  assert(f.stats.reads<=301,'No more than 30Hz across ten seconds')
  assert(f.stats.reads>=300)
  assert.equal(f.stats.creates,1)
  assert.equal(f.source.edges.size,2)
  assert.equal(f.listeners.size,1)
  assert.equal(frame.active,false)
  f.meter.release()
  assert.deepEqual([...f.source.edges],[f.speaker])
  assert.equal(f.stats.releases,1)
  assert.equal(f.stats.outputDisconnects,1)
  assert.equal(f.listeners.size,0)
  assert.equal(f.meter.release(),frame)
  assert.equal(f.stats.releases,1)
})
test('actual bass-bin transients create pulses; constant energy, treble and silence cannot invent one',()=>{
  const f=fixture(),{frame}=f.meter
  f.sample(0);f.sample(40);f.sample(80)
  const {bassLow,bassHigh}=spectrumLayout(48000,1024)
  f.bins.fill(255,bassLow,bassHigh)
  f.sample(120)
  assert(frame.bass>.6&&frame.pulse>.9&&frame.active)
  for(let n=4;n<28;n++)f.sample(n*40)
  assert(frame.bass>.95)
  assert(frame.pulse<.001,'Steady bass produces no repeating beat')
  f.bins.fill(0)
  for(let n=28;n<53;n++)f.sample(n*40)
  assert.equal(frame.active,false)
  assert.equal(frame.pulse,0)
  assert(frame.bands.every(x=>x===0))
  const {bounds}=spectrumLayout(48000,1024)
  f.bins.fill(220,bounds[30],bounds[31])
  f.sample(2120)
  assert(frame.bands[15]>.4)
  assert.equal(frame.bass,0)
  assert.equal(frame.pulse,0)
  // Very low values are detector floor, not animated energy.
  f.meter.release();f.bins.fill(20);f.sample(2160)
  assert.equal(frame.active,false)
})
test('suspension, source replacement, read errors and repeated release leave the music path intact',()=>{
  const f=fixture()
  f.sample(0)
  f.bins.fill(220)
  f.sample(42)
  assert(f.meter.frame.active)
  f.state('suspended')
  assert.equal(f.meter.frame.active,false)
  assert.deepEqual([...f.source.edges],[f.speaker])
  f.sample(100)
  assert.equal(f.stats.creates,1)
  f.state('running')
  f.sample(120)
  assert.equal(f.stats.creates,2)
  f.stats.fail=true;f.sample(160)
  assert.equal(f.meter.frame.active,false)
  for(let n=5;n<100;n++)f.sample(40*n)
  assert.equal(f.stats.creates,2,'A failing optional analyser cannot be recreated each frame')
  f.stats.fail=false;f.meter.release()
  f.sample(4200)
  assert.equal(f.stats.creates,3)
  assert.equal(f.source.edges.size,2)
  let newRelease=0
  const another={connect(){},disconnect(){newRelease++}}
  f.meter.sample(another,f.ctx,4240)
  assert.equal(f.stats.creates,4)
  assert.deepEqual([...f.source.edges],[f.speaker])
  f.meter.release()
  assert.equal(newRelease,1)
  assert.equal(f.listeners.size,0)
})
test('30Hz target keeps every battery-saver frame responsive without FFT read bursts',()=>{
  for(const fps of [30,60,120]){
    const f=fixture()
    let last=-Infinity
    for(let i=0;i<=fps*10;i++){
      const now=i*1000/fps,before=f.stats.reads
      f.sample(now)
      if(f.stats.reads!==before){
        assert(now-last>=1000/30-.02,'Never burst above 30 Hz')
        if(Number.isFinite(last))assert(now-last<=1000/30+.02,'No alternating 67ms holes on steady render rates')
        last=now
      }
    }
    assert(f.stats.reads>=300&&f.stats.reads<=301,`${fps}fps: ${f.stats.reads} samples in 10 seconds`)
    f.meter.release()
  }
})
