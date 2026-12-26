// Exercise installStreams' real desktop and iOS PCM ownership paths without
// a network, decoder, synthesized music or actual sound output. All FFT
// inputs are fixed numeric bins and every PCM staging block is silence.
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import {radioStations} from '../src/radio-stations.js'
const offlineOriginals=Object.keys(radioStations).filter(id=>radioStations[id].localTrack)
const root=fileURLToPath(new URL('../',import.meta.url)),req=createRequire(import.meta.url)
const cache=await mkdtemp(join(tmpdir(),'radio-spectrum-'))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',
  optimizeDeps:{include:['three']},server:{host:'127.0.0.1',port:0,hmr:false,watch:null,
    fs:{allow:[root,dirname(dirname(req.resolve('vite/package.json')))]}},
  plugins:[{name:'radio-test-page',configureServer(s){s.middlewares.use((request,response,next)=>{
    if(request.url!=='/spectrum-fixture')return next()
    response.setHeader('content-type','text/html');response.end(`<!doctype html><meta charset=utf-8>
      <button id="radioGesture"><span class="fmSlide">‹ ♪ ›</span><span class="fmLabel"><i></i><b><small></small><strong></strong></b></span></button>
      <section id="radioPicker" hidden><header><button>Close</button></header>
      <div id="radioIdentity"><span></span><b></b><small></small></div>
      <button id="prevFM"></button><button id="toggleFM"></button><button id="nextFM"></button><div id="rideStations"></div></section>
      <div id="radioCard" hidden><b></b><span></span></div>
      <div id="stations"></div><p id="radioStatus"></p><button id="radioGestureSetting"></button>
      <button id="radioStationName"></button><button id="backgroundMusic"></button><p id="backgroundHint"></p>`)
  })}}]})
