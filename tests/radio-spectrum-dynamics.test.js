import test from 'node:test'
import assert from 'node:assert/strict'
import {radioSpectrum,spectrumLayout} from '../src/radio-spectrum.js'

// Analysis-domain numerical fixtures only. No song, stream, decoder,
// captured audio or music synthesis. The same input dB values can be
// presented via unclipped float FFT or the legacy byte quantization.
const rate=48000,count=1024,hz=rate/(2*count)
const onsets=Array.from({length:18},(_,i)=>470+i*185)
function fixture(bytes=false,sampleRate=rate){
  const db=new Float32Array(count).fill(-105),meter=radioSpectrum()
  const buffers=new Set(),stats={reads:0,connects:0,releases:0}
  const node={frequencyBinCount:count,getByteFrequencyData(out){
    buffers.add(out);stats.reads++
    for(let i=0;i<count;i++)out[i]=Math.round(255*Math.max(0,Math.min(1,(db[i]-this.minDecibels)/(this.maxDecibels-this.minDecibels))))
  },disconnect(){}}
  if(!bytes)node.getFloatFrequencyData=out=>{buffers.add(out);stats.reads++;out.set(db)}
  const source={connect(){stats.connects++},disconnect(){stats.releases++}}
  const ctx={sampleRate,state:'running',createAnalyser(){return node}}
  return {db,meter,buffers,stats,node,sample:t=>meter.sample(source,ctx,t)}
}
function scene(db,t,type){
  db.fill(-105)
  const dense=type==='dense',quiet=type==='quiet'
  const bed=dense?-14:quiet?-62:type==='noise'?-86:-36
  const flutter=type==='noise'?2:.32
  if(type!=='treble'){
    for(let i=2;i<=8;i++)db[i]=bed-.5*(i%3)+flutter*Math.sin(t*.013+i*.7)
    for(let i=9;i<db.length;i++)db[i]=(dense?-35:quiet?-83:-95)-12*(i%7)/6+Math.sin(t*.012+i*.1)*.5
  }else{
    for(let i=700;i<900;i++)db[i]=-30+Math.sin(t*.02+i)*3
  }
  if(dense||quiet){
    let boost=0
    for(const time of onsets){const d=t-time;if(d>=0&&d<=86)boost=Math.max(boost,Math.min(1,d/7,(86-d)/32))}
    for(let i=2;i<=8;i++)db[i]+=boost*(dense?(i<5?4.8:2.5):(i<5?8:4.7))
    // Separate bright hats between kicks cannot invent a bass pulse.
    for(const time of onsets){const d=t-time-100;if(d>=0&&d<45)for(let i=380;i<600;i+=3)db[i]=dense?-16:-50}
  }
}
function clock(kind,total=4300){
  const frames=[]
  for(let i=0,t=0;t<=total;i++){
    frames.push(t)
    t+=kind==='jitter'?[14,17,11,24,16,18,42,12,16,14,33,8][i%12]:1000/kind
  }
  return frames
}
function detect(type,fps,bytes=false){
  const f=fixture(bytes),events=[],peaks=[];let prior=0
  const {frame}=f.meter,identity=frame.bands
  for(const t of clock(fps)){
    scene(f.db,t,type);const a=f.sample(t)
    assert.equal(a,frame);assert.equal(a.bands,identity)
    if(a.pulse>=.25&&a.pulse-prior>.08){events.push(t);peaks.push(a.pulse)}
    prior=a.pulse
  }
  const delays=[]
  if(type==='dense'||type==='quiet')for(const onset of onsets){
    const hits=events.filter(t=>t>=onset&&t-onset<=90)
    if(hits.length)delays.push(hits[0]-onset)
  }
  assert.equal(f.buffers.size,1,'one bounded FFT buffer is reused')
  assert.equal(f.stats.connects,1)
  assert.equal(f.node.smoothingTimeConstant,0,'only the display envelope is smoothed')
  const maxDelay=delays.length?Math.max(...delays):0
  return {type,fps,bytes,events:events.length,matched:delays.length,extras:events.length-delays.length,maxDelay,reads:f.stats.reads}
}

