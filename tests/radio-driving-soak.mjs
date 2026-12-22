// Build the production release first; requires local ffmpeg with libmp3lame.
// RADIO_SOAK_SECONDS=180 CHROMIUM_EXECUTABLE=... node tests/radio-driving-soak.mjs
// Two continuous, separate Free Roam rides (RADIO_SOAK_ROUTE=city for City). No external stations, uploads, live sockets,
// forced GC or production changes. Chromium/SwiftShader != WebKit or phone thermals.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url)),seconds=Number(process.env.RADIO_SOAK_SECONDS??90)
const route=process.env.RADIO_SOAK_ROUTE??'freeway'
assert(['city','freeway'].includes(route))
assert(Number.isInteger(seconds)&&seconds>=12&&seconds<=1200)
const fixture='/highway/__test-radio.mp3'
// Elementary MP3 frames, no tag, seek table or repeating container header. Only
// a finite read-ahead sits in the browser while its actual worker pulls PCM.
const tone=execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','sine=frequency=330:sample_rate=44100:duration=1','-ac','2','-c:a','libmp3lame','-b:a','96k','-write_xing','0','-id3v2_version','0','-f','mp3','pipe:1'])
// Pace the elementary frames at their encoded CBR; four initial chunks provide
// startup headroom but the fixture does not then run ahead of real playback.
const chunkMs=tone.length*8*1000/96000
const http={opened:0,active:0,bytes:0,workers:0,wasm:0}
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',build:{outDir:process.env.RADIO_SOAK_DIST||'dist'},
  preview:{host:'127.0.0.1',port:0},plugins:[{name:'radio-test-station',configurePreviewServer(s){
    s.middlewares.use((req,res,next)=>{
      const u=req.url?.split('?')[0];if(u?.includes('radio-worker-'))http.workers++
      if(u?.endsWith('/radio.wasm'))http.wasm++
      if(u!==fixture)return next()
      http.opened++;http.active++
      res.writeHead(200,{'Content-Type':'audio/mpeg','Cache-Control':'no-store'})
      function push(){if(!res.destroyed&&!res.writableNeedDrain){res.write(tone);http.bytes+=tone.length}}
      // Keep input ahead like a station without pumping an infinite HTTP body.
      push();push();push();push()
      const timer=setInterval(push,Math.round(chunkMs))
      res.on('close',()=>{clearInterval(timer);http.active--})
    })
  }}]})
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  let reference
  for(const on of [false,true]){
    const ctx=await browser.newContext({...phone,viewport:{width:667,height:375},deviceScaleFactor:1,serviceWorkers:'block'})
    const prior={...http},errors=[]
    try{
      await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort())
      await ctx.routeWebSocket('**/*',ws=>ws.close())
      await ctx.addInitScript(({fixture})=>{
        Object.defineProperty(navigator,'standalone',{value:true})
        Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
        localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'high',view:'chase',weather:'clear',
          cityChallenges:false,control:'touch',muted:false,effects:true,backgroundMusic:false,levels:{music:0},graphics:{adaptiveQuality:false,target:'30'}}))
        const audio={starts:0,ends:0,maxInFlight:0,uniqueBuffers:0,workerStarts:0,initialMessages:0},buffers=new WeakSet()
        const ordinaryStart=AudioBufferSourceNode.prototype.start
        AudioBufferSourceNode.prototype.start=function(...args){
          if(this.buffer?.length===16384&&this.buffer.numberOfChannels===2&&!this.loop){
            audio.starts++;audio.maxInFlight=Math.max(audio.maxInFlight,audio.starts-audio.ends)
            if(!buffers.has(this.buffer)){buffers.add(this.buffer);audio.uniqueBuffers++}
            this.addEventListener('ended',()=>audio.ends++,{once:true})
          }
          return ordinaryStart.apply(this,args)
        }
        // Replace ONLY the URL of the external station; preserve the real worker
        // script, wasm decoder, transfer lists, sample rates, mixer and schedule.
        const NativeWorker=window.Worker
        window.Worker=class extends NativeWorker{
          constructor(url,options){
            super(url,options)
            if(!String(url).includes('radio-worker-'))return
            audio.workerStarts++
            const post=this.postMessage.bind(this)
            this.postMessage=(msg,...args)=>{
              if(msg?.url){
                if(msg.url!=='https://stream.nightride.fm/chillsynth.mp3')throw Error('Unexpected radio fixture')
                audio.initialMessages++
                msg={...msg,url:new URL(fixture,location.origin).href}
              }
              return post(msg,...args)
            }
          }
        }
        window.radioSoakAudio=audio
      },{fixture})
      const p=await ctx.newPage();p.setDefaultTimeout(75000)
      p.on('pageerror',e=>errors.push(e.message))
      p.on('console',m=>{if(/GL_OUT_OF_MEMORY|INVALID_(?:OPERATION|VALUE|ENUM)|Shader Error/i.test(m.text()))errors.push(m.text())})
      await p.goto(addr)
      const wait=(fn,arg)=>p.waitForFunction(fn,arg,{polling:150})
      await wait(()=>window.highwayReport?.().draws>0)
      await p.locator(route==='city'?'#city':'#arcade').tap()
      await wait(route=>{const r=highwayReport();return r.phase==='drive'&&(route==='city'?!!r.city&&r.cityResident>0:r.arcade&&!r.city)},route)
      // Both rides have identical engine/effects; music fader is the only setting
      // changed after the same gesture unlock and same renderer and route navigation.
      await p.evaluate(on=>{
        const el=document.querySelector('#vol-music');el.value=String(on?35:0);el.dispatchEvent(new Event('input',{bubbles:true}))
      },on)
      if(on)await wait(()=>highwayReport().radio?.aheadMs>500&&radioSoakAudio.ends>0)
      await p.waitForTimeout(1500)
      await p.keyboard.down('ArrowUp')
      let result
      try{
        result=await p.evaluate(async ({seconds,route})=>{
          const pos=r=>r.city?[r.city.x,r.city.z]:[r.x,r.metres]
          const initial=highwayReport(),start=performance.now(),buckets=Array.from({length:3},()=>({gaps:[],ahead:[],samples:0,worstRollingGameP95:0,simTicks:0,metres:0}))
          let raf,last=0,previous={r:initial,t:start},cut=0
          // The frame tail is an independent page RAF, not game-target FPS.
          function pulse(t){if(last)buckets[Math.min(2,Math.floor((t-start)/(seconds*1000/3)))].gaps.push(t-last);last=t;raf=requestAnimationFrame(pulse)}
          raf=requestAnimationFrame(pulse)
          const resources=[],startAudio={...radioSoakAudio}
          const mark=(r,t)=>{
            const i=Math.min(2,Math.floor((t-start)/(seconds*1000/3))),b=buckets[i]
            b.samples++;b.worstRollingGameP95=Math.max(b.worstRollingGameP95,r.frameMs.p95)
            if(r.radio)b.ahead.push(r.radio.aheadMs)
            b.active=radioSoakAudio.starts-radioSoakAudio.ends;b.unique=radioSoakAudio.uniqueBuffers;b.ends=radioSoakAudio.ends;b.underruns=r.radio?.underruns??null
            b.simTicks+=r.ticks-previous.r.ticks
            const [x,z]=pos(r),[px,pz]=pos(previous.r);b.metres+=Math.hypot(x-px,z-pz)
            if(r.phase!=='drive'||r.lost||r.build!==initial.build||!!r.city!==(route==='city')||r.quality!==initial.quality||r.samples!==initial.samples||String(r.resolution)!==String(initial.resolution))throw Error('Lost drive, renderer, or resolution')
            if(i!==cut||!resources.length){resources.push([Math.round(t-start),r.geometries,r.textures,r.cityResident]);cut=i}
            previous={r,t}
          }
          try{
            do{await new Promise(r=>setTimeout(r,500));mark(highwayReport(),performance.now())}while(performance.now()-start<seconds*1000)
          }finally{cancelAnimationFrame(raf)}
          const q=(a,p)=>a.length?Number(a[Math.min(a.length-1,Math.floor((a.length-1)*p))].toFixed(2)):null
          const end=previous.r
          return {build:end.build,resolution:end.resolution,variant:end.variant,view:end.view,handling:end.handling,
            startPosition:pos(initial),weather:end.weather.mode,quality:end.quality,msaa:end.samples,target:30,simulationSeconds:end.rideTime-initial.rideTime,seconds:(performance.now()-start)/1000,
            startAudio,endAudio:{...radioSoakAudio},diagnostics:end.radio,initialUnderruns:initial.radio?.underruns??null,resources,
            windows:buckets.map(b=>{b.gaps.sort((a,c)=>a-c);b.ahead.sort((a,c)=>a-c)
              return {samples:b.samples,activeRadioSources:b.active,uniqueRadioBuffers:b.unique,endedRadioSources:b.ends,underruns:b.underruns,rafGaps:b.gaps.length,rafP95:q(b.gaps,.95),rafP99:q(b.gaps,.99),rafMax:q(b.gaps,1),worstRollingGameP95:b.worstRollingGameP95,
                minBufferAhead:q(b.ahead,0),maxBufferAhead:q(b.ahead,1),ticks:b.simTicks,metres:Number(b.metres.toFixed(2))}})}
        },{seconds,route})
      }finally{await p.keyboard.up('ArrowUp')}
      console.log(JSON.stringify({route,music:on,...result,http:{opened:http.opened-prior.opened,wasm:http.wasm-prior.wasm,worker:http.workers-prior.workers}}))
      assert.deepEqual(errors,[]);assert.equal(result.quality,'high');assert.ok(result.windows.every(w=>w.rafGaps>0&&w.samples>0&&w.ticks>0))
      assert.ok(result.windows.reduce((s,w)=>s+w.metres,0)>2)
      const identity=[result.build,result.quality,result.msaa,result.resolution,result.variant,result.view,result.handling,result.weather,result.startPosition.map(n=>Math.round(n))]
      if(reference)assert.deepEqual(identity,reference);else reference=identity
      if(on){
        assert.equal(result.endAudio.workerStarts,1);assert.equal(result.endAudio.initialMessages,1);assert.equal(http.opened-prior.opened,1)
        assert.ok(http.wasm-prior.wasm>=1&&http.workers-prior.workers>=1);assert.ok(result.endAudio.ends-result.startAudio.ends>=seconds*1.5)
        assert.ok(result.diagnostics&&result.windows.every(w=>w.minBufferAhead!==null))
        // A manifest stall is observable, not hidden by amending graphics or forcing GC.
        assert.ok(result.endAudio.starts-result.endAudio.ends<=15)
      }else{
        assert.equal(result.endAudio.workerStarts,0);assert.equal(result.endAudio.starts,0);assert.equal(result.diagnostics,null);assert.equal(http.opened,prior.opened)
      }
    }finally{await ctx.close()}
  }
}finally{await browser?.close();await server.close()}
