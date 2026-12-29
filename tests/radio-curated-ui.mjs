// Exercise the real receiver + native desktop audio / iOS worker and WASM.
// Every external music request is intercepted with a generated neutral tone;
// no recording, provider metadata, or real external media is downloaded.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'
import {curatedPlaylists} from '../src/curated-radio.js'

const ids=Object.keys(curatedPlaylists)
const recordings=Object.entries(curatedPlaylists).flatMap(([id,playlist])=>playlist.tracks.map((track,index)=>({id,index,...track})))
const tone=execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi',
  '-i','sine=frequency=523.25:sample_rate=44100:duration=1.05','-ac','2',
  '-c:a','libmp3lame','-b:a','96k','-f','mp3','pipe:1'])
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false},
  plugins:[{name:'curated-fixture',configureServer(v){v.middlewares.use('/curated-test',(_req,res)=>{
    res.setHeader('content-type','text/html');res.end(`<!doctype html><meta charset="utf-8"><base href="/"><title>Curated receiver</title>
      <main id="menu"><div id="grid"></div></main><button id="nightCircuit" aria-pressed="false"></button><button id="rememberRadio"></button><div id="stations"></div>
      <button id="radioGesture"><span class="fmSlide">Radio</span><span class="fmLabel"><i></i><b><small></small><strong></strong></b></span></button>
      <section id="radioPicker" hidden><header><button aria-label="Close radio stations">Close</button><button id="rideNightCircuit"></button></header>
      <div id="radioIdentity"><span></span><b></b><small></small></div><button id="prevFM"></button><button id="toggleFM"></button><button id="nextFM"></button><div id="rideStations"></div></section>
      <div id="radioCard" hidden><b></b><span></span></div><p id="radioStatus"></p><button id="radioGestureSetting"></button><button id="radioStationName"></button><button id="backgroundMusic"></button><p id="backgroundHint"></p>`)
  })}}]})