test('dense compressed and quiet synthetic kick onsets survive regular and jittered RAF timing',()=>{
  const results=[]
  for(const type of ['dense','quiet'])for(const fps of [30,60,120,'jitter']){
    const row=detect(type,fps)
    assert.equal(row.matched,onsets.length)
    assert.equal(row.extras,0)
    assert(row.maxDelay<=(fps==='jitter'?60:36))
    results.push(row)
  }
  // Old browsers without float reads retain real transients and a wider
  // byte headroom than the former clipped -18 dB cap.
  for(const type of ['dense','quiet']){
    const row=detect(type,30,true)
    assert.equal(row.matched,onsets.length);assert.equal(row.extras,0)
    results.push(row)
  }
  console.log('Synthetic FFT-domain onset proof:',JSON.stringify(results))
})
test('steady bass, floor noise and isolated treble cannot fabricate pulses',()=>{
  for(const type of ['steady','noise','treble'])for(const fps of [30,60,120,'jitter']){
    const row=detect(type,fps)
    assert.equal(row.events,0)
  }
  const f=fixture()
  // Sweep a fixed total-energy bass tone between two FFT bins. Spectral
  // redistribution alone is not a kick, though the corresponding bands move.
  for(let ms=0;ms<=4500;ms+=1000/30){
    const mix=.5+.46*Math.sin(ms*.03)
    f.db.fill(-105)
    f.db[3]=-29+10*Math.log10(mix);f.db[4]=-29+10*Math.log10(1-mix)
    assert.equal(f.sample(ms).pulse,0)
  }
})
test('a sparse tone at 16, 18 and 20kHz remains visible even over loud low/middle frequencies',()=>{
  for(const sampleRate of [44100,48000,96000])for(const frequency of [16000,18000,20000]){
    const f=fixture(false,sampleRate),bin=Math.round(frequency/(sampleRate/(2*count)))
    const {bounds}=spectrumLayout(sampleRate,count)
    let band=0
    while(!(bounds[2*band]<=bin&&bin<bounds[2*band+1]))band++
    for(let i=2;i<90;i++)f.db[i]=-20
    f.db[bin]=-15
    for(let n=0;n<30;n++)f.sample(n*1000/30)
    assert(f.meter.frame.bands[band]>.65)
    const bright=f.meter.frame.bands[band]
    f.db[bin]=-105
    for(let n=30;n<60;n++)f.sample(n*1000/30)
    assert(f.meter.frame.bands[band]<bright*.02,'isolated high-band response retires')
    assert.equal(f.meter.frame.pulse,0)
  }
})
test('quiet genuine high frequency energy is visible; below-floor silence and long gaps never emit a catch-up beat',()=>{
  const f=fixture()
  f.sample(0)
  f.db[Math.round(18000/hz)]=-55
  for(let n=1;n<40;n++)f.sample(n*1000/30)
  assert(f.meter.frame.bands[15]>.3&&f.meter.frame.active)
  f.db.fill(-105)
  for(let n=40;n<80;n++)f.sample(n*1000/30)
  assert.equal(f.meter.frame.active,false)
  f.db.fill(-13,2,9)
  const resumed=f.sample(3200)
  assert(resumed.active&&resumed.bass>0)
  assert.equal(resumed.pulse,0,'A suspended render must not invent a fresh onset.')
  f.db.fill(-105)
  f.sample(3234);f.sample(3268)
  f.db.fill(-13,2,9)
  assert(f.sample(3302).pulse>.9)
  f.meter.release()
  assert.equal(f.meter.frame.active,false)
  assert.equal(f.stats.releases,1)
})

test('the first complete native FFT window establishes a baseline, not a startup beat',()=>{
  const f=fixture()
  f.sample(0)
  f.db.fill(-30,2,9);assert.equal(f.sample(34).pulse,0)
  f.db.fill(-14,2,9);assert.equal(f.sample(68).pulse,0)
  assert.equal(f.sample(102).pulse,0)
  f.db.fill(-8,2,9);assert(f.sample(136).pulse>.5)
})
