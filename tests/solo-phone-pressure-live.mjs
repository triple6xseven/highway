// Build first. Deterministic delivered-rAF gaps, real game/GL/DOM, no
// physical thermal or FPS inference. Optional baseline uses an older build.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
const baseline=!!process.env.PRESSURE_BASELINE_DIST
const cityMap=process.argv.includes('--city-map')
const radio=process.argv.includes('--radio'),heldOnly=process.argv.includes('--held-touch')
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',
  build:{outDir:process.env.PRESSURE_BASELINE_DIST||'dist'},preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:667,height:375},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      variant:0,view:'chase',control:'touch',handling:'sport',weather:'clear',
      graphics:{adaptiveQuality:false,target:'30'}}))
    const f=window.fixture={dt:1000/60,gl:0},raf=requestAnimationFrame.bind(window)
    let stamp,now=performance.now()
    window.requestAnimationFrame=fn=>raf(t=>{
      if(stamp!==t){stamp=t;now+=f.dt}
      fn(now)
    })
    for(const key of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
      const proto=WebGL2RenderingContext.prototype,draw=proto[key]
      proto[key]=function(...args){f.gl++;return draw.apply(this,args)}
    }
    f.frames=(count,dt)=>new Promise(resolve=>{
      f.dt=dt
      const next=()=>{if(--count)requestAnimationFrame(next);else setTimeout(resolve,0)}
      requestAnimationFrame(next)
    })
  })
  const p=await context.newPage(),errors=[]
  p.setDefaultTimeout(45000)
  p.on('pageerror',e=>errors.push(e.message))
  const el=id=>p.locator('#'+id),frames=(n,dt)=>p.evaluate(([n,dt])=>fixture.frames(n,dt),[n,dt])
  const report=()=>p.evaluate(()=>{
    const {phase,ticks,course,metres,assisted,quality}=highwayReport()
    return {phase,ticks,route:course?.name,metres,assisted,quality,gl:fixture.gl}
  })
  await p.goto(url)
  await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  if(cityMap){
    await el('city').tap()
    await p.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().cityResident>0)
    await el('cityStop').tap()
    const sample=()=>p.evaluate(()=>({
      phase:highwayReport().phase,map:document.getElementById('cityMap').open,
      pins:[...document.querySelectorAll('[data-vista-pin]')].filter(el=>el.getClientRects().length).map(el=>el.getAttribute('aria-label')),
      notice:document.getElementById('notice').textContent
    }))
    const before=await sample()
    assert.equal(before.phase,'drive')
    assert(before.map&&before.pins.length===3,'The City map initially shows all three scenic pins')
    await frames(28,250)
    const covered=await sample()
    console.log(JSON.stringify({before,covered}))
    assert.equal(covered.phase,'drive','Automatic slow-frame pause must not dismiss an open map')
    assert(covered.map)
    assert.deepEqual(covered.pins,before.pins)
    await el('leaveMap').tap()
    await frames(28,250)
    const exposed=await sample()
    assert.equal(exposed.phase,'pause','Sustained slow frames still park the uncovered solo drive')
    assert(!exposed.map)
    assert.match(exposed.notice,/low frame rate/)
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({exposed}))
  }else if(radio)await radioForeground()
  else if(heldOnly)await heldTouch()
  else await standalone()

  async function openOrbital(){
    await el('downhill').tap()
    await p.locator('#summits nav button[data-side="1"]').tap()
    await p.locator('#summits div button').filter({hasText:'Orbital Descent'}).tap()
    await p.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().course?.name==='Orbital Descent')
  }

  async function radioForeground(){
    await openOrbital()
    await el('radioGesture').tap()
    await el('radioPicker').waitFor({state:'visible'})
    await frames(28,250)
    const covered=await report()
    const visible=await el('radioPicker').isVisible()
    console.log(JSON.stringify({radioOpen:true,baseline,visible,covered}))
    if(baseline){
      assert.equal(covered.phase,'pause')
      assert(!visible)
      assert.match(await el('notice').textContent(),/low frame rate/)
      return
    }
    assert.equal(covered.phase,'drive')
    assert(visible)
    await el('radioPicker').getByRole('button',{name:'Close radio stations'}).tap()
    await frames(28,250)
    assert.equal((await report()).phase,'pause')
    assert.match(await el('notice').textContent(),/low frame rate/)
    assert.deepEqual(errors,[])
  }

  async function heldTouch(){
    await openOrbital()
    const cdp=await context.newCDPSession(p)
    const box=await el('gas').boundingBox()
    assert(box,'visible Gas pedal required')
    const x=box.x+box.width/2,y=box.y+box.height/2
    assert(await el('gas').evaluate((node,[x,y])=>node.contains(document.elementFromPoint(x,y)),[x,y]))
    const reading=()=>p.evaluate(()=>highwayReport().physics.throttle)
    const before=await report()
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
    let held,throttle
    try{
      await p.waitForFunction(()=>highwayReport().physics.throttle>.05)
      await frames(28,250)
      held=await report()
      throttle=await reading()
    }finally{
      await p.evaluate(()=>{fixture.dt=1000/60})
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await cdp.detach()
    }
    console.log(JSON.stringify({baseline,manualTouch:true,before,held,throttle}))
    if(baseline){
      assert.equal(held.phase,'pause','the pre-fix phone parks while Gas is physically held')
      assert.match(await el('notice').textContent(),/low frame rate/)
      return
    }
    assert.equal(held.phase,'drive','manual control must survive several severe windows')
    assert(throttle>.05&&!held.assisted)
    assert(held.ticks>before.ticks&&held.metres>before.metres+2&&held.gl>before.gl)
    await p.waitForFunction(()=>!document.getElementById('gas').classList.contains('active')&&highwayReport().physics.throttle<.05)
    await frames(8,250)
    assert.equal((await report()).phase,'drive','prior slow windows cannot park a just-released drive')
    await frames(24,250)
    const parked=await report()
    assert.equal(parked.phase,'pause','unattended pressure protection returns after native release')
    assert.match(await el('notice').textContent(),/low frame rate/)
    assert.equal(parked.quality,before.quality)
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({manualReleased:true,parked}))
  }

  async function standalone(){
    await openOrbital()
    await p.keyboard.press('f') // Gas Lock can be armed without a HUD button.
    await p.waitForFunction(()=>highwayReport().assisted&&highwayReport().metres>2)
    await frames(30,1000/30)
    assert.equal((await report()).phase,'drive')
    await frames(8,250)
    assert.equal((await report()).phase,'drive','One warm-up burst must not pause')
    await frames(60,1000/30)
    const before=await report()
    await frames(28,250)
    const under=await report()
    await frames(10,250)
    const later=await report()
    const extra={ticks:later.ticks-under.ticks,gl:later.gl-under.gl}
    if(baseline){
      assert.equal(later.phase,'drive'); assert(extra.ticks>=270); assert(extra.gl>0)
    }else{
      assert.equal(under.phase,'pause'); assert.equal(under.route,'Orbital Descent')
      assert.equal(under.assisted,false)
      assert.equal(later.metres,under.metres); assert.deepEqual(extra,{ticks:0,gl:0})
      assert.equal(later.quality,before.quality)
      assert.match(await el('notice').textContent(),/low frame rate/)
      // A real pagehide/pageshow sequence must not auto-resume or reset a
      // parked car, and a deliberate Resume must not get stuck in a pause loop.
      await p.evaluate(()=>{
        window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))
        window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
      })
      assert.deepEqual(await report(),later)
      await el('resume').tap()
      await frames(26,250)
      const resumed=await report()
      assert.equal(resumed.phase,'drive'); assert(!resumed.assisted); assert(resumed.ticks>later.ticks)
      await p.evaluate(()=>{fixture.dt=1000/60})
      await el('pause').tap()
      await el('home').tap()
      await p.waitForFunction(()=>highwayReport().phase==='menu')
    }
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({baseline,before,under,later,extra,final:(await report()).phase}))
  }
}finally{await browser?.close();await server.close()}
