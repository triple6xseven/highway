import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

// Actual packaged game and real WebGL. Controlled page events exercise the
// application contract; this does not measure phone-wide RAM or Apple GPU behavior.
const orbital=process.argv.includes('--orbital')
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
    const fixture=window.memFixture={submits:0,losses:0,uploads:0,freed:0,earthBytes:0,earthUploads:0}
    // Count requested vertex/index storage released by actual GL calls, not
    // CPU copies, textures, driver residency, process RSS, or device thermals.
    const sizes=new WeakMap(),glp=WebGL2RenderingContext.prototype
    const allocate=glp.bufferData,drop=glp.deleteBuffer,update=glp.bufferSubData
    glp.bufferData=function(target,data,usage,srcOffset=0,length=0){
      const result=allocate.apply(this,arguments)
      fixture.uploads++
      const binding=target===this.ARRAY_BUFFER?this.ARRAY_BUFFER_BINDING:
        target===this.ELEMENT_ARRAY_BUFFER?this.ELEMENT_ARRAY_BUFFER_BINDING:null
      if(binding!==null){
        const buffer=this.getParameter(binding),unit=data?.BYTES_PER_ELEMENT??1
        const bytes=typeof data==='number'?data:length?length*unit:(data?.byteLength??0)-srcOffset*unit
        if(buffer)sizes.set(buffer,bytes)
      }
      return result
    }
    glp.bufferSubData=function(...args){fixture.uploads++;return update.apply(this,args)}
    glp.deleteBuffer=function(buffer){
      const result=drop.apply(this,arguments)
      if(sizes.has(buffer)){fixture.freed+=sizes.get(buffer);sizes.delete(buffer)}
      return result
    }
    const earthTextures=new WeakMap()
    for(const key of ['texImage2D','texSubImage2D']){
      const upload=glp[key]
      glp[key]=function(...args){
        const result=upload.apply(this,args)
        const image=args.at(-1)
        if(image instanceof HTMLImageElement&&image.src.endsWith('/orbital-earth.webp')){
          const texture=this.getParameter(this.TEXTURE_BINDING_2D)
          if(texture)earthTextures.set(texture,image.naturalWidth*image.naturalHeight*4)
          fixture.earthUploads++
        }
        return result
      }
    }
    const dropTexture=glp.deleteTexture
    glp.deleteTexture=function(texture){
      const result=dropTexture.apply(this,arguments)
      if(earthTextures.has(texture)){fixture.earthBytes+=earthTextures.get(texture);earthTextures.delete(texture)}
      return result
    }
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
  await page.locator('#summits div button').filter({hasText:orbital?'Orbital Descent':'Midnight Touge'}).tap()
  await wait(()=>highwayReport().phase==='drive'&&!!highwayReport().course)
  const read=()=>page.evaluate(()=>{
    const {phase,course,metres,draws,quality,resolution}=highwayReport()
    return {phase,name:course?.name,metres,draws,quality,resolution,lost:memFixture.gl.isContextLost()}
  })
  const requireNextDraw=async()=>{
    const last=await page.evaluate(()=>memFixture.submits)
    await wait(n=>memFixture.submits>n,last)
  }
  await requireNextDraw()
  if(orbital)await wait(()=>memFixture.earthUploads>0)
  const earthBefore=await page.evaluate(()=>memFixture.earthUploads)
  const before=await read()
  // First assert true inactivity while hidden while keeping the ability to
  // return to this live document with the same course and quality.
  const background=await page.evaluate(async()=>{
    const old=memFixture.freed,oldEarth=memFixture.earthBytes,oldUploads=memFixture.earthUploads
    memFixture.visibility(true)
    const total=memFixture.submits,upload=memFixture.uploads
    await memFixture.frames(8)
    const {width,height}=document.querySelector('#canvas')
    return {extraSubmits:memFixture.submits-total,extraUploads:memFixture.uploads-upload,
      freedVertexIndexBytes:memFixture.freed-old,freedEarthRGBABytes:memFixture.earthBytes-oldEarth,
      extraEarthUploads:memFixture.earthUploads-oldUploads,canvas:[width,height],lost:memFixture.gl.isContextLost()}
  })
  assert.equal(background.extraSubmits,0,'Hidden game performed WebGL draw calls')
  assert.equal(background.extraUploads,0,'Hidden game uploaded buffer data')
  assert.ok(background.freedVertexIndexBytes>0,'Hidden live pass retained every uploaded geometry buffer')
  assert.deepEqual(background.canvas,[1,1],'Hidden iOS page should release the full-size drawing buffer')
  assert.equal(background.extraEarthUploads,0)
  if(orbital)assert.ok(background.freedEarthRGBABytes>0,'Hidden Orbital still holds its Earth texture')
  assert.equal(background.lost,false,'Background sleep must keep a reusable context')
  await page.evaluate(()=>memFixture.visibility(false))
  await wait(()=>highwayReport().phase==='pause'&&!memFixture.gl.isContextLost())
  await el('resume').tap()
  await wait(()=>highwayReport().phase==='drive')
  assert.equal((await read()).name,before.name)
  assert.deepEqual((await read()).resolution,before.resolution)
  await requireNextDraw()
  if(orbital)await wait(n=>memFixture.earthUploads>n,earthBefore)
  // Either visibility event can race persisted pageshow. In both orders,
  // keep the parked page inert until *both* gates permit a real draw.
  for(const earlyShow of [false,true]){
    const frozen=await page.evaluate(async earlyShow=>{
      dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))
      memFixture.visibility(true)
      const n=memFixture.submits,u=memFixture.uploads
      if(earlyShow)dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
      else memFixture.visibility(false)
      dispatchEvent(new Event('focus'))
      dispatchEvent(new Event('resize'))
      await memFixture.frames(5)
      const result={draws:memFixture.submits-n,uploads:memFixture.uploads-u,
        surface:[memFixture.gl.drawingBufferWidth,memFixture.gl.drawingBufferHeight]}
      if(earlyShow)memFixture.visibility(false)
      else dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
      return result
    },earlyShow)
    assert.deepEqual(frozen,{draws:0,uploads:0,surface:[1,1]},'Premature graphics wake before both return signals')
    await wait(()=>highwayReport().phase==='pause'&&!memFixture.gl.isContextLost())
    assert.equal((await read()).name,before.name)
    assert.equal((await read()).quality,before.quality)
    assert.deepEqual((await read()).resolution,before.resolution,'Foreground draw resolution must not be reduced')
    await el('resume').tap()
    await wait(()=>highwayReport().phase==='drive')
    await requireNextDraw()
  }
  // Only permanent page exit may irreversibly release the rendering context.
  const ceased=await page.evaluate(async()=>{
    dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}))
    const n=memFixture.submits,u=memFixture.uploads
    dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}))
    dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
    memFixture.visibility(false)
    dispatchEvent(new Event('focus'))
    await memFixture.frames(12)
    return {lost:memFixture.gl.isContextLost(),losses:memFixture.losses,drew:memFixture.submits-n,uploaded:memFixture.uploads-u}
  })
  console.log(JSON.stringify({before,background,ceased}))
  assert.equal(ceased.lost,true,'Permanent pagehide leaves the live game WebGL context allocated')
  assert.equal(ceased.losses,1,'Duplicate permanent pagehide must not repeat GPU teardown')
  assert.equal(ceased.uploaded,0,'Late lifecycle events uploaded data after permanent exit')
  assert.equal(ceased.drew,0,'Permanent exit submitted additional draws')
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
