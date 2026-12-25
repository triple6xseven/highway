// Real browser FFT qualification on non-musical synthetic test signals.
// No microphone, speaker, decoder, network stream or song. Offline Web
// Audio renders into memory, stopping at known analysis windows.
import assert from 'node:assert/strict'
import {readFile,mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url)),req=createRequire(import.meta.url)
const cache=await mkdtemp(join(tmpdir(),'radio-fft-'))
const baseline=process.env.SPECTRUM_BASELINE_FILE?
  'data:text/javascript;base64,'+(await readFile(process.env.SPECTRUM_BASELINE_FILE)).toString('base64'):null
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',appType:'custom',optimizeDeps:{noDiscovery:true,include:[]},server:{
  fs:{allow:[root,dirname(dirname(req.resolve('vite/package.json')))]},hmr:false,watch:null,host:'127.0.0.1',port:0}})
server.middlewares.use('/fft-fixture',(_req,res)=>{
  res.setHeader('content-type','text/html');res.end('<!doctype html><meta charset=utf-8><title>Non-musical FFT test</title>')
})
let browser
try{
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-dev-shm-usage']})
  const page=await browser.newPage({serviceWorkers:'block'}),unexpected=[],errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>{
    if(new URL(r.request().url()).origin===origin)return r.continue()
    unexpected.push(r.request().url());return r.abort()
  })
  await page.goto(origin+'/fft-fixture')
  const result=await page.evaluate(async baseline=>{
    async function run(module,type){
      const {radioSpectrum,spectrumLayout}=module
      const rate=48000,duration=3.55,frames=Math.ceil(rate*duration),step=1/30
      const offline=new OfflineAudioContext(1,frames,rate)
      const buffer=offline.createBuffer(1,frames,rate),data=buffer.getChannelData(0)
      const onsets=Array.from({length:12},(_,i)=>.46+i*.18)
      const f=bin=>bin*rate/2048,cycle=2*Math.PI/rate
      const quiet=type==='quiet'
      for(let i=0;i<frames;i++){
        const t=i/rate
        let hit=0
        for(const at of onsets){const age=t-at;if(age>=0&&age<.087)hit=Math.max(hit,Math.min(1,age/.007,(.087-age)/.03))}
        // A static low-frequency test carrier with measured dB steps.
        // Keep the digital waveform within [-1,1], with no clipped samples.
        const low=(quiet?.0015:.39)*(1+hit*.72)*Math.sin(i*cycle*f(3))
        const body=(quiet?.0005:.10)*Math.sin(i*cycle*f(6))
        const middle=(quiet?.00015:.035)*Math.sin(i*cycle*f(43))
        // A near-Nyquist tone, not an instrument or musical recording.
        // It begins after the impulses have ended and cannot create kicks.
        const gate=t>2.85&&t<3.42?Math.min(1,(t-2.85)/.015,(3.42-t)/.015):0
        data[i]=low+body+middle+gate*(quiet?.0025:.055)*Math.sin(i*cycle*f(853))
        if(Math.abs(data[i])>=1)throw Error('Clipped synthetic test')
      }
      const input=offline.createBufferSource()
      input.buffer=buffer;input.connect(offline.destination);input.start()
      let reads=0,analyser
      // Offline rendering is intentionally suspended between exact FFT
      // windows. Expose a running state to the passive meter only here;
      // its actual input/analyser nodes are native browser Web Audio.
      const clock={state:'running',sampleRate:rate,createAnalyser(){
        const a=analyser=offline.createAnalyser()
        for(const key of ['getFloatFrequencyData','getByteFrequencyData']){
          const original=a[key].bind(a);a[key]=out=>{reads++;original(out)}
        }
        return a
      }}
      const meter=radioSpectrum()
      meter.sample(input,clock,0)
      const checkpoints=[]
      for(let n=1;n*step<duration-.01;n++){
        const time=n*step
        checkpoints.push({time,promise:offline.suspend(time)})
      }
      const promise=offline.startRendering()
      const events=[],delays=[],peaks=[]
      let prior=0,treblePeak=0,trebleBefore=0,treblePulse=0,quietPulse=0
      const bin=853,{bounds}=spectrumLayout(rate,1024)
      let highBand=-1
      for(let i=0;i<16;i++)if(bin>=bounds[i*2]&&bin<bounds[i*2+1])highBand=i
      for(const {time,promise:ready} of checkpoints){
        await ready
        const elapsed=offline.currentTime
        const frame=meter.sample(input,clock,time*1000)
        if(frame.pulse>=.25&&frame.pulse-prior>.08){events.push(elapsed);peaks.push(frame.pulse)}
        if(elapsed>.25&&elapsed<.42)quietPulse=Math.max(quietPulse,frame.pulse)
        const high=highBand<0?frame.bands[15]:frame.bands[highBand]
        if(elapsed>2.73&&elapsed<2.82)trebleBefore=Math.max(trebleBefore,high)
        if(elapsed>2.99&&elapsed<3.37){
          treblePeak=Math.max(treblePeak,high)
          treblePulse=Math.max(treblePulse,frame.pulse)
        }
        prior=frame.pulse
        await offline.resume()
      }
      await promise;meter.release()
      for(const at of onsets){
        const hits=events.filter(t=>t>=at&&t-at<=.12)
        if(hits.length)delays.push((hits[0]-at)*1000)
      }
      delays.sort((a,b)=>a-b)
      return {type,rate,fft:analyser.fftSize,reads,onsets:onsets.length,events:events.map(t=>Math.round(t*1000)),matched:delays.length,
        extras:events.length-delays.length,delays,peak:Math.max(0,...peaks),highBand,trebleBefore,treblePeak,treblePulse,quietPulse}
    }
    const current=await import('/src/radio-spectrum.js')
    const rows=[]
    for(const type of ['dense','quiet'])rows.push(await run(current,type))
    const old=[]
    if(baseline){const previous=await import(baseline);for(const type of ['dense','quiet'])old.push(await run(previous,type))}
    return {rows,old}
  },baseline)
  assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[])
  console.log(JSON.stringify({browser:browser.version(),...result}))
  for(const row of result.rows){
    assert.equal(row.matched,row.onsets)
    assert.equal(row.extras,0)
    assert(row.delays.at(-1)<85)
    assert.equal(row.highBand,15)
    assert(row.treblePeak>Math.max(.35,row.trebleBefore+.25))
    assert(row.treblePulse<.02&&row.quietPulse<.02)
  }
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true,maxRetries:3,retryDelay:100})}
