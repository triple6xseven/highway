// Local two-browser device lab through the real relay Worker fixture.
// A Chromium mobile viewport is NOT a physical iPhone benchmark.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {localRelay} from './local-relay.js'
import {installConnectedFrameClock} from './connected-frame-clock.js'
import {checkpoint} from '../src/checkpoint.js'
import {Race} from '../src/race.js'
import {passStorageKey} from '../src/mountain-contract.js'
const bridge=process.env.VITE_HIGHWAY_BRIDGE
assert.match(bridge??'',/^ws:\/\/127\.0\.0\.1:\d+\/v1\/$/,'build and run with loopback relay')
const relay=await localRelay(),root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const browsers=[],errors=[],writes=[],operatorRequests=[]
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  async function client(mobile){
    const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
    browsers.push(browser)
    const ctx=await browser.newContext({...mobile?phone:{},viewport:mobile?{width:667,height:308}:{width:920,height:700},
      deviceScaleFactor:1,serviceWorkers:'block'})
    await ctx.route('**/*',r=>{if(!mobile)operatorRequests.push(new URL(r.request().url()).pathname);if(r.request().method()!=='GET')writes.push(r.request().method());return new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort()})
    await ctx.routeWebSocket('**/*',s=>s.url().startsWith(bridge)?relay.upgrade(s):s.close())
    if(mobile)await ctx.addInitScript(installConnectedFrameClock)
    await ctx.addInitScript(mobile=>{
      if(!mobile){
        HTMLCanvasElement.prototype.getContext=function(){throw Error('Controller attempted to load a renderer')}
        Storage.prototype.getItem=Storage.prototype.setItem=function(){throw Error('Controller accessed a game save')}
        return
      }
      Object.defineProperty(navigator,'onLine',{value:false})
      Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
        variant:0,view:'chase',control:'touch',handling:'sport',weather:'clear',
        cityPark:{x:684,z:-678,altitude:0,azimuth:0,spot:'glass',ridge:0,climb:0},
        graphics:{adaptiveQuality:false,target:'30',resolution:60,aa:'fxaa'}}))
    },mobile)
    const p=await ctx.newPage();p.setDefaultTimeout(90000)
    p.on('pageerror',e=>errors.push(e.message))
    if(mobile){
      await p.goto(addr);await p.waitForFunction(()=>window.highwayReport?.().draws>0)
      await p.locator('#settings').click()
      for(let i=0;i<10;i++)await p.locator('#helpTab').click()
    }else{
      await p.goto(new URL('device-lab.html',addr).href)
      await p.locator('#controllerBuild').waitFor({state:'visible'})
      assert.equal(await p.locator('canvas').count(),0)
      assert.equal(await p.locator('#remoteLabJoin').isVisible(),false)
      assert.equal(await p.locator('#remoteLabAllow').isVisible(),false)
    }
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
  assert.match(await el(device,'remoteLabCreate').textContent(),/controller only/)
  assert(await el(device,'remoteLabJoin').evaluate(e=>e.compareDocumentPosition(document.getElementById('remoteLabCreate'))&Node.DOCUMENT_POSITION_FOLLOWING))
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
  // An aborted/rejected command is a failing result, not a pending
  // command. Preserve the actual receipt instead of waiting 90 seconds
  // for a state the device will never reach.
  async function complete(comparison=false,expected='complete'){
    try{
      await wait(op,comparison=>comparison?
        document.getElementById('remoteLabState').textContent.startsWith('Comparison: '):
        /^Device: (complete|rejected|aborted|duplicate)$/.test(document.getElementById('remoteLabState').textContent),comparison)
    }catch(error){
      const read=async p=>await p.evaluate(()=>({
        state:document.getElementById('remoteLabState').textContent,
        result:document.getElementById('remoteLabResult').textContent
      })).catch(()=>null)
      console.error(JSON.stringify({operator:await read(op),device:await read(device),pageErrors:errors}))
      throw error
    }
    const state=await el(op,'remoteLabState').textContent()
    assert.equal(state,comparison?'Comparison: complete':'Device: '+expected,await el(op,'remoteLabResult').textContent())
  }
  // The CI emulator is not the physical-device timing lab. Only authored
  // finite-tick programs get an explicit 60Hz input clock, so a busy runner
  // does not turn a physics/consent assertion into an incidental OS stall.
  // Route sweeps, comparison and every lifecycle check keep real intervals.
  async function maneuver(id,interrupted=false){
    await device.evaluate(()=>connectedFrameClock.fixed(true))
    try{
      await el(op,id).click()
      if(interrupted){
        await wait(op,()=>{const progress=/^accelerate · (\d+)\/720 ticks$/.exec(document.getElementById('remoteLabState').textContent);return !!progress&&Number(progress[1])>0})
        await device.evaluate(()=>connectedFrameClock.interrupt())
      }
      await complete(false,interrupted?'aborted':'complete')
      return await output()
    }finally{await device.evaluate(()=>connectedFrameClock.fixed(false))}
  }
  await pair()
  await el(op,'remoteLabMode').selectOption('standalone')
  await el(op,'remoteLabRoute').selectOption('4')
  await el(op,'remoteLabStation').selectOption('1500')
  await el(op,'remoteLabPrepare').click()
  await complete()
  const pose=await output()
  assert.equal(pose.station,1500);assert.equal(pose.orientation,'landscape')
  console.log('Prepared',pose.scenario,pose.resolution)
  const burst=await maneuver('remoteLabManual')
  assert.equal(burst.kind,'manual-drive');assert.equal(burst.actualTicks,120);assert(burst.meters>0&&burst.outcome==='complete')
  await el(op,'remoteLabPhysicsTest').selectOption('brake')
  const braking=await maneuver('remoteLabPhysicsRun')
  assert.equal(braking.kind,'physics-test');assert.equal(braking.actualTicks,720)
  assert(braking.phases[1].end.speedMs<braking.phases[1].start.speedMs)
  assert.equal(braking.interruptions,0)
  console.log(JSON.stringify({fixtureClock:'60 Hz for authored maneuvers only; real browser draws',emulatedManual:burst,emulatedBrake:braking}))
  // Negative control for the exact failed main CI receipt. The real lab
  // must still abort (not silently recover/catch up), and preserve a
  // useful partial result, rather than automatically restarting the run.
  const interrupted=await maneuver('remoteLabPhysicsRun',true)
  assert.equal(interrupted.reason,'Interrupted maneuver clock')
  assert.equal(interrupted.outcome,'Interrupted maneuver clock')
  assert.equal(interrupted.interruptions,1)
  assert.equal(interrupted.plannedTicks,720);assert(interrupted.actualTicks>0&&interrupted.actualTicks<720)
  console.log(JSON.stringify({interruptedManeuverWitness:{reason:interrupted.reason,ticks:interrupted.actualTicks,planned:interrupted.plannedTicks}}))

  await el(op,'remoteLabPhysicsTest').selectOption('drift')
  const drift=await maneuver('remoteLabPhysicsRun')
  assert.equal(drift.test,'drift');assert.equal(drift.actualTicks,810)
  assert(drift.phases.some(p=>p.driftSeconds>0),'Observed sideslip on standalone route')
  assert.equal(drift.controlledDrift,false,'A completed stress test ending in a spin is not a controlled drift')
  console.log(JSON.stringify({emulatedDrift:drift}))
  // A fixed whole-route sweep exercises the retirement path without a
  // new device permission, arbitrary position or production log upload.
  for(const mode of ['standalone','city']){
    await el(op,'remoteLabMode').selectOption(mode)
    await el(op,'remoteLabRoute').selectOption('5')
    await el(op,'remoteLabSweep').click()
    await complete()
    const sweep=await output()
    assert.equal(sweep.kind,'residency-sweep');assert.equal(sweep.scenario.mode,mode)
    assert.deepEqual(sweep.rows.map(r=>r[0]),[220,360,520,720,920,1120,1320,1520,1720,1920,2120,2250,1120,220,2250])
    assert.equal(sweep.framesPerStation,5);assert.equal(sweep.adaptationChanged,false)
    assert(sweep.retiredDelta>0&&sweep.reopenedDelta>0,'Expected far-section retirement and reopen')
    assert.equal(sweep.revisitBuildDelta,0,'Revisiting did not need a CPU geometry rebuild')
    assert(sweep.rows.every(r=>r[6]>0&&r[7]>0),'Every station must submit visible geometry')
    console.log(JSON.stringify({emulatedSweep:{mode,retired:sweep.retiredDelta,reopened:sweep.reopenedDelta,revisitBuildDelta:sweep.revisitBuildDelta,rows:sweep.rows}}))
  }
  await el(op,'remoteLabMode').selectOption('city')
  await el(op,'remoteLabRoute').selectOption('4')
  await el(op,'remoteLabPrepare').click()
  await complete()
  const cityPose=await output()
  assert.equal(cityPose.scenario.mode,'city');assert.equal(cityPose.station,1500)
  await el(op,'remoteLabPhysicsTest').selectOption('city-drift')
  const cityDrift=await maneuver('remoteLabPhysicsRun')
  assert.equal(cityDrift.test,'city-drift');assert.equal(cityDrift.actualTicks,768)
  assert(cityDrift.phases.some(p=>p.driftSeconds>.15));assert(cityDrift.phases.at(-1).end.slipRad<.18);assert.equal(cityDrift.controlledDrift,true)
  console.log(JSON.stringify({emulatedControlledCityDrift:cityDrift}))
  await el(op,'remoteLabPairRun').click()
  await complete(true)
  const comparison=await output()
  assert.equal(comparison.kind,'two-mode-comparison')
  assert.deepEqual(comparison.rows.map(r=>r.mode),['city','standalone'])
  for(const row of comparison.rows){
    assert.equal(row.isolated,true);assert.equal(row.warmup,true);assert.equal(row.hits,0)
    assert(row.meters>=220&&row.drawIntervals>30&&row.p95Ms>0)
  }
  console.log(JSON.stringify({emulatedComparison:comparison}))
  assert.equal(await el(op,'remoteLabCopyResult').isVisible(),true)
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
  // Regression for the exact cloud-browser failure: the game shell opens
  // Settings but the renderer cannot initialize. Creating a code is a
  // controller operation, whereas joining a test device must stay blocked.
  const fallbackContext=await browsers[0].newContext({viewport:{width:920,height:700},serviceWorkers:'block'})
  await fallbackContext.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort())
  await fallbackContext.routeWebSocket('**/*',s=>s.url().startsWith(bridge)?relay.upgrade(s):s.close())
  await fallbackContext.addInitScript(()=>{
    const context=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/i.test(type)?null:context.call(this,type,...args)}
    Object.defineProperty(navigator,'onLine',{value:false})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',muted:true}))
  })
  const fallback=await fallbackContext.newPage();fallback.setDefaultTimeout(45000)
  await fallback.goto(addr)
  await el(fallback,'settings').click()
  for(let i=0;i<10;i++)await el(fallback,'helpTab').click()
  await el(fallback,'remoteLabCreate').click()
  await el(fallback,'remoteLabInvite').waitFor({state:'visible'})
  assert.match(await el(fallback,'remoteLabInvite').inputValue(),/^[a-f0-9]{72}$/)
  await el(fallback,'remoteLabDisconnect').click()
  await el(fallback,'remoteLabCode').fill('f'.repeat(72))
  await el(fallback,'remoteLabJoin').click()
  assert.match(await el(fallback,'remoteLabState').textContent(),/real game scene/)
  assert.equal(await el(fallback,'remoteLabAllow').isVisible(),false)
  await fallbackContext.close()
  console.log('Game shell without WebGL creates controller invite; device join stays blocked.')
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[])
  assert(operatorRequests.some(x=>x.endsWith('/device-lab.html')))
  assert(!operatorRequests.some(x=>/three-|\/index-|remote-lab-drive|\/view-|\.wasm$|\.mp3$|\.ogg$/.test(x)),'Controller downloaded a renderer or game asset')
  console.log('Renderer-free operator fetched',operatorRequests)
  console.log('Local consent, legal teleport, two route sweeps, comparison, Stop, background and storage isolation passed.')
}finally{for(const b of browsers)await b.close();await server.close()}
