import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'
import {radioStations,stationURL} from '../src/radio-stations.js'
import {stationArt} from '../src/station-art.js'

// Default: deterministic browser test without third-party calls.
// --live: additionally check the provider with the same worker iOS uses.
const legacy=['chillsynth','plaza','chillhop','nightride','datawave','spacesynth',
  'd-notive','darksynth','horrorsynth','ebsm','rekt','rektify','rektory']
const ids=Object.keys(radioStations)
const added=ids.filter(id=>id.startsWith('flux-'))
const retired=['iron-circuit','black-signal','ghost-port','sunset-relay','violet-coast','neon-horizon','lunar-drive','afterhours-bay',
  'drift-pulse','apex-current','redline-signal','midnight-boost','asphalt-velocity']
const playlists=['sunset-session','midnight-city','club-drift','future-synth','drift-phonk']
assert.deepEqual(ids,[...legacy,...added,...playlists])
assert.equal(ids.length,28)
assert.equal(new Set([...ids,'classic','afterglow'].map(stationArt)).size,30)
for(const id of retired){assert.equal(stationURL(id),null);assert.equal(radioStations[id],undefined)}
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
  browser=await chromium.launch(process.platform==='win32'?{channel:'chromium'}:{executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
  const ctx=await browser.newContext({...devices['Pixel 7'],viewport:{width:320,height:568},
    deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await ctx.route('**/radio-catalog-fixture',r=>r.fulfill({contentType:'text/html',body:`
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <link rel="stylesheet" href="/src/style.css">
    <div id="options"><button id="nightCircuit" aria-pressed="false"></button><button id="rememberRadio"></button><div id="stations"></div></div>
    <main id="hud">
      <button id="radioGesture"><span class="fmSlide">‹ ♪ ›</span><span class="fmLabel"><i></i><b><small></small><strong></strong></b></span></button>
      <section id="radioPicker" hidden>
        <header><button id="rideNightCircuit" aria-pressed="false">Night Circuit</button><button aria-label="Close radio stations">Close</button></header>
        <div id="receiver">
          <div id="radioArt"></div>
          <div id="radioIdentity"><span></span><b></b><small></small></div>
          <div class="tuner"><button id="prevFM"></button><button id="toggleFM"></button><button id="nextFM"></button></div>
        </div><div id="rideStations"></div>
      </section>
      <div id="radioCard" hidden><b></b><span></span></div>
    </main>
    <p id="radioStatus"></p><button id="radioGestureSetting">Radio swipe shortcut</button>
    <button id="radioStationName">Station name &amp; icon on HUD</button><button id="backgroundMusic"></button><p id="backgroundHint"></p>`}))
  const page=await ctx.newPage()
  await page.goto(url+'radio-catalog-fixture')
  await page.evaluate(async()=>{
    const {installStreams}=await import('/src/streams.js')
    const stats={played:[],tracks:[],saved:[],metadata:[],muted:[],pageSound:[],playPlan:[]}
    Object.defineProperty(navigator,'onLine',{configurable:true,value:true})
    // Replace external playback but exercise the same press, stream and retry paths.
    HTMLMediaElement.prototype.play=function(){
      stats.played.push(this.src)
      const error=stats.playPlan.shift()
      if(error==='pending')return new Promise(()=>{})
      if(error)return Promise.reject(new DOMException(error,error))
      queueMicrotask(()=>this.onplaying?.())
      return Promise.resolve()
    }
    HTMLMediaElement.prototype.pause=HTMLMediaElement.prototype.load=function(){}
    window.EventSource=class{constructor(url){stats.metadata.push(url)}close(){}}
    const saved={station:'',muted:true,track:'afterglow',effects:false,levels:{music:1}}
    let streams
    const sync=()=>streams.update('drive')
    streams=installStreams({saved,sync,save:()=>stats.saved.push({...saved}),
      radio:{unlock(){},listen(){},setPageSound:(output,effects)=>stats.pageSound.push([output,effects]),
        close(){},set:local=>stats.muted.push(!local),
        setTrack:track=>stats.tracks.push(track),setMenuMusic(){}},notify(){}})
    sync()
    window.radioTest={saved,stats,streams,sync}
  })
  // Route defaults, filters and memory are controls, not user playback gestures.
  // With mute/zero fader they must not instantiate a decoder, even on Orbital.
  await page.evaluate(()=>{
    const {saved,streams,sync}=radioTest
    saved.levels.music=0
    streams.orbital(true); sync(); streams.orbital(true); sync()
  })
  assert.equal(await page.locator('#stations [data-id="ebsm"]').getAttribute('aria-pressed'),'true')
  await page.evaluate(()=>{
    const {saved,streams,sync}=radioTest
    saved.muted=false
    sync() // The zero fader alone still blocks music.
    streams.orbital(false); sync()
    saved.muted=true
    saved.levels.music=1
    sync()
  })
  assert.equal(await page.locator('#stations [data-id="chillsynth"]').getAttribute('aria-pressed'),'true')
  await page.locator('#rememberRadio').evaluate(b=>b.click())
  assert.equal(await page.evaluate(()=>radioTest.saved.radioPreset),'chillsynth')
  await page.locator('#rememberRadio').evaluate(b=>b.click())
  assert.equal(await page.evaluate(()=>Object.hasOwn(radioTest.saved,'radioPreset')),false)
  await page.locator('#nightCircuit').evaluate(b=>b.click())
  assert.equal(await page.locator('#stations [data-id="chillsynth"]').evaluate(b=>b.hidden),true)
  assert.equal(await page.locator('#stations button:not([hidden])').count(),8)
  assert.equal(await page.locator('#rideStations button:not([hidden])').count(),8)
  assert.equal(await page.locator('#rideNightCircuit').getAttribute('aria-pressed'),'true')
  await page.locator('#rideNightCircuit').evaluate(b=>b.click())
  assert.equal(await page.locator('#nightCircuit').getAttribute('aria-pressed'),'false')
  assert.deepEqual(await page.evaluate(()=>radioTest.stats.played),[])
  assert.deepEqual(await page.locator('#stations button').evaluateAll(nodes=>nodes.map(b=>b.dataset.id)),ids)
  assert.deepEqual(await page.locator('#rideStations button').evaluateAll(nodes=>nodes.map(b=>b.dataset.id||b.dataset.track)),
    [...ids,'classic','afterglow'])
  assert.equal(await page.evaluate(()=>radioTest.saved.station),'chillsynth')
  assert.match(await page.locator('#radioStatus').textContent(),/Chillsynth.*Muted/)
  const dial=page.locator('#radioGesture')
  const compact=dial.locator('.fmSlide')
  const readout=dial.locator('.fmLabel')
  assert.equal(await readout.isVisible(),true)
  assert.equal(await compact.isHidden(),true)
  assert.equal(await readout.locator('svg').count(),1)
  assert.equal(await readout.locator('small').textContent(),'MUTED')
  assert.equal(await readout.locator('strong').textContent(),'Chillsynth')
  assert.equal(await page.locator('#radioStationName').getAttribute('aria-pressed'),'true')
  assert.equal(await page.evaluate(()=>Object.hasOwn(radioTest.saved,'stationLabel')),false)

  // Existing explicit choices are not overwritten by an upgrade, and the
  // Sound display controls don't enable music or touch the volume/mute state.
  await page.evaluate(()=>{
    radioTest.saved.stationLabel=false
    radioTest.sync()
  })
  assert.equal(await readout.isHidden(),true)
  assert.equal(await compact.isVisible(),true)
  assert.equal(await compact.locator('svg path').getAttribute('d'),await readout.locator('svg path').getAttribute('d'))
  // A station change updates both representations while staying muted.
  const oldArt=await compact.locator('svg path').getAttribute('d')
  await page.evaluate(()=>{radioTest.saved.station='ebsm';radioTest.sync()})
  assert.notEqual(await compact.locator('svg path').getAttribute('d'),oldArt)
  assert.equal(await compact.locator('svg path').getAttribute('d'),await readout.locator('svg path').getAttribute('d'))
  await page.evaluate(()=>{radioTest.saved.station='chillsynth';radioTest.sync()})
  await page.evaluate(()=>{
    radioTest.saved.hideRadioGesture=true
    radioTest.sync()
  })
  assert.equal(await dial.isHidden(),true)
  await page.locator('#radioGestureSetting').evaluate(b=>b.click())
  assert.equal(await compact.isVisible(),true)
  await page.locator('#radioStationName').evaluate(b=>b.click())
  assert.equal(await readout.isVisible(),true)
  // Crowded automatic layout shrinks the button, rather than discarding
  // its station artwork or changing the user's preference.
  await dial.evaluate(e=>e.classList.add('compactDock'))
  assert.equal(await readout.isHidden(),true)
  assert.equal(await compact.locator('svg').isVisible(),true)
  assert.equal(await compact.locator('svg path').getAttribute('d'),oldArt)
  await dial.evaluate(e=>e.classList.remove('compactDock'))
  assert.equal(await readout.isVisible(),true)
  assert.deepEqual(await page.evaluate(()=>radioTest.stats.played),[])
  assert.deepEqual(await page.evaluate(()=>{
    const {muted,music,levels,backgroundMusic,station}=radioTest.saved
    return {muted,music,levels,backgroundMusic,station}
  }),{muted:true,music:true,levels:{music:1},backgroundMusic:undefined,station:'chillsynth'})
  await dial.evaluate(b=>b.click())
  await page.locator('#rideStations [data-id="flux-techno"]').evaluate(b=>b.click())
  assert.equal(await page.locator('#radioPicker').isHidden(),true)
  assert.equal(await page.locator('#stations [data-id="flux-techno"]').getAttribute('aria-pressed'),'true')
  assert.match(await page.locator('#radioStatus').textContent(),/FluxFM.*Techno Underground.*LIVE/)
  assert.equal(await readout.locator('small').textContent(),'ON AIR')
  assert.equal(await readout.locator('strong').textContent(),'Techno Underground')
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
  assert.equal(await readout.locator('small').textContent(),'OFFLINE')
  assert.equal(await readout.locator('strong').textContent(),'Classic')
  assert.equal(await page.evaluate(()=>radioTest.stats.tracks.at(-1)),'classic')
  assert.equal(await page.evaluate(()=>radioTest.saved.station),'flux-beach-house')
  assert.equal(await page.evaluate(()=>radioTest.stats.muted.at(-1)),false)
  await page.locator('#rideStations [data-track="afterglow"]').evaluate(b=>b.click())
  assert.equal(await page.evaluate(()=>radioTest.saved.station),'')
  assert.equal(await page.evaluate(()=>radioTest.stats.tracks.at(-1)),'afterglow')
  // The pill is the only radio HUD control. Its receiver retains mute and
  // returns focus to the opener when the driver dismisses it.
  assert.equal(await page.locator('#tune').count(),0)
  await dial.evaluate(b=>b.click())
  await page.locator('#toggleFM').evaluate(b=>b.click())
  assert.equal(await page.evaluate(()=>radioTest.saved.music),false)
  assert.equal(await readout.locator('small').textContent(),'MUTED')
  await page.locator('#radioPicker [aria-label="Close radio stations"]').evaluate(b=>b.click())
  assert.equal(await page.locator('#radioPicker').isHidden(),true)
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'radioGesture')
  const native=await ctx.newCDPSession(page)
  const picker=page.locator('#radioPicker')
  const state=()=>page.evaluate(()=>({station:radioTest.saved.station,writes:radioTest.stats.saved.length}))
  async function finger(dx,dy,cancel=false,cue,interrupt){
    const box=await dial.boundingBox()
    const id=1,x=box.x+box.width/2,y=box.y+box.height/2
    const fingerAt=(type,x,y)=>native.send('Input.dispatchTouchEvent',{
      type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x,y,id}]
    })
    await fingerAt('touchStart',x,y)
    if(dx||dy){
      await fingerAt('touchMove',x+dx*.6,y+dy*.6)
      await fingerAt('touchMove',x+dx,y+dy)
    }
    if(cue)assert.equal(await dial.getAttribute('data-swipe'),cue)
    if(interrupt)await interrupt()
    await fingerAt(cancel?'touchCancel':'touchEnd')
  }
  for(const [width,height] of [[320,568],[667,375]]){
    await page.setViewportSize({width,height})
    const before=await state()
    assert.equal(before.station,'')
    assert.equal(await readout.evaluate(node=>['::before','::after'].every(side=>
      getComputedStyle(node,side).content!=='none'&&getComputedStyle(node,side).borderRightWidth!=='0px')),true)
    await finger(-34,3,false,'left')
    assert.deepEqual(await state(),{station:'chillsynth',writes:before.writes+1})
    assert(await picker.isHidden(),'Swipe must not open the receiver')
    await finger(35,0,false,'right')
    assert.deepEqual(await state(),{station:'',writes:before.writes+2})
    await finger(-7,37)
    await finger(-35,0,true)
    assert.deepEqual(await state(),{station:'',writes:before.writes+2})
    assert(await picker.isHidden(),'Vertical or cancelled contact must not open the receiver')
    await finger(3,3)
    await picker.waitFor({state:'visible'})
    await picker.locator('[aria-label="Close radio stations"]').evaluate(b=>b.click())
    assert(await picker.isHidden(),'A tap still opens the receiver, and Close dismisses it')
  }
  // Keep the physical contact down throughout these round trips. Guarding
  // only on the current mode at release is insufficient after drive resumes.
  const interrupted={
    pause:()=>page.evaluate(()=>{radioTest.streams.update('pause');radioTest.sync()}),
    rotate:()=>page.evaluate(()=>dispatchEvent(new Event('orientationchange'))),
    hideWidget:()=>page.evaluate(()=>{
      radioTest.saved.hideRadioGesture=true;radioTest.sync()
      radioTest.saved.hideRadioGesture=false;radioTest.sync()
    }),
    blur:()=>page.evaluate(()=>{
      radioTest.streams.visibility('drive',false,true)
      radioTest.streams.visibility('drive')
    }),
    pagehide:async()=>{
      const states=await page.evaluate(()=>{
        const {streams,stats}=radioTest
        streams.visibility('drive',true)
        const hidden=stats.pageSound.at(-1)
        streams.visibility('drive') // A delayed focus is not a cache restore.
        const lateFocus=stats.pageSound.at(-1)
        streams.restore() // Called only for persisted pageshow in the game.
        streams.visibility('drive')
        return [hidden,lateFocus,stats.pageSound.at(-1)]
      })
      assert.deepEqual(states,[[false,false],[false,false],[true,true]])
    }
  }
  // A mobile viewport may change orientation without an orientation event
  // (for example app/window resizing). Keep every test starting in landscape.
  const resizeOnly=(width,height)=>native.send('Emulation.setDeviceMetricsOverride',
    {width,height,deviceScaleFactor:1,mobile:true,screenOrientation:{type:'portraitPrimary',angle:0}})
  interrupted.resize=()=>resizeOnly(375,667)
  for(const [cause,interrupt] of Object.entries(interrupted)){
    await resizeOnly(667,375)
    const before=await state()
    await finger(-36,1,false,'left',interrupt)
    assert.deepEqual(await state(),before,cause+' during a swipe must not save a new station')
    assert.equal(await dial.getAttribute('data-swipe'),null)
    await resizeOnly(667,375)
    await finger(1,1,false,undefined,interrupt)
    assert(await picker.isHidden(),cause+' during a tap must not open the picker on release')
    await finger(1,1)
    await picker.waitFor({state:'visible'})
    await picker.locator('[aria-label="Close radio stations"]').evaluate(b=>b.click())
  }
  // The UI can miss every terminal event without a navigation/blur.
  // Drop only the browser's real contact end in the fixture; subsequent
  // primary touch proves the prior native touch group is finished.
  await resizeOnly(667,375)
  await page.evaluate(()=>{
    window.dropRadioTerminals=false
    window.radioDowns=[]
    for(const name of ['pointerup','pointercancel','lostpointercapture']){
      window.addEventListener(name,e=>{
        if(window.dropRadioTerminals&&e.isTrusted&&e.pointerType==='touch')e.stopImmediatePropagation()
      },true)
    }
    window.addEventListener('pointerdown',e=>{
      if(e.isTrusted)window.radioDowns.push([e.pointerType,e.isPrimary])
    },true)
  })
  const box=await dial.boundingBox()
  const origin={id:81,x:box.x+box.width/2,y:box.y+box.height/2}
  const moved={...origin,x:origin.x-34}
  const elsewhere={id:82,x:650,y:365}
  assert(await page.evaluate(({x,y})=>!document.getElementById('radioGesture').contains(document.elementFromPoint(x,y)),elsewhere),'Recovery touch targets outside radio')
  const touch=(type,...touchPoints)=>native.send('Input.dispatchTouchEvent',{type,touchPoints})
  const lost=async()=>{
    await page.evaluate(()=>{window.dropRadioTerminals=true})
    await touch('touchEnd')
    await page.evaluate(()=>{window.dropRadioTerminals=false})
  }
  const expired=await state()
  await touch('touchStart',origin)
  await touch('touchMove',moved)
  assert.equal(await dial.getAttribute('data-swipe'),'left')
  await lost()
  assert.equal(await dial.getAttribute('data-swipe'),'left','Witness that the lost terminal leaves the old swipe armed')
  await touch('touchStart',elsewhere)
  assert.equal(await dial.getAttribute('data-swipe'),null,'Fresh primary touch away from the radio retires the abandoned swipe')
  await touch('touchEnd')
  assert.deepEqual(await state(),expired,'Abandoned swipe must never tune')
  await touch('touchStart',origin)
  await touch('touchMove',moved)
  await lost()
  await touch('touchStart',{...origin,id:83})
  await touch('touchMove',{...moved,id:83})
  await touch('touchEnd')
  assert.deepEqual(await state(),{station:'chillsynth',writes:expired.writes+1},'Fresh primary touch directly on radio must rearm, then tune once')
  assert(await picker.isHidden())
  assert.equal(await dial.getAttribute('data-swipe'),null)
  // A real secondary touch is not evidence that the first finger has
  // lifted. Keep the primary gesture and commit only its own release.
  const second=await state()
  await touch('touchStart',origin)
  await touch('touchMove',{...origin,x:origin.x+35})
  await touch('touchStart',{...origin,x:origin.x+35},elsewhere)
  assert.equal(await dial.getAttribute('data-swipe'),'right','Legitimate secondary touch must not cancel the original radio swipe')
  await touch('touchEnd',{...origin,x:origin.x+35})
  await touch('touchEnd')
  assert.deepEqual(await state(),{station:'',writes:second.writes+1})
  assert(await page.evaluate(()=>radioDowns.some(([type,primary])=>type==='touch'&&!primary)), 'Native secondary touch observed')
  // An unrelated fresh touch cannot cancel an independent mouse/pen owner.
  const independent=await state()
  await page.mouse.move(origin.x,origin.y)
  await page.mouse.down()
  await page.mouse.move(origin.x-35,origin.y)
  assert.equal(await dial.getAttribute('data-swipe'),'left')
  await touch('touchStart',elsewhere)
  await touch('touchEnd')
  assert.equal(await dial.getAttribute('data-swipe'),'left','Touch must not cancel a mouse-owned swipe')
  await page.mouse.up()
  assert.deepEqual(await state(),{station:'chillsynth',writes:independent.writes+1})
  await dial.evaluate((node,{x,y})=>{
    const pen=(type,px)=>node.dispatchEvent(new PointerEvent(type,{pointerId:211,pointerType:'pen',isPrimary:true,button:0,buttons:1,clientX:px,clientY:y,bubbles:true}))
    pen('pointerdown',x);pen('pointermove',x+35)
  },origin)
  assert.equal(await dial.getAttribute('data-swipe'),'right')
  await touch('touchStart',elsewhere)
  await touch('touchEnd')
  assert.equal(await dial.getAttribute('data-swipe'),'right','Touch must not cancel a pen-owned swipe')
  await dial.evaluate((node,{x,y})=>node.dispatchEvent(new PointerEvent('pointerup',{pointerId:211,pointerType:'pen',isPrimary:true,button:0,clientX:x+35,clientY:y,bubbles:true})),origin)
  assert.deepEqual(await state(),{station:'',writes:independent.writes+2})
  assert(await picker.isHidden())

  const beforeArrowKeys=await state()
  await dial.focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowLeft')
  assert.deepEqual(await state(),beforeArrowKeys,'The HUD pill leaves the driving arrow keys alone')
  // The actual HUD behavior must distinguish autoplay policy from a
  // station failure, including when a real trusted input retries playback.
  const recovered=page.locator('#radioStatus')
  const playCount=()=>page.evaluate(()=>radioTest.stats.played.length)
  const armed=await playCount()
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'onLine',{value:true})
    dispatchEvent(new Event('online'))
    radioTest.stats.playPlan.push('NotAllowedError','NotSupportedError')
  })
  await page.locator('#stations [data-id="flux-techno"]').evaluate(b=>b.click())
  assert.equal(await recovered.textContent(),'Tap to start radio')
  assert.equal(await playCount(),armed+1)
  await page.keyboard.press('KeyX')
  assert.equal(await playCount(),armed+2)
  assert.match(await recovered.textContent(),/Techno Underground.*Classic offline/)
  assert.equal(await readout.locator('strong').textContent(),'Classic')
  assert.equal(await page.evaluate(()=>radioTest.saved.station),'flux-techno')
  await page.keyboard.press('KeyX')
  assert.equal(await playCount(),armed+2,'A failed stream should not retry on unrelated gestures')

  await page.evaluate(()=>radioTest.stats.playPlan.push('NotAllowedError','NotAllowedError'))
  await page.locator('#stations [data-id="flux-beach-house"]').evaluate(b=>b.click())
  assert.equal(await recovered.textContent(),'Tap to start radio')
  await page.keyboard.press('KeyX')
  assert.equal(await recovered.textContent(),'Tap to start radio','An autoplay denial stays retryable')
  await page.keyboard.press('KeyX')
  assert.match(await recovered.textContent(),/Berlin Beach House.*LIVE/)

  // A retry can instead sit on a pending network/decoder promise forever.
  // Advancing the browser clock, not the real network, proves the bound.
  await page.clock.install()
  await page.evaluate(()=>radioTest.stats.playPlan.push('NotAllowedError','pending'))
  await page.locator('#stations [data-id="flux-techno"]').evaluate(b=>b.click())
  assert.equal(await recovered.textContent(),'Tap to start radio')
  await page.keyboard.press('KeyX')
  assert.match(await recovered.textContent(),/Techno Underground.*Connecting/)
  await page.clock.fastForward(12010)
  assert.match(await recovered.textContent(),/Techno Underground.*Classic offline/)
  // The two built-in soundtracks must not allocate a stream or metadata
  // request even after a failed provider attempt and with the network offline.
  const before=await page.evaluate(()=>({played:radioTest.stats.played.length,metadata:radioTest.stats.metadata.length}))
  await page.evaluate(()=>Object.defineProperty(navigator,'onLine',{value:false}))
  assert.equal(await page.locator('#rideStations [data-local-track]').count(),0)
  for(const id of ['classic','afterglow']){
    await dial.evaluate(b=>b.click())
    await page.locator('#rideStations [data-track="'+id+'"]').evaluate(b=>b.click())
    assert.equal(await page.evaluate(()=>radioTest.stats.tracks.at(-1)),id)
    assert.equal(await readout.locator('small').textContent(),'LOCAL')
    assert.equal(await readout.locator('strong').textContent(),id==='classic'?'Classic':'Afterglow')
    assert.equal(await readout.locator('svg path').getAttribute('d'),stationArt(id).match(/<path d="([^"]+)"/)[1])
    assert.equal(await page.locator('#rideStations [data-track="'+id+'"]').getAttribute('aria-pressed'),'true')
  }
  assert.deepEqual(await page.evaluate(()=>({played:radioTest.stats.played.length,metadata:radioTest.stats.metadata.length})),before)
  const persisted=await page.evaluate(async()=>{
    const {radioPreset}=await import('/src/radio-preset.js')
    const saved={radioPreset:'asphalt-velocity'};const p=radioPreset(saved)
    p.orbital(true);return saved.station
  })
  assert.equal(persisted,'chillsynth')
  await ctx.close()
  console.log('Radio catalog: 23 live stations, three CC0 playlists, two original bundled playlists and two preserved built-in soundtracks; retired IDs and memory migration, Orbital preset, Night Circuit filter, memory opt-in/out, mute/default, full/compact/hidden HUD, tuning, two phone layouts, offline/local tracks, trusted gestures across pause/rotate/widget-hide/blur/pagehide, abandoned primary recovery with secondary/mouse/pen preservation, untouched steering keys and classification of trusted playback retries passed.')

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
