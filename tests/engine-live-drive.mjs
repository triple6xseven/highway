import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

// Actual RAF, Web Audio, touch events, controls, renderer and fixed-step physics.
// Isolated loopback fixture; Chromium's emulated phone / audio graph is not iOS,
// a subjective speaker listening test, an FPS benchmark, or physical hardware.
const root=fileURLToPath(new URL('../',import.meta.url))
const modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,cacheDir:root+'.local/engine-live-vite',logLevel:'error',server:{
  host:'127.0.0.1',port:0,open:false,hmr:false,watch:null,fs:{allow:[root,modules]}
}})
let browser,page
try{
  await server.listen()
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--autoplay-policy=user-gesture-required',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>s.close())
  // Passive bus meters only. Do not start/resume the context, select a car,
  // send input, alter time, or modify any of the game's mixer connections.
  await context.route('**/src/main.js*',async r=>{
    if(new URL(r.request().url()).origin!==origin)return r.abort()
    const res=await r.fetch()
    await r.fulfill({response:res,body:(await res.text())+`
let liveMeters
window.driveSoundSample=()=>{
  const flags={ctx:radio.ctx?.state??'none',music:radio.music,sfx:radio.sfx,driving:radio.driving,time:radio.ctx?.currentTime??0}
  if(!radio.g)return flags
  if(!liveMeters)liveMeters=[radio.g.buses.engine,radio.g.effects,radio.g.radio].map(bus=>{
    const a=radio.ctx.createAnalyser();a.fftSize=2048;bus.connect(a)
    const b=new Float32Array(a.fftSize)
    return ()=>{a.getFloatTimeDomainData(b);let power=0;for(const x of b)power+=x*x;return Math.sqrt(power/b.length)}
  })
  const [engine,effects,score]=liveMeters.map(read=>read())
  return {...flags,engine,effects,score}
}
`})
  })
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',music:true,effects:true,muted:true,
      backgroundMusic:false,station:'',track:'classic',quality:'eco',view:'chase',handling:'sport',control:'touch',
      variant:0,meter:true,meterMode:'number',weather:'clear'}))
    window.touchEvidence=[]
    document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&e.isTrusted)window.touchEvidence.push(e.target.closest('[id]')?.id)},true)
  })
  page=await context.newPage()
  page.setDefaultTimeout(75000)
  const errors=[],bad=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  page.on('response',r=>{if(new URL(r.url()).origin===origin&&r.status()>=400)bad.push([r.status(),new URL(r.url()).pathname])})
  const cdp=await context.newCDPSession(page)
  const el=id=>page.locator('#'+id)
  const tap=id=>el(id).tap()
  async function hold(id){
    await el(id).scrollIntoViewIfNeeded()
    const box=await el(id).boundingBox()
    assert(box,'No touch target: '+id)
    const x=box.x+box.width/2,y=box.y+box.height/2
    assert(await page.evaluate(([id,x,y])=>document.getElementById(id).contains(document.elementFromPoint(x,y)),[id,x,y]),'Obstructed touch target: '+id)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]})
  }
  const up=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  const checkMix=async(music,sfx)=>{
    await page.waitForFunction(([m,s])=>{
      const a=driveSoundSample()
      // Engine meter excepted: it is deliberately before its mute gate.
      return a.driving&&a.music===m&&a.sfx===s&&
        (m?a.score>.0005:a.score<.00005)&&(s?a.effects>.0001:a.effects<.00005)
    },[music,sfx])
  }
  const report=()=>page.evaluate(()=>{
    const r=highwayReport(),p=r.physics??{}
    return {phase:r.phase,variant:r.variant,ticks:r.ticks,speed:r.speed,metres:r.metres,rpm:p.rpm,
      throttle:p.throttle,brake:p.brake,hits:r.hits,location:r.city?.spot,draws:r.draws,triangles:r.triangles,...driveSoundSample()}
  })
  const soundMenu=async()=>{await tap('pause');await tap('soundTab')}
  await page.goto(url)
  // Playwright's default page.evaluate executes with a DevTools user gesture;
  // explicitly disable it before the very first touch and run the real game.
  const unactivated=async exp=>(await cdp.send('Runtime.evaluate',{expression:exp,returnByValue:true,userGesture:false})).result.value
  const deadline=Date.now()+75000
  while(!await unactivated('window.highwayReport?.().draws>0')){
    assert(Date.now()<deadline,'Menu did not draw')
    await new Promise(resolve=>setTimeout(resolve,70))
  }
  assert.equal(await unactivated('window.touchEvidence.length'),0)
  assert.notEqual(await unactivated('driveSoundSample().ctx'),'running','Audio should not be running before the first gesture')
  await tap('sound') // Real menu unmute creates the context inside the trusted click.
  await page.waitForFunction(()=>driveSoundSample().ctx==='running')
  await tap('openGarage')
  await tap('next')
  const car=await el('model').innerText(),voice=await page.locator('#revEngine small').innerText()
  assert(car&&voice)
  await hold('revEngine')
  await page.waitForFunction(()=>driveSoundSample().ctx==='running'&&driveSoundSample().engine>.001&&parseInt(document.querySelector('#revEngine b').textContent)>2200)
  const garage=await report()
  await up()
  await page.waitForFunction(()=>!document.querySelector('#revEngine').classList.contains('running'))
  await tap('select')
  await tap('city')
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().city&&driveSoundSample().driving)
  assert.equal(await el('hud').isVisible(),true)
  assert.equal(await el('fps').getAttribute('data-mode'),'number')
  assert.equal(await page.locator('#fps small').isHidden(),true)
  assert.equal((await report()).variant,garage.variant,'Car selected in garage must enter City')
  await hold('gas')
  await page.waitForFunction(()=>{const r=highwayReport(),s=driveSoundSample();return r.speed>6&&r.physics.throttle>.6&&s.engine>.002&&s.effects>.001})
  const gas=await report()
  await up()
  await page.waitForFunction(()=>highwayReport().physics.throttle<.12)
  const lift=await report()
  await hold('brake')
  await page.waitForFunction(max=>{const r=highwayReport();return r.physics.brake>.28&&r.speed<max*.75},gas.speed)
  const brake=await report()
  await up()
  assert(gas.ticks>0&&brake.ticks>gas.ticks&&brake.metres>0&&gas.draws>0&&gas.triangles>0)
  await checkMix(true,true)
  await soundMenu();await tap('effects');await tap('resume')
  await checkMix(true,false)
  await soundMenu();await tap('effects');await tap('music');await tap('resume')
  await checkMix(false,true)
  await soundMenu();await tap('muteAll');await tap('resume')
  await checkMix(false,false)
  await soundMenu();await tap('muteAll');await tap('resume')
  await checkMix(false,true) // Previous music preference is not accidentally reset.
  const touch=await page.evaluate(()=>window.touchEvidence)
  for(const id of ['revEngine','gas','brake'])assert(touch.includes(id),'Missing trusted touch: '+id)
  assert.deepEqual(errors,[]);assert.deepEqual(bad,[])
  console.log(JSON.stringify({car,voice,garage,gas,lift,brake,touchCount:touch.length,errors,bad},null,2))
  console.log('PASS: offline garage audition, City touch throttle/lift/brake, FPS-only HUD, engine/score/mute routing; real RAF and Web Audio in phone-profile Chromium.')
}catch(err){
  if(page)console.error('At failure',await page.evaluate(()=>{const r=window.highwayReport?.();return {phase:r?.phase,speed:r?.speed,physics:r?.physics,loc:r?.city?.spot,a:window.driveSoundSample?.(),touch:window.touchEvidence}}).catch(()=>null))
  throw err
}finally{
  await browser?.close()
  await server.close()
}