let browser
try{
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:[
    '--mute-audio','--autoplay-policy=no-user-gesture-required',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']})
  for(const mobile of [false,true]){
    const context=await browser.newContext(mobile?{...devices['iPhone 11 Pro Max'],serviceWorkers:'block'}:{serviceWorkers:'block'})
    const requests=[],unexpected=[],errors=[],localRequests=[]
    let failSession=false
    await context.route('**/*',async r=>{
      const url=r.request().url()
      if(new URL(url).origin===origin){
        if(new URL(url).pathname.startsWith('/radio-original/'))localRequests.push(new URL(url).pathname)
        return r.continue()
      }
      const track=recordings.find(track=>track.url===url)
      if(!track){unexpected.push(url);return r.abort()}
      requests.push([track.id,track.index])
      if(failSession&&track.id==='midnight-city')return r.fulfill({status:503,headers:{'access-control-allow-origin':'*'},body:'fixture unavailable'})
      // Chromium's media element can request ranges. Worker fetch uses a
      // complete stream. Both receive precisely the same harmless fixture.
      const range=r.request().headers().range?.match(/^bytes=(\d+)-(\d*)$/)
      if(range){
        const first=Number(range[1]),last=Math.min(tone.length-1,range[2]?Number(range[2]):tone.length-1)
        if(first>last)return r.fulfill({status:416,headers:{'content-range':'bytes */'+tone.length,'access-control-allow-origin':'*'}})
        return r.fulfill({status:206,contentType:'audio/mpeg',headers:{'access-control-allow-origin':'*',
          'accept-ranges':'bytes','content-range':`bytes ${first}-${last}/${tone.length}`},body:tone.subarray(first,last+1)})
      }
      return r.fulfill({contentType:'audio/mpeg',headers:{'access-control-allow-origin':'*','accept-ranges':'bytes'},body:tone})
    })
    await context.routeWebSocket('**/*',s=>s.close())
    const p=await context.newPage()
    p.on('pageerror',e=>errors.push(String(e)))
    p.setDefaultTimeout(25000)
    await p.goto(origin+'/curated-test')
    await p.evaluate(async()=>{
      Object.defineProperty(navigator,'onLine',{configurable:true,value:true})
      const {Radio}=await import('/src/audio.js'),{installStreams}=await import('/src/streams.js')
      const NativeWorker=window.Worker,workers=[]
      window.Worker=class extends NativeWorker{
        constructor(...args){super(...args);this.slot=workers.length;workers.push({closed:0})}
        terminate(){workers[this.slot].closed++;return super.terminate()}
      }
      const mediaNode=AudioContext.prototype.createMediaElementSource,mediaInput=[]
      AudioContext.prototype.createMediaElementSource=function(...args){mediaInput.push(args[0]);return mediaNode.apply(this,args)}
      const metadata=[]
      window.EventSource=class{constructor(url){metadata.push(url)}close(){}}
      const saved={radioPreset:'sunset-session',track:'classic',muted:true,music:true,effects:false,levels:{music:100},smooth:false}
      const radio=new Radio(),status=document.getElementById('radioStatus'),labels=[]
      let phase='menu',streams
      const sync=()=>streams.update(phase)
      streams=installStreams({saved,radio,sync,save(){},notify(){}});sync()
      new MutationObserver(()=>{const label=status.textContent;if(labels.at(-1)!==label)labels.push(label)}).observe(status,{childList:true,subtree:true})
      window.fixture={saved,radio,labels,workers,metadata,mediaCount:()=>mediaInput.length,
        rememberOldEOF(){window.oldEOF=mediaInput[0]?.onended},phase(next){phase=next;sync()},close:()=>streams.close()}
    })
    const picker=p.locator('#radioPicker'),start=p.locator('#menuRadio'),toggle=p.locator('#toggleFM'),status=p.locator('#radioStatus')
    const open=()=>start.click()
    const pick=id=>picker.locator('[data-id="'+id+'"]').click()
    await open()
    assert.equal(await picker.locator('#rideStations [data-playlist]').count(),5)
    await pick('club-drift')
    assert.match(await status.textContent(),/Club Drift.*Muted/)
    await p.waitForTimeout(100)
    assert.equal(requests.length,0,'Selecting while muted must not fetch a track')
    await open()
    await toggle.click()
    const playlist=curatedPlaylists['club-drift']
    const names=playlist.tracks.map(t=>t.artist+' · '+t.title)
    const sequence=()=>p.evaluate(names=>fixture.labels.flatMap(label=>{
      const i=names.findIndex(name=>label.includes(name));return i===-1?[]:[i]
    }).filter((v,i,a)=>i===0||v!==a[i-1]),names)
    await p.waitForFunction(names=>{
      const order=fixture.labels.flatMap(label=>{const i=names.findIndex(name=>label.includes(name));return i===-1?[]:[i]}).filter((v,i,a)=>i===0||v!==a[i-1])
      return order.length>=names.length+1
    },names,{timeout:25000})
    const heard=await sequence()
    assert.deepEqual(heard.slice(0,4),[0,1,2,0],'Natural EOF repeats the selected sequence, and labels follow the audible order')
    const now=await p.evaluate(()=>({status:document.getElementById('radioStatus').textContent,
      identity:document.getElementById('radioIdentity').textContent,
      credit:document.querySelector('#radioIdentity small').title,
      metadata:fixture.metadata,workers:fixture.workers,media:fixture.mediaCount()}))
    assert(!now.status.includes('LIVE')&&!now.identity.includes('ON AIR'))
    assert.match(now.identity,/PLAYLIST · CC0/)
    assert.match(now.credit,/Free Music Archive · CC0 1.0/)
    assert.deepEqual(now.metadata,[],'Curated tracks never query the live metadata provider')
    assert.equal(now.workers.length,mobile?1:0,'One decoder worker for the selected playlist, not per recording')
    assert.equal(now.media,mobile?0:1,'One media input graph on desktop')
    assert(requests.length>=4&&requests.every(([id])=>id==='club-drift'),'Only the chosen playlist is requested')
    await toggle.click()
    const halted=requests.length
    await p.waitForTimeout(1300)
    assert.equal(requests.length,halted,'Mute ends playlist transport, including queued EOF/cues')
    assert.equal(await p.evaluate(()=>fixture.workers.filter(w=>!w.closed).length),0)
    await pick('sunset-session')
    assert.match(await status.textContent(),/Sunset Sessions.*Muted/)
    assert.equal(requests.length,halted)
    await open()
    await toggle.click()
    const firstSunset=curatedPlaylists['sunset-session'].tracks[0]
    await p.waitForFunction(title=>document.getElementById('radioStatus').textContent.includes(title),firstSunset.title)
    assert(requests.slice(halted).every(([id])=>id==='sunset-session'),'A retune cannot fetch from the previous archive')
    await p.evaluate(()=>{fixture.rememberOldEOF();fixture.phase('drive')})
    // Retune directly from an audible playlist to a failed one. Abort the
    // old decoder and reject any stale desktop EOF even if dispatched late.
    failSession=true
    const transition=requests.length
    await p.locator('#radioGesture').click()
    await pick('midnight-city')
    await p.waitForFunction(()=>document.getElementById('radioStatus').textContent.includes('Classic offline'),null,{timeout:25000})
    const failedRequests=requests.length
    await p.evaluate(()=>window.oldEOF?.())
    await p.waitForTimeout(300)
    assert.equal(requests.length,failedRequests,'A superseded EOF cannot advance the old playlist')
    const rejected=requests.slice(transition).filter(([id])=>id==='midnight-city')
    assert(rejected.length>=1&&rejected.every(([id,index])=>id==='midnight-city'&&index===0),'Failed first track never advances to another file or playlist')
    assert.deepEqual(await p.evaluate(()=>fixture.metadata),[])
    assert.deepEqual(await p.evaluate(()=>fixture.radio.track),'classic')
    assert.equal(await p.evaluate(()=>fixture.workers.filter(w=>!w.closed).length),0)
    assert.equal(await p.evaluate(()=>fixture.mediaCount()),mobile?0:1,'Retuning playlists reuses the same media graph')
    // Original station files are real authored bundled bytes, not the
    // neutral fixtures above. Simulate a device without network while
    // its local app origin remains accessible (as in the direct port).
    await p.evaluate(()=>{
      fixture.phase('menu')
      Object.defineProperty(navigator,'onLine',{configurable:true,value:false})
      window.dispatchEvent(new Event('offline'))
    })
    await open()
    await toggle.click() // muted before changing a title-screen preset
    await pick('future-synth')
    assert.match(await status.textContent(),/Future Synth.*Muted/)
    assert.equal(localRequests.length,0,'Muted tuning must not open even a local archive')
    await open()
    await toggle.click()
    await p.waitForFunction(()=>document.getElementById('radioStatus').textContent.includes('Ion Oversteer'))
    assert.match(await picker.locator('#radioIdentity').textContent(),/PLAYLIST · ORIGINALS/)
    assert.match(await picker.locator('#radioIdentity small').getAttribute('title'),/Original instrumental/)
    assert(!((await status.textContent()).includes('CC0')))
    assert(localRequests.length>0&&localRequests.every(v=>v.endsWith('/ion-oversteer.mp3')))
    const synthRequests=localRequests.length
    const workerBefore=await p.evaluate(()=>fixture.workers.filter(w=>!w.closed).length)
    assert.equal(workerBefore,mobile?1:0)
    await pick('drift-phonk')
    await p.waitForFunction(()=>document.getElementById('radioStatus').textContent.includes('Carbon Sideslip'))
    assert(localRequests.slice(synthRequests).length>0&&localRequests.slice(synthRequests).every(v=>v.endsWith('/carbon-sideslip.mp3')))
    assert.equal(requests.length,failedRequests,'No external audio after switching to bundled originals while offline')
    await open()
    await toggle.click()
    assert.equal(await p.evaluate(()=>fixture.workers.filter(w=>!w.closed).length),0)
    const stopped=localRequests.length
    await p.waitForTimeout(300)
    assert.equal(localRequests.length,stopped)
    assert.equal(await p.evaluate(()=>fixture.mediaCount()),mobile?0:1)
    await p.evaluate(()=>fixture.close())
    assert.deepEqual(unexpected,[],'No unrecognized remote request')
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({mobile,sequence:heard.slice(0,4),requests:requests.length,halted,failed:rejected.length,
      identity:now.identity,media:now.media,workers:now.workers.length}))
    await context.close()
  }
}finally{await browser?.close();await server.close()}
