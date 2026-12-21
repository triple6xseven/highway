// Build first. Deterministic delivered-rAF gaps, real game/GL/DOM, no
// physical thermal or FPS inference. An optional dist must obey the same contract.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
const cityMap=process.argv.includes('--city-map'),capture=process.argv.includes('--capture-gap')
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
    assert.equal(covered.phase,'drive','Slow frames must not dismiss an open map')
    assert(covered.map)
    assert.deepEqual(covered.pins,before.pins)
    await el('leaveMap').tap()
    await frames(28,250)
    const exposed=await sample()
    assert.equal(exposed.phase,'drive','Slow frames must not park the uncovered solo drive')
    assert(!exposed.map)
    assert.match(exposed.notice,/low frame rate/)
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({exposed}))
  }else if(capture)await captureGap()
  else if(radio)await radioForeground()
  else if(heldOnly)await heldTouch()
  else await standalone()

  async function captureGap(){
    await el('arcade').tap()
    await p.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().draws>0)
    // Keep callbacks and actual GL submissions; inject exactly one 1.8 s
    // gap, then restore a normal displayed cadence.
    const recovered=await p.evaluate(async()=>{
      await new Promise(resolve=>requestAnimationFrame(resolve))
      const report=()=>({ticks:highwayReport().ticks,gl:fixture.gl,phase:highwayReport().phase})
      const before=report()
      fixture.dt=1800
      await new Promise(resolve=>requestAnimationFrame(resolve))
      const after=report()
      fixture.dt=1000/60
      await new Promise(resolve=>requestAnimationFrame(resolve))
      return {before,after,normal:report()}
    })
    assert.deepEqual([recovered.before.phase,recovered.after.phase,recovered.normal.phase],['drive','drive','drive'])
    const first=recovered.after.ticks-recovered.before.ticks
    assert(first>0&&first<=6,'The returning frame has at most six physics ticks: '+JSON.stringify(recovered))
    assert(recovered.after.gl>recovered.before.gl,'The returning frame draws the real road')
    assert.equal(recovered.normal.ticks-recovered.after.ticks,2,'Next normal frame restores 120 Hz physics')
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({captureGap:recovered}))
  }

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
    console.log(JSON.stringify({radioOpen:true,visible,covered}))
    assert.equal(covered.phase,'drive')
    assert(visible)
    await el('radioPicker').getByRole('button',{name:'Close radio stations'}).tap()
    await frames(28,250)
    assert.equal((await report()).phase,'drive')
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
    console.log(JSON.stringify({manualTouch:true,before,held,throttle}))
    assert.equal(held.phase,'drive','manual control must survive several severe windows')
    assert(throttle>.05&&!held.assisted)
    assert(held.ticks>before.ticks&&held.metres>before.metres+2&&held.gl>before.gl)
    await p.waitForFunction(()=>!document.getElementById('gas').classList.contains('active')&&highwayReport().physics.throttle<.05)
    await frames(8,250)
    assert.equal((await report()).phase,'drive','releasing Gas must not pause the drive')
    await frames(24,250)
    const released=await report()
    assert.equal(released.phase,'drive','continued severe pressure never parks the released driver')
    assert(released.ticks>held.ticks&&released.gl>held.gl)
    assert((await reading())<.05)
    assert.match(await el('notice').textContent(),/low frame rate/)
    assert.equal(released.quality,before.quality)
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({manualReleased:true,released}))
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
    assert.equal(under.phase,'drive')
    assert.equal(under.route,'Orbital Descent')
    assert.equal(later.phase,'drive')
    assert(under.assisted&&later.assisted,'slow frames must keep Gas Lock on')
    assert(extra.ticks>0&&extra.gl>0&&later.metres>under.metres)
    assert.equal(later.quality,before.quality)
    assert.match(await el('notice').textContent(),/low frame rate/)
    // Strain must not take away the separate real pause controls.
    await p.evaluate(()=>{fixture.dt=1000/60})
    await el('pause').tap()
    assert.equal((await report()).phase,'pause')
    await el('resume').tap()
    const beforeHide=await report()
    await p.evaluate(()=>{
      window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))
      window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
    })
    const background=await report()
    assert.equal(background.phase,'pause')
    assert(background.ticks>=beforeHide.ticks)
    await el('resume').tap()
    await frames(26,250)
    const resumed=await report()
    assert.equal(resumed.phase,'drive')
    assert(resumed.ticks>background.ticks&&resumed.gl>background.gl)
    await p.evaluate(()=>{fixture.dt=1000/60})
    await el('pause').tap()
    await el('home').tap()
    await p.waitForFunction(()=>highwayReport().phase==='menu')
    await openOrbital()
    await frames(26,250)
    assert.equal((await report()).phase,'drive','a fresh coasting ride must not park either')
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({before,under,later,extra,final:(await report()).phase}))
  }
}finally{await browser?.close();await server.close()}
