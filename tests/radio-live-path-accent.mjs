// Local instrument signal only, no music and no external network. The real
// media-element or PCM/wasm path feeds the same production spectrum and
// scene uniform contract. The worklet clocks actual post-fader PCM, not
// fetch/decoder arrival, independently of the visual analyser.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,rm,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url)),cache=await mkdtemp(join(tmpdir(),'radio-live-path-'))
const rate=44100,pulses=[90,900,6200,90,900,6200]
const raw=Buffer.alloc(rate*13*2)
for(let t=0;t<pulses.length;t++){
  const start=Math.round((1.25+t*.91)*rate),length=Math.round(.145*rate),freq=pulses[t]
  for(let i=0;i<length;i++){
    const ramp=Math.min(1,i/(.004*rate),(length-i)/(.004*rate))
    raw.writeInt16LE(Math.round(10000*ramp*Math.sin(2*Math.PI*freq*i/rate)),2*(start+i))
  }
}
const mp3=execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','s16le','-ar',String(rate),'-ac','1','-i','pipe:0','-ac','2','-c:a','libmp3lame','-b:a','128k','-write_xing','0','-id3v2_version','0','-f','mp3','pipe:1'],{input:raw})
const fixture='/__fixture.mp3',worklet='/__onset.js'
const observer=`
class Measure extends AudioWorkletProcessor {
  constructor(){super();this.loud=false;this.quiet=0}
  process(inputs){
    const block=inputs[0]?.[0];if(!block)return true
    let peak=0;for(let i=0;i<block.length;i++)peak=Math.max(peak,Math.abs(block[i]))
    if(peak>.007){if(!this.loud){let i=0;while(i<block.length&&Math.abs(block[i])<.007)i++;this.port.postMessage((currentFrame+i)/sampleRate);this.loud=true}this.quiet=0}
    else if(this.loud){this.quiet+=block.length;if(this.quiet>sampleRate*.075)this.loud=false}
    return true
  }
}
registerProcessor('measure-onset',Measure)
`
const html=`<!doctype html><meta charset=utf-8>
<button id="radioGesture"><span class="fmSlide">‹ ♪ ›</span><span class="fmLabel"><i></i><b><small></small><strong></strong></b></span></button>
<section id="radioPicker" hidden><header><button>Close</button></header><div id="radioIdentity"><span></span><b></b><small></small></div>
<button id="prevFM"></button><button id="toggleFM"></button><button id="nextFM"></button><div id="rideStations"></div></section>
<div id="radioCard" hidden><b></b><span></span></div><div id="stations"></div><p id="radioStatus"></p><button id="radioGestureSetting"></button>
<button id="radioStationName"></button><button id="backgroundMusic"></button><p id="backgroundHint"></p>`
let requests=0
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',appType:'custom',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,await realpath(join(root,'node_modules'))]}}})
server.middlewares.use((req,res,next)=>{
  if(req.url===fixture){requests++;res.setHeader('content-type','audio/mpeg');res.setHeader('content-length',mp3.length);res.end(mp3);return}
  if(req.url===worklet){res.setHeader('content-type','text/javascript');res.end(observer);return}
  if(req.url==='/fixture'){res.setHeader('content-type','text/html');res.end(html);return}
  next()
})
let browser
try{
  await server.listen();const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--mute-audio']})
  for(const mobile of [false,true])for(const fps of [30,60]){
    const ctx=await browser.newContext(mobile?{...devices['iPhone 11 Pro Max'],serviceWorkers:'block'}:{serviceWorkers:'block'})
    const external=[],errors=[];const before=requests
    await ctx.route('**/*',r=>{if(new URL(r.request().url()).origin===origin)return r.continue();external.push(r.request().url());return r.abort()})
    await ctx.routeWebSocket('**/*',s=>s.close())
    try{
      const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)))
      await p.goto(origin+'/fixture')
      const result=await p.evaluate(async({fps,mobile,fixture,worklet})=>{
        const {installStreams}=await import('/src/streams.js')
        const {applyMusicScene}=await import('/src/surface.js')
        const {Vector3}=await import('/node_modules/three/build/three.module.js')
        let realElement=0,realWorker=0
        // Every external URL is blocked at the browser route. Redirect only
        // the intended station's URL before its media/worker can request it.
        const target='https://stream.nightride.fm/ebsm.mp3'
        const desc=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src')
        Object.defineProperty(HTMLMediaElement.prototype,'src',{...desc,set(value){
          if(value!==target)throw Error('Unexpected radio source: '+value)
          realElement++;return desc.set.call(this,new URL(fixture,location.origin).href)
        }})
        const NativeWorker=window.Worker
        window.Worker=class extends NativeWorker{
          constructor(...args){super(...args);const post=this.postMessage.bind(this);this.postMessage=(msg,...transfers)=>{
            if(msg?.url){if(msg.url!==target)throw Error('Unexpected PCM source');realWorker++;msg={...msg,url:new URL(fixture,location.origin).href}}
            return post(msg,...transfers)
          }}
        }
        const audioCtx=new AudioContext({sampleRate:48000})
        await audioCtx.resume()
        await audioCtx.audioWorklet.addModule(worklet)
        const master=audioCtx.createGain(),local=audioCtx.createGain()
        master.connect(audioCtx.destination);local.connect(master)
        const onsets=[],measure=new AudioWorkletNode(audioCtx,'measure-onset')
        measure.port.onmessage=e=>onsets.push(e.data)
        master.connect(measure);measure.connect(audioCtx.destination)
        // The output, GainNode, Analyser, media and PCM source are native.
        // No unrelated synth/engine sound is inserted into the measurement.
        const radio={ctx:audioCtx,g:{radio:local,output:master},music:false,driving:true,
          unlock(){},listen(){},setPageSound(){},close(){},set(active){this.music=active},setTrack(){},setMenuMusic(){}}
        const saved={station:'',muted:false,track:'classic',effects:false,levels:{music:100},smooth:false}
        let streams;const sync=()=>streams.update('drive')
        streams=installStreams({saved,sync,radio,save(){},notify(){}})
        streams.orbital(true);streams.reactive(true);sync()
        const U=x=>({value:x}),u={musicBands:U(new Float32Array(16)),musicBass:U(0),musicPulse:U(0),musicLevel:U(0),musicActive:U(0),musicEnergy:U(new Vector3()),musicPhase:U(new Vector3()),musicAccent:U(new Vector3())}
        const samples=[],start=performance.now();let next=start,prev=start,tick=0
        const jitter=[-1.6,1.6,-.9,.9,.4,-.4]
        while(performance.now()-start<11500&&(onsets.length<6||audioCtx.currentTime<onsets[5]+.35)){
          const now=performance.now()
          if(now>=next){
            const frame=streams.spectrum(now)
            applyMusicScene(u,frame,true,Math.min(.2,(now-prev)/1000))
            samples.push({t:audioCtx.currentTime,acc:u.musicAccent.value.toArray(),energy:u.musicEnergy.value.toArray(),active:u.musicActive.value,station:saved.station,live:document.querySelector('#radioStatus').textContent.endsWith('LIVE'),underruns:streams.diagnostics()?.underruns??null,ahead:streams.diagnostics()?.aheadMs??0})
            prev=now;next+=1000/fps+jitter[tick++%jitter.length];if(next<now-1000/fps)next=now+1000/fps
          }
          await new Promise(r=>setTimeout(r,3))
        }
        const status=document.querySelector('#radioStatus').textContent,diagnostic=streams.diagnostics()
        streams.close();await audioCtx.close()
        const delays=onsets.map((t,i)=>{
          const rows=samples.filter(x=>x.t>=t-.01&&x.t<t+.25&&x.live&&x.active)
          const response=rows.find(x=>x.acc[i%3]>.15),max=rows.reduce((n,x)=>Math.max(n,x.acc[i%3]),0)
          return {band:i%3,delayMs:response?Math.round((response.t-t)*1000*10)/10:null,max}
        })
        return {fps,mobile,realElement,realWorker,status,onsets:onsets.length,delays,diagnostic,samples:samples.length,localFallback:radio.music}
      },{fps,mobile,fixture,worklet})
      console.log(JSON.stringify(result))
      assert.equal(requests-before,1,'one local stream per case')
      assert.deepEqual(external,[]);assert.deepEqual(errors,[])
      assert.equal(result.realWorker,mobile?1:0);assert.equal(result.realElement,mobile?0:1)
      assert(result.status.endsWith('LIVE')&&!result.localFallback,'test must not measure Classic fallback')
      assert.equal(result.onsets,6)
      assert(result.delays.every(x=>x.delayMs!==null&&x.delayMs<=140),'all measured spectral responses within bounded latency')
      if(mobile)assert.equal(result.diagnostic.underruns,0)
    }finally{await ctx.close()}
  }
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
