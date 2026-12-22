import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

// A same-document stress check of production navigation and GL residency.
// Longer runs: HIGHWAY_SOAK_ROUNDS=6 HIGHWAY_SOAK_SECONDS=60 node tests/thermal-ride-soak.mjs
// Add HIGHWAY_SOAK_PROFILE=1 HIGHWAY_SOAK_QUALITY=high for like-for-like
// post-GC menu resource counts, verified drive distance, timed foreground
// legs and visibility park/resume. HIGHWAY_SOAK_DIST can point at a signed
// release. Neither mode measures temperature, physical FPS or phone-wide RAM.
const root=fileURLToPath(new URL('../',import.meta.url))
const rounds=Number(process.env.HIGHWAY_SOAK_ROUNDS??3),seconds=Number(process.env.HIGHWAY_SOAK_SECONDS??8)
assert(Number.isInteger(rounds)&&rounds>=2&&rounds<=12&&seconds>=3&&seconds<=180)
// Optional sampled long-session diagnostics, same page and production bundle.
const detailed=process.env.HIGHWAY_SOAK_PROFILE==='1'
const quality=process.env.HIGHWAY_SOAK_QUALITY??'eco'
assert(['eco','high','ultra'].includes(quality))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',
  build:{outDir:process.env.HIGHWAY_SOAK_DIST||'dist'},preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({...phone,viewport:{width:667,height:375},deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort())
  await ctx.routeWebSocket('**/*',ws=>ws.close())
  await ctx.addInitScript(({detailed,quality})=>{
    if(detailed){
      let hidden=false,draws=0
      Object.defineProperty(document,'hidden',{get:()=>hidden})
      Object.defineProperty(document,'visibilityState',{get:()=>hidden?'hidden':'visible'})
      for(const key of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
        const gl=WebGL2RenderingContext.prototype,draw=gl[key]
        gl[key]=function(...args){draws++;return draw.apply(this,args)}
      }
      window.thermalSoak={
        get draws(){return draws},
        visible(value){hidden=!value;document.dispatchEvent(new Event('visibilitychange'))}
      }
    }
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality,view:'chase',
      control:'touch',muted:true,weather:'clear',cityChallenges:false,graphics:{adaptiveQuality:false,target:'30'}}))
  },{detailed,quality})
  const p=await ctx.newPage(),errors=[]
  p.setDefaultTimeout(75000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(/GL_OUT_OF_MEMORY|INVALID_(?:OPERATION|VALUE|ENUM)|Shader Error/i.test(m.text()))errors.push(m.text())})
  const el=id=>p.locator('#'+id),tap=id=>el(id).tap()
  const wait=(f,a)=>p.waitForFunction(f,a,{polling:100})
  const cdp=detailed?await ctx.newCDPSession(p):null
  const checkpoints=[]
  async function checkpoint(label){
    // Collect only at like-for-like menu boundaries, never during a measured
    // drive. Read again AFTER forced GC; these are Chromium estimates, not RSS.
    await cdp.send('HeapProfiler.collectGarbage')
    const heap=await cdp.send('Runtime.getHeapUsage'),dom=await cdp.send('Memory.getDOMCounters')
    const app=await sample(label)
    const v={label,heap:heap.usedSize,arrayBacking:heap.backingStorageSize,...dom,
      build:app.build,geometries:app.geometries,textures:app.textures}
    checkpoints.push(v);console.log(JSON.stringify({checkpoint:v}))
  }
  const sample=label=>p.evaluate(label=>{
    const r=highwayReport()
    return {label,build:r.build,phase:r.phase,rideTime:r.rideTime,metres:r.metres,cityX:r.city?.x,
      cityZ:r.city?.z,ticks:r.ticks,geometries:r.geometries,textures:r.textures,draws:r.draws,
      cityTiles:r.cityResident,cityBytes:r.cityStream?.liveBytes??0,passSections:r.passStream?.resident??0,
      fps:r.fps,p95:r.frameMs?.p95,resolution:r.resolution,lost:!!r.lost}
  },label)
  async function coast(label){
    const first=await sample(label+' start'),start=performance.now()
    await p.keyboard.down('ArrowUp')
    try{await p.waitForTimeout(seconds*1000)}
    finally{await p.keyboard.up('ArrowUp')}
    const last=await sample(label+' end')
    assert(last.ticks>first.ticks+30&&last.draws>0&&!last.lost)
    assert.deepEqual(last.resolution,first.resolution)
    assert.equal(last.phase,'drive')
    if(detailed){
      assert.ok(last.rideTime>first.rideTime,'active game simulation did not advance')
      const movement=first.cityX===undefined?Math.abs(last.metres-first.metres):
        Math.hypot(last.cityX-first.cityX,last.cityZ-first.cityZ)
      assert.ok(movement>.5,'car did not travel during measured driving interval')
      console.log(JSON.stringify({drive:label,actualSeconds:(performance.now()-start)/1000,
        simulationSeconds:last.rideTime-first.rideTime,netMetres:movement,ticks:last.ticks-first.ticks}))
    }
    console.log(JSON.stringify({first,last}))
    return last
  }
  async function home(){
    await tap('pause')
    await tap('home')
    await wait(()=>highwayReport().phase==='menu')
  }
  await p.goto(addr)
  await wait(()=>window.highwayReport?.().draws>0)
  const city=[],pass=[]
  for(let n=0;n<rounds;n++){
    await tap('city')
    await wait(()=>{const r=highwayReport();return r.phase==='drive'&&!!r.city&&r.cityResident>0})
    city.push(await coast('City '+(n+1)))
    await home()
    await tap('downhill')
    await p.locator('#summits nav button[data-side="1"]').tap()
    await p.locator('#summits div button').filter({hasText:'Midnight Touge'}).tap()
    await wait(()=>{const r=highwayReport();return r.phase==='drive'&&r.course?.name==='Midnight Touge'&&r.passStream?.resident>0})
    pass.push(await coast('Downhill '+(n+1)))
    assert.equal(pass.at(-1).cityTiles,0,'standalone mountain retained City tile slots')
    assert.equal(pass.at(-1).cityBytes,0,'standalone mountain retained live City buffers')
    if(detailed){
      const park=await p.evaluate(async()=>{
        thermalSoak.visible(false)
        const draws=thermalSoak.draws,ticks=highwayReport().ticks
        await new Promise(resolve=>setTimeout(resolve,700))
        const canvas=document.querySelector('#canvas')
        return {newDraws:thermalSoak.draws-draws,newTicks:highwayReport().ticks-ticks,
          surface:[canvas.width,canvas.height]}
      })
      assert.deepEqual(park,{newDraws:0,newTicks:0,surface:[1,1]})
      await p.evaluate(()=>thermalSoak.visible(true))
      await wait(()=>highwayReport().phase==='pause')
      await tap('resume')
      await wait(()=>highwayReport().phase==='drive')
    }
    await home()
    if(detailed)await checkpoint('menu after pair '+(n+1))
  }
  if(detailed)console.log(JSON.stringify({firstMenu:checkpoints[0],lastMenu:checkpoints.at(-1),
    note:'like-for-like post-GC values, not process RSS or a device thermal test'}))
  // Resource counts can vary with traffic/visibility. Bound growth rather
  // than requiring byte identity at different points in an open city.
  for(const rows of [city,pass]){
    const first=rows[0]
    for(const row of rows.slice(1)){
      assert(row.textures<=first.textures+8,'texture residency accumulated across trips')
      assert(row.geometries<=first.geometries+36,'geometry residency accumulated across trips')
    }
  }
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
