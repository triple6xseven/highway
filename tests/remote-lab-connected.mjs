// Local two-browser device lab through the real relay Worker fixture.
// A Chromium mobile viewport is NOT a physical iPhone benchmark.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {localRelay} from './local-relay.js'
import {checkpoint} from '../src/checkpoint.js'
import {Race} from '../src/race.js'
import {passStorageKey} from '../src/mountain-contract.js'
const bridge=process.env.VITE_HIGHWAY_BRIDGE
assert.match(bridge??'',/^ws:\/\/127\.0\.0\.1:\d+\/v1\/$/,'build and run with loopback relay')
const relay=await localRelay(),root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const browsers=[],errors=[],writes=[]
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  async function client(mobile){
    const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
    browsers.push(browser)
    const ctx=await browser.newContext({...mobile?phone:{},viewport:mobile?{width:667,height:308}:{width:920,height:700},
      deviceScaleFactor:1,serviceWorkers:'block'})
    await ctx.route('**/*',r=>{if(r.request().method()!=='GET')writes.push(r.request().method());return new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort()})
    await ctx.routeWebSocket('**/*',s=>s.url().startsWith(bridge)?relay.upgrade(s):s.close())
    await ctx.addInitScript(()=>{
      Object.defineProperty(navigator,'onLine',{value:false})
      Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
        variant:0,view:'chase',control:'touch',handling:'sport',weather:'clear',
        cityPark:{x:684,z:-678,altitude:0,azimuth:0,spot:'glass',ridge:0,climb:0},
        graphics:{adaptiveQuality:false,target:'30',resolution:60,aa:'fxaa'}}))
    })
    const p=await ctx.newPage();p.setDefaultTimeout(90000)
    p.on('pageerror',e=>errors.push(e.message))
    await p.goto(addr);await p.waitForFunction(()=>window.highwayReport?.().draws>0)
    await p.locator('#settings').click()
    for(let i=0;i<10;i++)await p.locator('#helpTab').click()
    await p.locator('#remoteLab').waitFor({state:'visible'})
    return p
  }
  const op=await client(false),device=await client(true)
  const el=(p,id)=>p.locator('#'+id),wait=(p,fn,arg)=>p.waitForFunction(fn,arg,{polling:100})
  const snapshot=p=>p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])))
  const savedRide=checkpoint(new Race(224,0))
  assert(savedRide,'Fixture has a real checkpoint')
  await device.evaluate(({savedRide,pbKey})=>{
    localStorage.setItem('highway.afterglow.v1.checkpoint',savedRide)
    const row={name:'Fixture',car:'zxc',time:83000,drift:745,handling:'sport'}
    localStorage.setItem(pbKey,JSON.stringify({time:[row],drift:[row]}))
    localStorage.setItem('highway.local-pass-ghost.v1/'+pbKey+'/fixture',JSON.stringify({films:[],fixture:true}))
    localStorage.setItem('highway.reflex.r1','1'+'0'.repeat(49))
    localStorage.setItem('highway.reflex.r2','1'+'0'.repeat(69))
  },{savedRide,pbKey:passStorageKey('ridgeDown2','all','standard',4)})
  const before=await snapshot(device)
  const initialSockets=relay.stats.accepted
  assert.equal(initialSockets,0,'Idle developer menu opened a relay socket')
  async function pair(){
    await el(op,'remoteLabCreate').click()
    await el(op,'remoteLabInvite').waitFor({state:'visible'})
    const code=await el(op,'remoteLabInvite').inputValue()
    assert.match(code,/^[a-f0-9]{72}$/)
    await el(device,'remoteLabCode').fill(code)
    await el(device,'remoteLabJoin').tap()
    await el(device,'remoteLabAllow').waitFor({state:'visible'})
    assert.equal(await el(op,'remoteLabActions').isVisible(),false)
    await el(device,'remoteLabAllow').tap()
    await el(op,'remoteLabActions').waitFor({state:'visible'})
    await el(device,'remoteLabStop').waitFor({state:'visible'})
    assert.equal(await el(device,'options').isVisible(),false)
  }
  const output=async()=>JSON.parse(await el(op,'remoteLabResult').textContent())
  await pair()
  await el(op,'remoteLabMode').selectOption('standalone')
  await el(op,'remoteLabRoute').selectOption('4')
  await el(op,'remoteLabStation').selectOption('1500')
  await el(op,'remoteLabPrepare').click()
  await wait(op,()=>document.getElementById('remoteLabState').textContent==='Device: complete')
  const pose=await output()
  assert.equal(pose.station,1500);assert.equal(pose.orientation,'landscape')
  console.log('Prepared',pose.scenario,pose.resolution)
  await el(op,'remoteLabRun').click()
  await wait(op,()=>document.getElementById('remoteLabState').textContent==='Device: complete')
  const measured=await output()
  assert.equal(measured.isolated,true);assert.equal(measured.warmup,true);assert.equal(measured.hits,0)
  assert(measured.meters>=220&&measured.drawIntervals>30&&measured.p95Ms>0)
  console.log(JSON.stringify({emulated:measured}))
  await el(op,'remoteLabMode').selectOption('city')
  await el(op,'remoteLabPrepare').click()
  await wait(op,()=>document.getElementById('remoteLabState').textContent==='Device: complete')
  const cityPose=await output()
  assert.equal(cityPose.scenario.mode,'city');assert.equal(cityPose.station,1500)
  await el(op,'remoteLabRun').click()
  await wait(op,()=>document.getElementById('remoteLabState').textContent==='Device: complete')
  const cityMeasured=await output()
  assert.equal(cityMeasured.scenario.mode,'city');assert.equal(cityMeasured.hits,0)
  assert(cityMeasured.meters>=220&&cityMeasured.drawIntervals>30)
  console.log(JSON.stringify({emulatedCity:cityMeasured}))
  console.log('Stopping device')
  const stopTouch=await device.context().newCDPSession(device),stopBounds=await el(device,'remoteLabStop').boundingBox()
  assert(stopBounds)
  await stopTouch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:stopBounds.x+stopBounds.width/2,y:stopBounds.y+stopBounds.height/2}]})
  await wait(op,()=>document.getElementById('remoteLabActions').hidden)
  assert.equal(await el(device,'remoteLabOverlay').isVisible(),false,'STOP must revoke before finger release')
  assert.deepEqual(await snapshot(device),before)
  await stopTouch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await new Promise(r=>setTimeout(r,650))
  assert.deepEqual(await snapshot(device),before,'Device test modified persisted game state')
  assert.equal(await el(device,'options').isVisible(),true)
  // A local input other than Stop also revokes control synchronously.
  console.log('Pairing for local input stop')
  await pair()
  const touch=await device.context().newCDPSession(device)
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:330,y:230}]})
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await wait(op,()=>document.getElementById('remoteLabActions').hidden)
  assert.equal(await el(device,'remoteLabOverlay').isVisible(),false)
  assert.equal(await device.evaluate(()=>highwayReport().phase),'settings')
  await new Promise(r=>setTimeout(r,650))
  // Re-pair, prove local background closes authority; no automatic reconnect.
  console.log('Pairing for background stop')
  await pair()
  await device.evaluate(()=>dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})))
  await wait(op,()=>document.getElementById('remoteLabActions').hidden)
  await device.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})))
  assert.equal(await el(device,'remoteLabOverlay').isVisible(),false)
  assert.deepEqual(await snapshot(device),before)
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[])
  console.log('Local consent, legal teleport, measured run, Stop, background and storage isolation passed.')
}finally{for(const b of browsers)await b.close();await server.close()}
