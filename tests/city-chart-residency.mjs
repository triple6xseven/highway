// npm run build && node tests/city-chart-residency.mjs
// Compare an unmodified build: CHART_DIST=.local/baseline node tests/city-chart-residency.mjs --baseline
// This is a memory-only, locally served harness: lifecycle events are simulated,
// frame timing is deliberately not measured (forced GC/readback disturbs it).
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url)),baseline=process.argv.includes('--baseline')
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',build:{outDir:process.env.CHART_DIST||'dist'},
  preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  const windows=process.platform==='win32'
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:windows?['--enable-gpu','--use-angle=d3d11']:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'allow'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    if(!localStorage.getItem('highway.afterglow.v1'))localStorage.setItem('highway.afterglow.v1',
      JSON.stringify({quickMode:'solo',variant:0,quality:'high',control:'touch',view:'chase',muted:true,
        graphics:{adaptiveQuality:false,target:'30'}}))
    let hidden=false
    Object.defineProperty(document,'hidden',{get:()=>hidden})
    Object.defineProperty(document,'visibilityState',{get:()=>hidden?'hidden':'visible'})
    window.chartFixture={
      hide(x){hidden=x;document.dispatchEvent(new Event('visibilitychange'))},
      // WeakReferences let us inspect an old owner without artificially
      // retaining a retired canvas. Zero size or collection both mean gone.
      atlases:[],gl:{buffers:0,textures:0,renderbuffers:0,bufferBytes:0}
    }
    const p=WebGL2RenderingContext.prototype,mem=chartFixture.gl
    const names=['Buffer','Texture','Renderbuffer'],keys=['buffers','textures','renderbuffers']
    const sizes=new WeakMap()
    for(const [i,n] of names.entries()){
      const live=new WeakSet(),create=p['create'+n],drop=p['delete'+n]
      p['create'+n]=function(...args){
        const x=create.apply(this,args);if(x){live.add(x);mem[keys[i]]++}return x
      }
      p['delete'+n]=function(x){
        if(live.delete(x)){mem[keys[i]]--;if(i===0){mem.bufferBytes-=sizes.get(x)||0;sizes.delete(x)}}
        return drop.apply(this,arguments)
      }
    }
    const bind=p.bindBuffer,data=p.bufferData,bindings=new WeakMap()
    p.bindBuffer=function(t,b){
      let bound=bindings.get(this);if(!bound)bindings.set(this,bound=new Map())
      bound.set(t,b?new WeakRef(b):null)
      return bind.apply(this,arguments)
    }
    p.bufferData=function(t,a,usage,offset=0,length=0){
      const result=data.apply(this,arguments)
      // Element-array binding is VAO-specific; query its current owner only
      // on a storage allocation, never in the render loop on draws/subdata.
      const b=t===this.ELEMENT_ARRAY_BUFFER?this.getParameter(this.ELEMENT_ARRAY_BUFFER_BINDING):bindings.get(this)?.get(t)?.deref()
      if(b){const unit=a?.BYTES_PER_ELEMENT||1,bytes=typeof a==='number'?a:length?length*unit:(a?.byteLength||0)-offset*unit
        mem.bufferBytes+=bytes-(sizes.get(b)||0);sizes.set(b,bytes)}
      return result
    }
  })
  let page,cdp
  const errors=[],rows=[]
  async function tab(){
    page=await context.newPage()
    if(process.env.CHART_TRACE)page.on('requestfailed',q=>console.error('requestfailed',q.url().slice(0,100),q.failure()))
    page.on('pageerror',e=>{errors.push(e.message);console.error('pageerror:',e.message)})
    page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost|City scene setup failed/i.test(m.text()))errors.push(m.text())})
    page.setDefaultTimeout(75000)
    cdp=await context.newCDPSession(page)
    const response=await page.goto(addr)
    if(rows.length)assert(response.fromServiceWorker(),'Offline reopen did not come from the installed worker')
    await wait(()=>window.highwayReport?.().draws>0)
  }
  // Invoke the native UI action after visibility/enabled checks. This is a
  // lifecycle test; two automated physical taps in a few ms can be swallowed
  // by the game's deliberate double-tap/zoom guard on landscape phones.
  const tap=async id=>{
    const button=page.locator('#'+id);await button.waitFor({state:'visible'})
    await wait(id=>!document.getElementById(id).disabled,id)
    await button.evaluate(b=>b.click())
  },wait=async(fn,arg)=>{
    try{return await page.waitForFunction(fn,arg,{polling:125,timeout:240000})}
    catch(e){const state=await page.evaluate(()=>({phase:highwayReport().phase,city:!!highwayReport().city,
      cityButton:document.getElementById('city').textContent.trim(),notice:document.getElementById('notice').textContent,
      active:document.activeElement?.id,dialogs:[...document.querySelectorAll('dialog[open]')].map(e=>e.id)}))
      throw new Error(JSON.stringify({expected:String(fn),state,errors}),{cause:e})}
  }
  const stage=async name=>{
    await cdp.send('HeapProfiler.collectGarbage')
    const heap=await cdp.send('Runtime.getHeapUsage')
    const row=await page.evaluate(()=>{
      const r=highwayReport(),f=window.chartFixture,chart=document.querySelector('.nightAtlas')
      const pixels=c=>c?c.width*c.height:0
      return {phase:r.phase,resolution:r.resolution,variant:r.variant??null,cityResident:r.cityResident,geometries:r.geometries,
        textures:r.textures,programs:r.shaders,chartBytes:pixels(chart)*4,retiredOrLiveChart:f.atlases.map(ref=>pixels(ref.deref())*4),
        lightRaster:[...document.querySelectorAll('#lightWorld,#lightMinimap canvas')].map(c=>pixels(c)*4),gl:{...f.gl}}
    })
    rows.push({name,jsUsed:heap.usedSize,arrayBufferAndExternal:heap.backingStorageSize,embedderHeap:heap.embedderHeapUsedSize,...row})
    console.log(JSON.stringify(rows.at(-1)))
    return row
  }
  async function openChart(){
    await tap('cityStop')
    await wait(()=>document.querySelector('#cityMap').open&&document.querySelector('.nightAtlas')?.width===864)
    return page.evaluate(async()=>{
      const f=chartFixture,chart=document.querySelector('.nightAtlas')
      if(!f.atlases.some(r=>r.deref()===chart))f.atlases.push(new WeakRef(chart))
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',chart.getContext('2d').getImageData(0,0,864,864).data)),
        b=>b.toString(16).padStart(2,'0')).join('')
    })
  }
  await tab()
  // First installation deliberately does not claim an already-open client.
  // Profile the controlled launch used by someone coming from a home icon.
  await wait(async()=>(await navigator.serviceWorker.getRegistration())?.active?.state==='activated')
  await page.reload();await wait(()=>window.highwayReport?.().draws>0&&!!navigator.serviceWorker.controller)
  await stage('freshMenu')
  await tap('openGarage');await wait(()=>highwayReport().phase==='garage');await stage('garage');await tap('leaveGarage');await wait(()=>highwayReport().phase==='menu')
  await tap('city');await wait(()=>highwayReport().phase==='drive'&&highwayReport().cityResident>0);await stage('city')
  const first=await openChart();console.log(JSON.stringify({atlasSHA256:first}));await stage('map');await tap('leaveMap')
  assert.equal(first,await openChart());await tap('leaveMap')
  assert.equal(await page.evaluate(()=>chartFixture.atlases.length),1,'Ordinary close/open must reuse the warm atlas')
  await openChart();await tap('lightOpen')
  await wait(()=>!document.getElementById('lightMinimap').hidden)
  await tap('lightMinimap')
  await wait(()=>!document.getElementById('lightWorld').hidden)
  const show=await stage('lastLightMap')
  assert.deepEqual(show.lightRaster.slice().sort((a,b)=>a-b),[222**2*4,564**2*4])
  await tap('leaveMap')
  await page.evaluate(()=>chartFixture.hide(true));await wait(()=>highwayReport().phase==='pause')
  const hidden=await stage('hiddenCity')
  if(!baseline){assert.equal(hidden.chartBytes,0);assert(hidden.retiredOrLiveChart.every(n=>n===0));assert(hidden.lightRaster.every(n=>n===0))}
  await page.evaluate(()=>chartFixture.hide(false));await tap('resume')
  await wait(()=>highwayReport().phase==='drive'&&document.querySelector('#lightMinimap canvas').width===222)
  assert.equal(first,await openChart(),'Reopened City map must draw identical art')
  await wait(()=>!document.getElementById('lightWorld').hidden&&document.getElementById('lightWorld').width===564)
  assert.equal(await page.evaluate(()=>document.querySelector('#lightMinimap canvas').width),222,'Active Last Light minimap must return')
  await tap('leaveMap');await page.keyboard.press('Escape');await tap('home');await wait(()=>highwayReport().phase==='menu')
  const home=await stage('menuAfterCity')
  if(!baseline){assert.equal(home.chartBytes,0);assert(home.retiredOrLiveChart.every(n=>n===0));assert(home.lightRaster.every(n=>n===0))}
  await tap('events');await tap('drift');await wait(()=>highwayReport().phase==='drive');await stage('drift')
  // A real page close/reopen, with the same storage and installed-worker
  // cache, not a synthetic "closed heap" subtraction against a live tab.
  assert(await page.evaluate(()=>!!navigator.serviceWorker.controller))
  await page.close()
  await context.setOffline(true)
  await tab();await stage('offlineNewTab');assert.equal(await page.evaluate(()=>highwayReport().phase),'menu')
  assert.equal(await page.evaluate(()=>navigator.serviceWorker.controller!==null),true)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({ok:true,baseline,atlasSHA256:first,version:browser.version(),errors}))
}finally{await browser?.close();await server.close()}
