import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'
import {radioStations,stationURL} from '../src/radio-stations.js'

// Default: deterministic browser test without third-party calls.
// --live: additionally check the provider with the same worker iOS uses.
const legacy=['chillsynth','plaza','chillhop','nightride','datawave','spacesynth',
  'd-notive','darksynth','horrorsynth','ebsm','rekt','rektify','rektory']
const ids=Object.keys(radioStations)
const added=ids.slice(legacy.length)
assert.deepEqual(ids.slice(0,legacy.length),legacy)
assert.equal(added.length,10)
assert.equal(new Set(added.map(stationURL)).size,added.length)
assert.equal(stationURL('chillsynth'),'https://stream.nightride.fm/chillsynth.mp3')
assert.equal(stationURL('plaza'),'https://radio.plaza.one/mp3')
assert.equal(stationURL('chillhop'),'https://streams.fluxfm.de/Chillhop/mp3-128/streams.fluxfm.de/')
for(const id of added){
  const {provider,genre,tone}=radioStations[id]
  assert.equal(provider,'FluxFM')
  assert.ok(genre)
  assert.match(tone,/^#[a-f0-9]{6}$/i)
  assert.match(stationURL(id),/^https:\/\/channels\.fluxfm\.de\/[\w-]+\/externalembedflxhp\/stream\.mp3$/)
}

const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch(process.platform==='win32'?{channel:'chromium'}:{})
  const ctx=await browser.newContext({...devices['Pixel 7'],viewport:{width:320,height:568},
    deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await ctx.route('**/radio-catalog-fixture',r=>r.fulfill({contentType:'text/html',body:`
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <link rel="stylesheet" href="/src/style.css">
    <div id="options"><div id="stations"></div></div><button id="tune"></button>
    <main id="hud">
      <button id="radioGesture"><span class="fmLabel"><i></i><b><small></small><strong></strong></b></span></button>
      <section id="radioPicker" hidden>
        <header><button>Close</button></header>
        <div id="receiver">
          <div id="radioArt"></div>
          <div id="radioIdentity"><span></span><b></b><small></small></div>
          <div class="tuner"><button id="prevFM"></button><button id="toggleFM"></button><button id="nextFM"></button></div>
        </div><div id="rideStations"></div>
      </section>
      <div id="radioCard" hidden><b></b><span></span></div>
    </main>
    <p id="radioStatus"></p><button id="radioGestureSetting"></button>
    <button id="radioStationName"></button><button id="backgroundMusic"></button><p id="backgroundHint"></p>`}))
  const page=await ctx.newPage()
  await page.goto(url+'radio-catalog-fixture')
  await page.evaluate(async()=>{
    const {installStreams}=await import('/src/streams.js')
    const stats={played:[],tracks:[],saved:[],metadata:[],muted:[]}
    Object.defineProperty(navigator,'onLine',{configurable:true,value:true})
    // Replace external playback but exercise the same press, stream and retry paths.
    HTMLMediaElement.prototype.play=function(){
      stats.played.push(this.src)
      queueMicrotask(()=>this.onplaying?.())
      return Promise.resolve()
    }
    HTMLMediaElement.prototype.pause=HTMLMediaElement.prototype.load=function(){}
    window.EventSource=class{constructor(url){stats.metadata.push(url)}close(){}}
    const saved={station:'',muted:true,track:'afterglow',effects:false,stationLabel:true,levels:{music:1}}
    let streams
    const sync=()=>streams.update('drive')
    streams=installStreams({saved,sync,save:()=>stats.saved.push({...saved}),
      radio:{unlock(){},listen(){},set:local=>stats.muted.push(!local),
        setTrack:track=>stats.tracks.push(track),setMenuMusic(){}},notify(){}})
    sync()
    window.radioTest={saved,stats,streams,sync}
  })
  assert.deepEqual(await page.locator('#stations button').evaluateAll(nodes=>nodes.map(b=>b.dataset.id)),ids)
  assert.deepEqual(await page.locator('#rideStations button').evaluateAll(nodes=>nodes.map(b=>b.dataset.id||b.dataset.track)),
    [...ids,'classic','afterglow'])
  assert.equal(await page.evaluate(()=>radioTest.saved.station),'chillsynth')
  assert.match(await page.locator('#radioStatus').textContent(),/Chillsynth.*Muted/)
  assert.deepEqual(await page.evaluate(()=>radioTest.stats.played),[])
  await page.locator('#radioGesture').evaluate(b=>b.click())
  await page.locator('#rideStations [data-id="flux-techno"]').evaluate(b=>b.click())
  assert.equal(await page.locator('#radioPicker').isHidden(),true)
  assert.equal(await page.locator('#stations [data-id="flux-techno"]').getAttribute('aria-pressed'),'true')
  assert.match(await page.locator('#radioStatus').textContent(),/FluxFM.*Techno Underground.*LIVE/)
  assert.match(await page.locator('#radioCard b').textContent(),/FluxFM.*Techno Underground/)
  assert.deepEqual(await page.evaluate(()=>radioTest.stats.played),[stationURL('flux-techno')])
  assert.equal(await page.evaluate(()=>radioTest.stats.saved.at(-1).station),'flux-techno')
  assert.deepEqual(await page.evaluate(()=>radioTest.stats.metadata),[])
  await page.locator('#radioGesture').evaluate(b=>b.click())
  for(const [width,height] of [[320,568],[667,375]]){
    await page.setViewportSize({width,height})
    assert.deepEqual(await page.locator('#rideStations [data-id^="flux-"] b').evaluateAll(nodes=>
      nodes.filter(e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1).map(e=>e.textContent)),[])
  }
  await page.locator('#nextFM').evaluate(b=>b.click())
  assert.match(await page.locator('#radioIdentity b').textContent(),/Berlin Beach House/)
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    window.dispatchEvent(new Event('offline'))
  })
  assert.match(await page.locator('#radioStatus').textContent(),/Berlin Beach House.*Classic offline/)
  assert.equal(await page.evaluate(()=>radioTest.stats.tracks.at(-1)),'classic')
  assert.equal(await page.evaluate(()=>radioTest.saved.station),'flux-beach-house')
  assert.equal(await page.evaluate(()=>radioTest.stats.muted.at(-1)),false)
  await page.locator('#rideStations [data-track="afterglow"]').evaluate(b=>b.click())
  assert.equal(await page.evaluate(()=>radioTest.saved.station),'')
  assert.equal(await page.evaluate(()=>radioTest.stats.tracks.at(-1)),'afterglow')
  await ctx.close()
  console.log('Radio catalog: 13 original + 10 new, mute/default, tuning, two phone layouts, offline and local tracks passed.')

  if(process.argv.includes('--live')){
    const live=await browser.newPage({serviceWorkers:'block'})
    await live.route('**/radio-catalog-fixture',r=>r.fulfill({contentType:'text/html',body:'FluxFM live decoder probe'}))
    await live.goto(url+'radio-catalog-fixture')
    // Small batches and immediate termination: don't hold open full streams.
    for(let i=0;i<added.length;i+=3){
      const pack=added.slice(i,i+3)
      const results=await live.evaluate(stations=>Promise.all(stations.map(url=>new Promise(resolve=>{
        const worker=new Worker('/src/radio-worker.js',{type:'module'})
        let received=0,signal=false
        const done=result=>{clearTimeout(timer);worker.terminate();resolve(result)}
        const timer=setTimeout(()=>done('Timed out'),10000)
        worker.onerror=e=>done(e.message||'Worker failed')
        worker.onmessage=({data})=>{
          if(!data)return done('Decoder rejected stream')
          if(data.l.length!==16384||data.r.length!==16384)return done('Incorrect block size')
          signal||=data.l.some(v=>Math.abs(v)>.001)||data.r.some(v=>Math.abs(v)>.001)
          if(++received===4)return done(signal?'OK':'Silent stream')
          worker.postMessage(null)
        }
        worker.postMessage({url,rate:48000,decoder:new URL('/radio.wasm',location.href).href})
      }))),pack.map(stationURL))
      for(const [i,result] of results.entries())console.log(pack[i]+': '+result)
      assert.deepEqual(results,pack.map(()=> 'OK'))
    }
  }
}finally{await browser?.close();await server.close()}
