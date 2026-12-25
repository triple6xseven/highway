// Fixed-frequency, nonmusical instrument-response measurements. No streams,
// recordings, media files, microphone, audible output or decoder. Native FFT
// windows on exactly the same synthetic PCM for control and candidate.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
const src=new URL('../src/radio-spectrum.js',import.meta.url)
const old=process.env.SPECTRUM_BASELINE_FILE
const load=async path=>'data:text/javascript;base64,'+(await readFile(path)).toString('base64')
const modules=[await load(src),old?await load(old):null]
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-dev-shm-usage','--mute-audio']})
try{
  const page=await browser.newPage({serviceWorkers:'block'}),unexpected=[]
  await page.route(/^https?:/,r=>{unexpected.push(r.request().url());return r.abort()})
  const result=await page.evaluate(async urls=>{
    const mod=await import(urls[0]),baseline=urls[1]?await import(urls[1]):null
    async function run(gain,rate){
      const seconds=7.6,frames=Math.ceil(rate*seconds),bins=[3,43,699]
      const ctx=new OfflineAudioContext(1,frames,rate),buf=ctx.createBuffer(1,frames,rate),pcm=buf.getChannelData(0)
      const events=[[.62,0],[1.04,2],[1.46,1],[1.97,0],[2.43,2],[2.92,1],[3.36,2],[3.87,0],[4.39,1],[4.89,0],[5.41,1],[5.95,2]]
      // Three unrelated stationary test carriers. Increase only one by +3 dB
      // for an 84ms measurement, with nonuniform times and no tempo estimate.
      for(let i=0;i<frames;i++){
        const t=i/rate;let sum=0
        for(let band=0;band<3;band++){
          let step=0
          for(const [at,k] of events){const age=t-at;if(k===band&&age>=0&&age<.084)step=Math.max(step,Math.min(1,age/.007,(.084-age)/.017))}
          sum+=[.23,.17,.13][band]*(1+.41254*step)*Math.sin(i*2*Math.PI*bins[band]/2048)
        }
        pcm[i]=sum*gain
        if(Math.abs(pcm[i])>=1)throw Error('Clipped test signal')
      }
      const node=ctx.createBufferSource();node.buffer=buf;node.connect(ctx.destination);node.start()
      const taps=[mod,...(baseline?[baseline]:[])].map(m=>{
        const meter=m.radioSpectrum(),stats={reads:0,buffer:null,mismatch:false}
        const clock={state:'running',sampleRate:rate,createAnalyser(){
          const a=ctx.createAnalyser(),get=a.getFloatFrequencyData.bind(a)
          a.getFloatFrequencyData=out=>{get(out);stats.reads++;if(stats.buffer&&stats.buffer!==out)stats.mismatch=true;stats.buffer=out}
          return a
        }}
        meter.sample(node,clock,0)
        return {meter,clock,stats}
      })
      const {bounds}=mod.spectrumLayout(rate,1024),idx=bins.map(bin=>{
        for(let i=0;i<16;i++)if(bin>=bounds[2*i]&&bin<bounds[2*i+1])return i
      })
      const checkpoints=Array.from({length:Math.floor((seconds-.01)*30)},(_,i)=>(i+1)/30).map(at=>({at,ready:ctx.suspend(at)}))
      const render=ctx.startRendering(),rows=[];let mismatch=0
      for(const {at,ready} of checkpoints){
        await ready
        const ff=taps.map(tap=>tap.meter.sample(node,tap.clock,at*1000))
        const f=ff[0]
        if(ff[1]){
          const g=ff[1]
          for(const key of ['bass','pulse','level','active'])if(f[key]!==g[key])mismatch++
          for(let k=0;k<16;k++)if(f.bands[k]!==g.bands[k])mismatch++
        }
        rows.push({t:ctx.currentTime,energy:idx.map(i=>f.bands[i]),accent:f.accents?idx.map(i=>f.accents[i]):null})
        await ctx.resume()
      }
      await render
      let minAccent=1,maxAccent=0,minEnergyDelta=1,maxEnergyDelta=0,maxLeak=0,maxFlat=0,maxDelay=0,matched=0
      for(const [at,k] of events){
        const before=rows.filter(r=>r.t<at&&r.t>at-.10).at(-1)
        const attack=rows.filter(r=>r.t>=at&&r.t<at+.113)
        const accent=Math.max(...attack.map(r=>r.accent[k]))
        const delta=Math.max(...attack.map(r=>r.energy[k]-before.energy[k]))
        const first=attack.find(r=>r.accent[k]>.20)
        if(first){matched++;maxDelay=Math.max(maxDelay,1000*(first.t-at))}
        minAccent=Math.min(minAccent,accent);maxAccent=Math.max(maxAccent,accent)
        minEnergyDelta=Math.min(minEnergyDelta,delta);maxEnergyDelta=Math.max(maxEnergyDelta,delta)
        for(const row of attack)for(let j=0;j<3;j++)if(j!==k)maxLeak=Math.max(maxLeak,row.accent[j])
      }
      for(const row of rows.filter(r=>r.t>.25&&r.t<.55||r.t>7))maxFlat=Math.max(maxFlat,...row.accent)
      const reads=taps.map(t=>t.stats.reads)
      if(taps.some(t=>t.stats.mismatch))throw Error('per-frame FFT allocation')
      for(const t of taps)t.meter.release()
      return {rate,gain,bands:idx,events:events.length,matched,maxDelay,minEnergyDelta,maxEnergyDelta,minAccent,maxAccent,maxLeak,maxFlat,mismatch,reads}
    }
    const rows=[]
    for(const [gain,rate] of [[1,48000],[.018,44100],[1,96000]])rows.push(await run(gain,rate))
    return rows
  },modules)
  console.log(JSON.stringify(result))
  for(const row of result){
    assert.equal(row.matched,row.events);assert(row.maxDelay<95)
    assert(row.minAccent>.35&&row.minAccent>row.maxEnergyDelta*(row.gain===1?8:3),'Small real changes remain distinct on both loud and quiet beds')
    assert(row.maxLeak<.08&&row.maxFlat<.015,'No unrelated animation on the other stationary carriers')
    assert.equal(row.mismatch,0,'Previous energy, bass beat and active state are unchanged')
    assert(row.reads.every(v=>v===row.reads[0]&&v<=229))
  }
  assert.deepEqual(unexpected,[])
}finally{await browser.close()}