let browser
try{
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-dev-shm-usage']})
  for(const mobile of [false,true]){
    const context=await browser.newContext(mobile?{...devices['iPhone 11 Pro Max'],serviceWorkers:'block'}:{serviceWorkers:'block'})
    const unexpected=[]
    await context.route('**/*',r=>{
      if(new URL(r.request().url()).origin===origin)return r.continue()
      unexpected.push(r.request().url())
      return r.abort()
    })
    const page=await context.newPage()
    await page.goto(origin+'/spectrum-fixture')
    const result=await page.evaluate(async({mobile,offlineOriginals})=>{
      const check=(pass,reason)=>{if(!pass)throw Error(reason)}
      let online=true
      Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>online})
      let playCalls=0,stops=0,started=0,workerCloses=0,reads=0,creates=0,unlocks=0,currentTrack=''
      const media=[],workers=[],bufferNodes=[],gains=[],analyserNodes=[],listeners=new Set()
      window.Audio=class{
        constructor(){media.push(this)}
        play(){playCalls++;return Promise.resolve()}
        pause(){stops++}
        load(){}
        removeAttribute(){}
      }
      window.Worker=class{
        constructor(){workers.push(this)}
        postMessage(){}
        terminate(){workerCloses++}
        block(){this.onmessage?.({data:{l:new Float32Array(16384),r:new Float32Array(16384)}})}
      }
      window.EventSource=class{close(){}}
      const count=()=>analyserNodes.filter(a=>a.owner).length
      const gain=name=>{
        const edges=new Set()
        return {name,edges,gain:{value:1,cancelAndHoldAtTime(){},setTargetAtTime(){}},
          connect(n){edges.add(n);if(n.isAnalyser){check(!n.owner,'single analyser owner');n.owner=this}},
          disconnect(n){if(n){check(edges.delete(n),'disconnect exactly the tap');if(n.isAnalyser)n.owner=null}else edges.clear()}}
      }
      const speaker={name:'speaker'},localGain=gain('local'),masterGain=gain('master')
      localGain.connect(speaker);masterGain.connect(speaker)
      const audioCtx={
        state:'running',currentTime:0,sampleRate:48000,destination:speaker,
        addEventListener(_type,fn){listeners.add(fn)},removeEventListener(_type,fn){listeners.delete(fn)},
        createGain(){const g=gain('stream');gains.push(g);return g},
        createMediaElementSource(){return {connect(to){check(to.name==='stream','desktop media feeds stream gain')}}},
        createAnalyser(){
          creates++
          const n={isAnalyser:true,frequencyBinCount:1024,getByteFrequencyData(out){reads++;out.fill(175)},disconnect(){}}
          analyserNodes.push(n)
          return n
        },
        createBuffer(_channels,length){
          const data=[new Float32Array(length),new Float32Array(length)]
          return {length,copyToChannel(values,ch){data[ch].set(values)},getChannelData(ch){return data[ch]}}
        },
        createBufferSource(){
          const n={connect(to){check(to.name==='stream','iOS PCM feeds stream gain')},start(){started++},stop(){stops++},disconnect(){}}
          bufferNodes.push(n);return n
        }
      }
      const radio={ctx:audioCtx,g:{radio:localGain,output:masterGain},music:false,driving:true,
        unlock(){unlocks++},listen(){},setPageSound(){},close(){},set(local){this.music=local},setTrack(id){currentTrack=id},setMenuMusic(){}}
      const saved={station:'',muted:true,track:'classic',effects:false,levels:{music:100},smooth:false}
      let phase='drive',streams
      const sync=()=>streams.update(phase)
      const {installStreams}=await import('/src/streams.js')
      streams=installStreams({saved,sync,radio,save(){},notify(){}})
      const sample=(t,enabled=true)=>streams.spectrum(t,enabled)
      sync()
      streams.reactive(true)
      const frame=sample(0)
      const fixed=frame.bands
      check(fixed.length===16&&count()===0&&!frame.active,'Muted Bassline cannot create a tap')
      saved.muted=false;sync()
      check(!sample(40).active&&count()===0,'Connecting or autoplay denial cannot look on air')
      if(mobile){
        check(workers.length===1&&playCalls===0,'Real iOS PCM branch')
        workers.at(-1).block();workers.at(-1).block()
        check(count()===0&&!sample(80).active,'PCM pre-roll, not yet playing')
        workers.at(-1).block();check(started===3,'PCM scheduled from its priming blocks')
      }else{
        check(playCalls===1&&workers.length===0,'Desktop media branch')
        media[0].onplaying()
      }
      check(sample(100)===frame&&frame.active&&count()===1&&frame.bands===fixed,'Shared post-fader stream analyser')
      const liveGain=gains.at(-1),firstTap=analyserNodes.at(-1)
      check(firstTap.owner===liveGain&&liveGain.edges.has(masterGain),'Never detach main music graph')
      const r=reads,attempts=unlocks
      for(let i=101;i<133;i++)sample(i)
      check(reads===r&&unlocks===attempts,'No FFT spam or context unlock while rendering')
      sample(134);sample(135)
      check(reads===r+1&&unlocks===attempts,'One bounded 30Hz read when the next window is due')
      streams.reactive(false)
      check(count()===0&&!frame.active&&liveGain.edges.has(masterGain)&&liveGain.edges.size===1,'Route exit detaches tap only')
      streams.reactive(true);sample(140)
      check(count()===1,'Reentry gets one tap')
      phase='pause';sync()
      check(!frame.active&&count()===0,'Pause immediately detaches while music can continue')
      phase='drive';sync();sample(180)
      check(count()===1,'Resume is lazy and safe')
      sample(220,false)
      check(count()===0&&!frame.active,'Reduced-motion consumer returns zeros')
      sample(260)
      saved.smooth=true;sync()
      check(count()===0&&!frame.active,'Project smooth/reduced motion preference')
      saved.smooth=false;sync();sample(300)
      check(count()===1,'Motion choice restored')
      audioCtx.state='suspended'
      for(const listener of [...listeners])listener()
      check(count()===0&&!frame.active,'OS audio interruption immediately disconnects the tap')
      audioCtx.state='running'
      for(const listener of [...listeners])listener()
      sample(340)
      check(count()===1,'OS resume lazy tap')
      streams.visibility(phase,false,true)
      check(count()===0&&!frame.active,'Blur releases tap even with background music')
      streams.visibility(phase)
      // A returning desktop or PCM stream needs a genuine playing indication.
      if(mobile){for(let i=0;i<3;i++)workers.at(-1).block()}else media[0].onplaying()
      sample(380)
      check(count()===1,'Visible again')
      online=false;dispatchEvent(new Event('offline'))
      check(count()===0&&!sample(420).active,'Offline returns silent visuals even with fallback audio')
      // A network failure must not impersonate a live stream. The
      // published offline originals, however, really play through the local
      // gain and can be analyzed without creating a media/PCM connection.
      const priorPlay=playCalls,priorWorkers=workers.length
      const originals=[]
      let previousTap=null
      for(const [i,id] of offlineOriginals.entries()){
        const button=document.querySelector('#rideStations [data-id="'+id+'"]')
        check(button&&button.dataset.localTrack===id,'Missing original station '+id)
        button.click()
        const got=sample(460+i*40)
        check(got===frame&&got.active&&got.bands===fixed&&count()===1&&analyserNodes.at(-1).owner===localGain&&radio.music,
          'Offline original must own only local post-fader tap: '+id)
        check(currentTrack===id&&saved.station===id,'Selected real offline track: '+id)
        const tap=analyserNodes.at(-1)
        check(tap!==previousTap&&(!previousTap||!previousTap.owner)&&got.pulse===0,'Retune resets onset history on the shared native gain')
        previousTap=tap
        check(playCalls===priorPlay&&workers.length===priorWorkers&&localGain.edges.has(speaker),'Original did not start a network stream')
        originals.push(id)
      }
      online=true
      streams.chooseLocal();sync()
      sample(460+offlineOriginals.length*40)
      check(frame.active&&analyserNodes.at(-1).owner===localGain&&radio.music,'Existing local soundtrack uses its music-only gain')
      saved.levels.music=0;streams.volume()
      check(count()===0&&!sample(500+offlineOriginals.length*40).active,'Zero fader detaches tap without stealing output')
      saved.levels.music=100;streams.volume();sample(540+offlineOriginals.length*40)
      check(count()===1,'Positive fader resumes local analysis')
      streams.visibility(phase,true)
      check(count()===0&&!sample(580+offlineOriginals.length*40).active,'Pagehide releases and late samples cannot reopen')
      streams.close()
      check(count()===0&&masterGain.edges.has(speaker)&&localGain.edges.has(speaker),'Closing does not cut an unrelated output edge')
      return {mobile,creates,reads,playCalls,started,stops,workerCloses,originals,frameStable:frame.bands===fixed}
    },{mobile,offlineOriginals})
    console.log(result)
    assert.equal(result.frameStable,true)
    assert.deepEqual(result.originals,offlineOriginals)
    assert.deepEqual(unexpected,[],'No external streams or metadata accessed')
    await context.close()
  }
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
