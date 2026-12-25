import test from 'node:test'
import assert from 'node:assert/strict'
import {radioSpectrum,spectrumLayout} from '../src/radio-spectrum.js'

// Deterministic analysis inputs, never audio. A dense stationary bed can be
// nearly saturated in absolute display space yet carry subtle independent
// transients. That does not make level changes in the treble a kick drum.
const count=1024,step=1000/30,rate=48000,{bounds}=spectrumLayout(rate,count)
function fixture(bytes=false){
  const meter=radioSpectrum(),bins=new Float32Array(count).fill(-34)
  const buffers=new Set(),listeners=new Set(),stats={reads:0,connects:0,disconnects:0}
  const fft={frequencyBinCount:count,disconnect(){}}
  const get=out=>{
    buffers.add(out);stats.reads++
    if(bytes)for(let i=0;i<out.length;i++)out[i]=Math.round(255*Math.max(0,Math.min(1,(bins[i]-fft.minDecibels)/(fft.maxDecibels-fft.minDecibels))))
    else out.set(bins)
  }
  fft[bytes?'getByteFrequencyData':'getFloatFrequencyData']=get
  const ctx={sampleRate:rate,state:'running',createAnalyser:()=>fft,
    addEventListener:(type,fn)=>listeners.add(fn),removeEventListener:(type,fn)=>listeners.delete(fn)}
  const source={connect:()=>stats.connects++,disconnect:()=>stats.disconnects++}
  const read=(n,s=source)=>meter.sample(s,ctx,n*step)
  const put=(i,v)=>bins.fill(v,bounds[2*i],bounds[2*i+1])
  return {meter,bins,ctx,source,buffers,stats,read,put,listeners}
}
test('independent band articulation recovers narrow compressed changes on float and byte FFTs',()=>{
  for(const bytes of [false,true]){
    const f=fixture(bytes),identity=f.meter.frame.accents
    for(let i=0;i<9;i++)f.read(i)
    for(const [j,k] of [1,8,15].entries()){
      const start=10+j*35,pre=f.read(start).bands[k]
      f.put(k,-31.2)
      const frame=f.read(start+1)
      assert.equal(frame.accents,identity)
      assert(frame.accents[k]>.40&&frame.accents[k]<.8)
      for(let i=0;i<16;i++)if(i!==k)assert(frame.accents[i]<.001)
      assert(frame.bands[k]-pre<.08,'small absolute range on the same input')
      if(k>4)assert.equal(frame.pulse,0,'treble/mid articulation is not a bass onset')
      const peak=frame.accents[k]
      assert.equal(f.read(start+1.25).accents[k],peak,'no extra FFT/update between real samples')
      for(let i=start+2;i<start+22;i++)f.read(i)
      assert(frame.accents[k]<.002,'no repetitive beat invented on a plateau')
      f.put(k,-34)
      for(let i=start+22;i<=start+34;i++)f.read(i)
      assert(frame.accents[k]<.001,'a falling edge cannot create a new attack')
    }
    assert.equal(f.buffers.size,1);assert.equal(f.stats.connects,1)
  }
})
test('warmup, source switch, long gaps, suspension and release clear all musical articulation',()=>{
  const f=fixture(),{accents}=f.meter.frame
  for(let n=0;n<10;n++)f.read(n)
  f.put(7,-24);assert(f.read(10).accents[7]>.7)
  const fresh={connect(){},disconnect(){}}
  assert.equal(f.read(11,fresh).accents,accents);assert(accents.every(x=>x===0))
  f.put(7,-18)
  for(let n=12;n<16;n++){f.read(n,fresh);assert(accents.every(x=>x===0))}
  f.put(7,-12);assert(f.read(16,fresh).accents[7]>.65)
  f.put(7,-9);f.read(40,fresh)
  assert(accents.every(x=>x===0),'no suspended catch-up')
  f.put(7,-6);assert(f.read(41,fresh).accents[7]>.45)
  f.ctx.state='suspended';for(const notify of [...f.listeners])notify()
  assert(accents.every(x=>x===0));assert.equal(f.meter.frame.active,false)
  f.ctx.state='running';f.read(42,fresh);assert(accents.every(x=>x===0))
  f.meter.release();assert(accents.every(x=>x===0));assert.equal(f.meter.frame.active,false)
})
test('below-floor noise, tiny pedestal jitter and stopped audio have no visible accents',()=>{
  const f=fixture(),frame=f.meter.frame
  for(let n=0;n<60;n++){
    f.bins.fill(-89+5*Math.sin(n*.8));f.read(n)
    assert.equal(frame.active,false);assert(frame.accents.every(x=>x===0))
  }
  f.meter.release()
  for(let n=60;n<120;n++){
    f.bins.fill(-37+.18*Math.sin(n*.7));f.read(n)
    assert(frame.accents.every(x=>x===0))
  }
  assert(frame.active)
  f.bins.fill(-100);for(let n=120;n<170;n++)f.read(n)
  assert.equal(frame.active,false);assert(frame.accents.every(x=>x===0))
})
