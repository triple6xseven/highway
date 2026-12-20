import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

// Actual City controls, fixed-step physics and Web Audio. A passive probe
// reads the mixer but never drives the game or changes the playback routing.
const root=fileURLToPath(new URL('../',import.meta.url))
const modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,cacheDir:root+'.local/nitro-live-vite',logLevel:'error',server:{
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
  await context.routeWebSocket('**/*',socket=>socket.close())
  await context.route('**/src/main.js*',async r=>{
    if(new URL(r.request().url()).origin!==origin)return r.abort()
    const res=await r.fetch()
    await r.fulfill({response:res,body:(await res.text())+`
let boostMeter
window.nitroLive=()=>{
  const flags={ctx:radio.ctx?.state??'none',music:radio.music,sfx:radio.sfx,driving:radio.driving,time:radio.ctx?.currentTime??0}
  if(!radio.g)return flags
  if(!boostMeter)boostMeter=[radio.g.buses.boost,radio.g.effects,radio.g.radio,radio.g.buses.engine].map(bus=>{
    const a=radio.ctx.createAnalyser();a.fftSize=1024;bus.connect(a)
    const b=new Float32Array(a.fftSize)
    return ()=>{a.getFloatTimeDomainData(b);let power=0;for(const x of b)power+=x*x;return Math.sqrt(power/b.length)}
  })
  const [boost,effects,score,engine]=boostMeter.map(read=>read())
  return {...flags,boost,effects,score,engine}
}
`})
  })
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',music:true,effects:true,muted:true,
      backgroundMusic:false,station:'',track:'afterglow',quality:'eco',view:'chase',handling:'sport',control:'touch',
      variant:1,weather:'clear',cityChallenges:false,cityPark:{x:-480,z:220,altitude:0,azimuth:0,spot:'drift',ridge:0,climb:0}}))
    window.nitroTouches=[]
    document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&e.isTrusted)window.nitroTouches.push(e.target.closest('[id]')?.id)},true)
  })
  page=await context.newPage()
  page.setDefaultTimeout(75000)
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const cdp=await context.newCDPSession(page)
  const el=id=>page.locator('#'+id),tap=id=>el(id).tap()
  async function hold(id){
    const box=await el(id).boundingBox()
    assert(box,'No touch target: '+id)
    const x=box.x+box.width/2,y=box.y+box.height/2
    assert(await page.evaluate(([id,x,y])=>document.getElementById(id).contains(document.elementFromPoint(x,y)),[id,x,y]),'Obstructed touch target: '+id)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]})
  }
  const up=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  const report=()=>page.evaluate(()=>{
    const r=highwayReport()
    return {phase:r.phase,variant:r.variant,ticks:r.ticks,speed:r.speed,nitro:r.nitro,tank:r.tank,hits:r.hits,location:r.city?.spot,draws:r.draws,...nitroLive()}
  })
  const firstReady=async exp=>(await cdp.send('Runtime.evaluate',{expression:exp,returnByValue:true,userGesture:false})).result.value
  await page.goto(url)
  const deadline=Date.now()+75000
  while(!await firstReady('window.highwayReport?.().draws>0')){
    assert(Date.now()<deadline,'Menu did not draw')
    await new Promise(resolve=>setTimeout(resolve,70))
  }
  assert.notEqual(await firstReady('nitroLive().ctx'),'running')
  await tap('sound')
  await page.waitForFunction(()=>nitroLive().ctx==='running')
  await tap('city')
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city&&nitroLive().ctx==='running')
  const idle=await report()
  await hold('nitro')
  await page.waitForFunction(()=>{const r=highwayReport(),a=nitroLive();return r.nitro>.5&&a.boost>.012&&a.engine>.001&&a.score>.0005})
  const boost=await report()
  await up()
  await page.waitForFunction(()=>highwayReport().nitro<.07&&nitroLive().boost<.003)
  const lift=await report()
  await tap('pause')
  await page.waitForFunction(()=>!nitroLive().driving&&nitroLive().effects<.003&&nitroLive().boost<.002)
  const pause=await report()
  await tap('soundTab')
  await tap('effects')
  await tap('resume')
  await page.waitForFunction(()=>nitroLive().driving&&!nitroLive().sfx&&nitroLive().score>.0005)
  await hold('nitro')
  await page.waitForFunction(()=>{const r=highwayReport(),a=nitroLive();return r.nitro>.5&&a.boost<.001&&a.effects<.001&&a.score>.0005})
  const muted=await report()
  await up()
  const touches=await page.evaluate(()=>window.nitroTouches)
  assert.equal(touches.filter(x=>x==='nitro').length,2)
  assert(boost.ticks>idle.ticks&&boost.draws>0&&boost.tank<idle.tank)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({idle,boost,lift,pause,muted,touches,errors},null,2))
}catch(err){
  if(page)console.error('At failure',await page.evaluate(()=>{const r=window.highwayReport?.();return {phase:r?.phase,speed:r?.speed,nitro:r?.nitro,a:window.nitroLive?.(),touch:window.nitroTouches}}).catch(()=>null))
  throw err
}finally{
  await browser?.close()
  await server.close()
}
