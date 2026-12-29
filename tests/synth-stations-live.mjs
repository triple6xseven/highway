// The production score, station registry, menu/ride tuner and passive FFT must
// agree. No internet radio, imported recordings, fake spectrum or speaker output.
// Run from the repository root with CHROMIUM_EXECUTABLE=/path/to/chromium.
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {radioStations,stationURL} from '../src/radio-stations.js'

// Keep this test entry point for CI, but exercise the retained music graph
// and the explicit removal of the thirteen station IDs.
const ids=['classic','afterglow']
const retired=['iron-circuit','black-signal','ghost-port','sunset-relay','violet-coast','neon-horizon',
  'lunar-drive','afterhours-bay','drift-pulse','apex-current','redline-signal','midnight-boost','asphalt-velocity']
assert.equal(Object.keys(radioStations).filter(id=>!radioStations[id].tracks).length,23)
assert.equal(Object.keys(radioStations).filter(id=>radioStations[id].tracks&&!radioStations[id].local).length,3)
assert.deepEqual(Object.keys(radioStations).filter(id=>radioStations[id].local),['future-synth','drift-phonk'])
assert.equal(Object.keys(radioStations).filter(id=>radioStations[id].tracks).length,5)
for(const id of retired){
  assert.equal(Object.hasOwn(radioStations,id),false)
  assert.equal(stationURL(id),null)
}
const root=fileURLToPath(new URL('../',import.meta.url)),req=createRequire(import.meta.url)
const cache=await mkdtemp(join(tmpdir(),'synth-stations-'))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,dirname(dirname(req.resolve('vite/package.json')))]}}})
let browser
try{
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--disable-gpu','--mute-audio','--autoplay-policy=no-user-gesture-required']})
  const context=await browser.newContext({serviceWorkers:'block'}),p=await context.newPage(),blocked=[],errors=[]
  p.on('pageerror',e=>errors.push(String(e)))
  await context.route('**/*',r=>{
    const u=new URL(r.request().url())
    if(u.origin!==origin){blocked.push(u.href);return r.abort()}
    if(u.pathname!=='/synth-stations-fixture')return r.continue()
    return r.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8"><title>Retained original soundtracks</title>
      <main id="menu"><div id="grid"></div></main><button id="nightCircuit" aria-pressed="false"></button><button id="rememberRadio"></button><div id="stations"></div>
      <button id="radioGesture"><span class="fmSlide">Radio</span><span class="fmLabel"><i></i><b><small></small><strong></strong></b></span></button>
      <section id="radioPicker" hidden><header><button aria-label="Close radio stations">Close</button><button id="rideNightCircuit"></button></header>
      <div id="radioIdentity"><span></span><b></b><small></small></div><button id="prevFM"></button><button id="toggleFM"></button><button id="nextFM"></button><div id="rideStations"></div></section>
      <div id="radioCard" hidden><b></b><span></span></div><p id="radioStatus"></p><button id="radioGestureSetting"></button><button id="radioStationName"></button><button id="backgroundMusic"></button><p id="backgroundHint"></p>`})
  })
  // Vite’s CSS client can attempt a localhost HMR socket even with hmr disabled.
  await context.routeWebSocket('**/*',s=>{if(new URL(s.url()).hostname!=='127.0.0.1')blocked.push(s.url());s.close()})
  await p.goto(origin+'/synth-stations-fixture')
  // Deterministic complete note scheduling for an opening excerpt. Include
  // both standard scores as negative controls against silent music fallback.
  const rendered=await p.evaluate(async ids=>{
    const {Radio}=await import('/src/audio.js')
    const Audio=window.AudioContext,random=Math.random,rows=[]
    const rate=32000,seconds=24
    try{
      for(const id of ids){
        const ctx=new OfflineAudioContext(2,rate*seconds,rate)
        let t=0,nodes=0,seed=113
        Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
        const proxy=new Proxy(ctx,{get(target,key){
          if(key==='currentTime')return t
          if(key==='state')return 'running'
          const value=Reflect.get(target,key,target)
          if(typeof value==='function')return String(key).startsWith('create')?
            (...args)=>{nodes++;return value.apply(target,args)}:value.bind(target)
          return value
        }})
        window.AudioContext=class{constructor(){return proxy}}
        const r=new Radio();r.setTrack(id);r.set(true,false);r.setMenuMusic(true);r.unlock()
        const accepted=r.track,initialNodes=nodes
        for(t=0;t<seconds;t+=.125)r.sequence(t,.25,.25,0,0,.32)
        const buffer=await ctx.startRendering(),l=buffer.getChannelData(0),rr=buffer.getChannelData(1)
        let power=0,peak=0,bad=0,clipped=0,hash=2166136261,bass=0,bassPower=0,stereo=0
        const a=1-Math.exp(-2*Math.PI*180/rate),blocks=new Float64Array(6),count=new Uint32Array(6)
        const hop=rate/4,trace=new Float64Array(seconds*4),lowTrace=new Float64Array(trace.length)
        for(let i=0;i<l.length;i++){
          const L=l[i],R=rr[i]
          if(!Number.isFinite(L)||!Number.isFinite(R)){bad++;continue}
          const sq=(L*L+R*R)*.5
          power+=sq;peak=Math.max(peak,Math.abs(L),Math.abs(R))
          if(Math.abs(L)>=.999||Math.abs(R)>=.999)clipped++
          bass+=((L+R)*.5-bass)*a;bassPower+=bass*bass;stereo+=(L-R)*(L-R)
          const slot=Math.floor(i/hop);trace[slot]+=sq;lowTrace[slot]+=bass*bass
          const j=Math.min(5,Math.floor(i/(l.length/6)));blocks[j]+=sq;count[j]++
          if(i%16===0){hash=Math.imul(hash^(Math.round(L*32767)&65535),16777619)>>>0;hash=Math.imul(hash^(Math.round(R*32767)&65535),16777619)>>>0}
        }
        rows.push({id,accepted,initialNodes,nodes,bad,clipped,peak,hash,rms:Math.sqrt(power/l.length),
          bassRms:Math.sqrt(bassPower/l.length),stereoRms:Math.sqrt(stereo/l.length),sections:[...blocks].map((n,i)=>Math.sqrt(n/count[i])),
          trace:[...trace].map(n=>Math.sqrt(n/hop)),lowTrace:[...lowTrace].map(n=>Math.sqrt(n/hop))})
      }
    }finally{window.AudioContext=Audio;Math.random=random}
    return rows
  },ids)
  for(const row of rendered){
    const {trace,lowTrace,...summary}=row
    console.log(JSON.stringify({rendered:summary}))
    assert.equal(row.accepted,row.id,`${row.id}: no fallback to another score`)
    assert.equal(row.initialNodes,row.nodes,`${row.id}: no graph growth while scheduling`)
    assert.equal(row.bad,0);assert.equal(row.clipped,0)
    assert.ok(row.peak>.025&&row.peak<.98&&row.rms>.004,`${row.id}: audible, bounded signal`)
    assert.ok(row.bassRms>.001&&row.stereoRms>.00001,`${row.id}: nontrivial stereo/bass`)
    assert.ok(row.sections.every(v=>Number.isFinite(v)&&v>.0005),`${row.id}: no silent four-second blocks`)
  }
  // Browser floating-point rounding can change a PCM hash even when two
  // scores are identical. Require a robust separation of 250ms full-band
  // and bass envelopes as well, so bit noise cannot pass as a new score.
  const distance=(a,b)=>a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)/a.length
  let nearest=Infinity
  for(const [i,a] of rendered.entries())for(const b of rendered.slice(i+1)){
    const delta=distance(a.trace,b.trace)+distance(a.lowTrace,b.lowTrace)
    nearest=Math.min(nearest,delta)
    assert.ok(delta>.0002,`${a.id} and ${b.id}: duplicate/fallback audio (${delta})`)
  }
  console.log('Minimum pairwise measured audio-envelope separation: '+nearest.toFixed(5))
  assert.equal(new Set(rendered.map(r=>r.hash)).size,rendered.length,'all scores must differ, including Classic and Afterglow controls')
  assert.equal(new Set(rendered.map(r=>r.nodes)).size,1,'original stations share the existing graph size')

  // Real context + real tuner. Select on the main menu; analyse the ensuing
  // driving music through the production music-only analyser, never FFT bins
  // injected by the test. The browser's output is muted, not the audio graph.
  await p.evaluate(async ids=>{
    const {Radio}=await import('/src/audio.js'),{installStreams}=await import('/src/streams.js')
    const saved={radioPreset:'iron-circuit',track:'classic',muted:false,music:true,effects:false,levels:{music:100},smooth:false}
    Object.defineProperty(navigator,'onLine',{configurable:true,value:false})
    let streams,phase='menu',plays=0,workers=0,metadata=0
    const nativePlay=HTMLMediaElement.prototype.play,NativeWorker=window.Worker,NativeEventSource=window.EventSource
    HTMLMediaElement.prototype.play=function(){plays++;return nativePlay.call(this)}
    window.Worker=class extends NativeWorker{constructor(...a){workers++;super(...a)}}
    window.EventSource=class extends NativeEventSource{constructor(...a){metadata++;super(...a)}}
    const radio=new Radio(),sync=()=>streams.update(phase)
    streams=installStreams({saved,radio,sync,save(){},notify(){}});sync()
    radio.unlock();await radio.ctx.resume()
    const ctx=radio.ctx,graph=radio.g
    window.synthFixture={radio,streams,ctx,graph,saved,
      enterMenu(online){radio.tick(0,{v:0,nitro:0,landings:0},0,false);phase='menu';Object.defineProperty(navigator,'onLine',{configurable:true,value:online});sync()},
      enterDrive(){phase='drive';sync();streams.reactive(true)},
      stats:()=>({plays,workers,metadata}),close:()=>streams.close()}
  },ids)
  assert.deepEqual(await p.evaluate(()=>[window.synthFixture.saved.radioPreset,window.synthFixture.saved.station]),['chillsynth','chillsynth'])
  assert.equal(await p.locator('#stations [data-id]:not([data-playlist])').count(),23)
  assert.equal(await p.locator('#rideStations [data-id]:not([data-playlist])').count(),23)
  assert.equal(await p.locator('#rideStations [data-local-track]').count(),0)
  const live=[]
  for(const [i,id] of ids.entries()){
    await p.evaluate(online=>window.synthFixture.enterMenu(online),i%2===1)
    await p.locator('#menuRadio').click()
    await p.locator(`#rideStations [data-track="${id}"]`).click()
    assert.equal(await p.locator(`#rideStations [data-track="${id}"]`).getAttribute('aria-pressed'),'true')
    assert.equal(await p.evaluate(()=>window.synthFixture.saved.station),'')
    const row=await p.evaluate(async id=>{
      const {radio:r,streams,ctx,graph,saved,enterDrive}=window.synthFixture
      const selected=r.track,memory=saved.radioPreset,isSameGraph=r.g===graph&&r.ctx===ctx&&Boolean(r.music)
      enterDrive()
      let samples=0,active=0,peak=0,pulses=0,prior=false,bands=0,distinct=new Set()
      const start=performance.now(),car={v:0,nitro:0,landings:0}
      while(performance.now()-start<3250){
        r.tick(.016,car,.25,true)
        const f=streams.spectrum(performance.now())
        samples++;if(f.active)active++
        bands=Math.max(bands,f.bands.filter(v=>v>.04).length)
        peak=Math.max(peak,f.pulse)
        const hit=f.pulse>.22;if(hit&&!prior)pulses++;prior=hit
        distinct.add([...f.bands].map(v=>Math.round(v*100)).join(','))
        await new Promise(resolve=>setTimeout(resolve,16))
      }
      streams.reactive(false)
      const off=streams.spectrum(performance.now()),released=!off.active&&!off.level&&off.bands.every(x=>x===0)
      return {id,selected,memory,isSameGraph,samples,active,bands,peak,pulses,distinct:distinct.size,released}
    },id)
    console.log(JSON.stringify({live:row}));live.push(row)
    assert.equal(row.selected,id);assert.equal(row.memory,'');assert.ok(row.isSameGraph)
    assert.ok(row.active>row.samples*.55&&row.distinct>12&&row.bands>=6,`${id}: real changing audible spectrum`)
    assert.ok(row.released,`${id}: disabling the route analyser must release it`)
  }
  assert.ok(live.some(r=>r.pulses>=2&&r.peak>.22),'driving music produces measured pulse transients')
  assert.deepEqual(await p.evaluate(()=>window.synthFixture.stats()),{plays:0,workers:0,metadata:0},'tuning either original soundtrack never enters stream playback/decoder/metadata paths')
  await p.evaluate(()=>window.synthFixture.close())
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[])
  console.log(`${ids.length} retained soundtracks: distinct audible stereo scores, shared graph, real retunes and passive spectra, zero stream requests.`)
}finally{
  await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})
}
