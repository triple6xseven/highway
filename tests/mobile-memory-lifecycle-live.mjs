import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

// Actual packaged game and real WebGL. Controlled page events exercise the
// application contract; this does not measure phone-wide RAM or Apple GPU behavior.
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',
  build:{outDir:process.env.MEMORY_BASELINE_DIST||'dist'},
  preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:667,height:375},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'high',muted:true,
      variant:0,view:'chase',control:'touch',handling:'sport',weather:'clear',
      graphics:{adaptiveQuality:false,target:'30'}}))
    const fixture=window.memFixture={submits:0,losses:0}
    for(const key of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
      const proto=WebGL2RenderingContext.prototype,draw=proto[key]
      proto[key]=function(...args){fixture.submits++;return draw.apply(this,args)}
    }
    const before=document.visibilityState
    let hidden=before==='hidden'
    Object.defineProperty(document,'hidden',{get:()=>hidden})
    Object.defineProperty(document,'visibilityState',{get:()=>hidden?'hidden':'visible'})
    fixture.visibility=value=>{hidden=value;document.dispatchEvent(new Event('visibilitychange'))}
    fixture.frames=n=>new Promise(resolve=>{
      function next(){if(--n)requestAnimationFrame(next);else setTimeout(resolve,0)}
      requestAnimationFrame(next)
    })
  })
  const page=await context.newPage()
  const errors=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',error=>errors.push(error.message))
  const el=id=>page.locator('#'+id)
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{polling:100})
  await page.goto(addr)
  await wait(()=>window.highwayReport?.().draws>0)
  await page.evaluate(()=>{
    const canvas=document.querySelector('#canvas')
    memFixture.gl=canvas.getContext('webgl2')
    canvas.addEventListener('webglcontextlost',()=>memFixture.losses++)
  })
  await el('downhill').tap()
  await page.locator('#summits nav button[data-side="1"]').tap()
  await page.locator('#summits div button').filter({hasText:'Midnight Touge'}).tap()
  await wait(()=>highwayReport().phase==='drive'&&!!highwayReport().course)
  const read=()=>page.evaluate(()=>{
    const {phase,course,metres,draws,quality,resolution}=highwayReport()
    return {phase,name:course?.name,metres,draws,quality,resolution,lost:memFixture.gl.isContextLost()}
  })
  const before=await read()
  // First assert true inactivity while hidden while keeping the ability to
  // return to this live document with the same course and quality.
  const background=await page.evaluate(async()=>{
    memFixture.visibility(true)
    const total=memFixture.submits
    await memFixture.frames(8)
    const {width,height}=document.querySelector('#canvas')
    return {extraSubmits:memFixture.submits-total,canvas:[width,height],lost:memFixture.gl.isContextLost()}
  })
  assert.equal(background.extraSubmits,0,'Hidden game performed WebGL draw calls')
  assert.deepEqual(background.canvas,[1,1],'Hidden iOS page should release the full-size drawing buffer')
  assert.equal(background.lost,false,'Background sleep must keep a reusable context')
  await page.evaluate(()=>memFixture.visibility(false))
  await wait(()=>highwayReport().phase==='pause'&&!memFixture.gl.isContextLost())
  await el('resume').tap()
  await wait(()=>highwayReport().phase==='drive')
  assert.equal((await read()).name,before.name)
  assert.deepEqual((await read()).resolution,before.resolution)
  // BFCache entry is not a permanent close. A persisted pageshow should
  // keep this same JS document usable with the same route.
  await page.evaluate(async()=>{
    memFixture.visibility(true)
    dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))
    await memFixture.frames(4)
    dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
    memFixture.visibility(false)
  })
  await wait(()=>highwayReport().phase==='pause'&&!memFixture.gl.isContextLost())
  assert.equal((await read()).name,before.name)
  assert.equal((await read()).quality,before.quality)
  assert.deepEqual((await read()).resolution,before.resolution,'Foreground draw resolution must not be reduced')
  await el('resume').tap()
  await wait(()=>highwayReport().phase==='drive')
  // Only permanent page exit may irreversibly release the rendering context.
  const ceased=await page.evaluate(async()=>{
    dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}))
    const n=memFixture.submits
    dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}))
    await memFixture.frames(12)
    return {lost:memFixture.gl.isContextLost(),losses:memFixture.losses,drew:memFixture.submits-n}
  })
  console.log(JSON.stringify({before,background,ceased}))
  assert.equal(ceased.lost,true,'Permanent pagehide leaves the live game WebGL context allocated')
  assert.equal(ceased.losses,1,'Duplicate permanent pagehide must not repeat GPU teardown')
  assert.equal(ceased.drew,0,'Permanent exit submitted additional draws')
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
