import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {preview} from 'vite'
import {chromium,devices} from 'playwright'

// A real user path; use --baseline with MENU_SCENERY_DIST for the old build.
// GL counters are allocation requests, not a reading of driver or iOS RAM.
const baseline=process.argv.includes('--baseline')
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',
  build:{outDir:process.env.MENU_SCENERY_DIST||'dist'},preview:{host:'127.0.0.1',port:0}})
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
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      variant:0,view:'chase',control:'touch',handling:'sport',weather:'clear',
      graphics:{adaptiveQuality:false,target:'30'}}))
    const f=window.sceneryFixture={draws:0,bytes:0,earthCount:0,earthFreed:0},gl=WebGL2RenderingContext.prototype
    const sizes=new WeakMap(),alloc=gl.bufferData,drop=gl.deleteBuffer
    gl.bufferData=function(target,data,usage,srcOffset=0,length=0){
      const result=alloc.apply(this,arguments)
      const binding=target===this.ARRAY_BUFFER?this.ARRAY_BUFFER_BINDING:
        target===this.ELEMENT_ARRAY_BUFFER?this.ELEMENT_ARRAY_BUFFER_BINDING:null
      if(binding!==null){
        const buffer=this.getParameter(binding),unit=data?.BYTES_PER_ELEMENT??1
        if(buffer)sizes.set(buffer,typeof data==='number'?data:length?length*unit:(data?.byteLength??0)-srcOffset*unit)
      }
      return result
    }
    gl.deleteBuffer=function(buffer){
      const result=drop.apply(this,arguments)
      if(sizes.has(buffer)){f.bytes+=sizes.get(buffer);sizes.delete(buffer)}
      return result
    }
    const earth=new WeakMap(),scaled=new WeakSet(),dropTexture=gl.deleteTexture
    const copy=CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage=function(image,...rest){
      const result=copy.apply(this,arguments)
      if(image instanceof HTMLImageElement&&image.src.endsWith('/orbital-earth.webp'))scaled.add(this.canvas)
      return result
    }
    for(const key of ['texImage2D','texSubImage2D']){
      const original=gl[key]
      gl[key]=function(...args){
        const result=original.apply(this,args),image=args.at(-1)
        if(scaled.has(image)||image instanceof HTMLImageElement&&image.src.endsWith('/orbital-earth.webp')){
          const texture=this.getParameter(this.TEXTURE_BINDING_2D)
          if(texture){f.earthCount++;earth.set(texture,(image.naturalWidth||image.width)*(image.naturalHeight||image.height)*4)}
        }
        return result
      }
    }
    gl.deleteTexture=function(texture){
      const result=dropTexture.apply(this,arguments)
      if(earth.has(texture)){f.earthFreed+=earth.get(texture);earth.delete(texture)}
      return result
    }
    for(const key of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
      const original=gl[key]
      gl[key]=function(...args){f.draws++;return original.apply(this,args)}
    }
  })
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  page.setDefaultTimeout(45000)
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{polling:100})
  const tap=id=>page.locator('#'+id).tap()
  const report=()=>page.evaluate(()=>{
    const r=highwayReport()
    return {phase:r.phase,resident:r.passStream?.resident,built:r.passStream?.built,
      name:r.course?.name,quality:r.quality,resolution:r.resolution,
      draws:sceneryFixture.draws,bytes:sceneryFixture.bytes,earthFreed:sceneryFixture.earthFreed,t:performance.now()}
  })
  async function enter(){
    await tap('downhill')
    await page.locator('#summits nav button[data-side="1"]').tap()
    await page.locator('#summits div button').filter({hasText:'Orbital Descent'}).tap()
    await wait(()=>highwayReport().phase==='drive'&&highwayReport().passStream.resident>0)
  }
  await page.goto(addr)
  await wait(()=>window.highwayReport?.().draws>0)
  await enter()
  await wait(()=>sceneryFixture.earthCount>0)
  await tap('pause')
  await wait(()=>highwayReport().phase==='pause')
  await page.waitForTimeout(500)
  const paused=await report()
  await page.waitForTimeout(6700)
  const stillPaused=await report()
  assert.equal(stillPaused.resident,paused.resident,'Do not evict a resumable paused route')
  assert.equal(stillPaused.draws,paused.draws)
  await tap('resume')
  await wait(()=>highwayReport().phase==='drive')
  const resumed=await report()
  assert.equal(resumed.name,paused.name)
  await tap('pause')
  await tap('home')
  await tap('settings')
  await wait(()=>highwayReport().phase==='settings')
  await page.waitForTimeout(700)
  const panel=await report()
  assert.ok(panel.resident>0,'Quick return grace should retain the route')
  await page.waitForTimeout(10000)
  const after=await report()
  assert.equal(after.phase,'settings')
  assert.equal(after.built,panel.built,'Static screens must not construct replacement sections')
  assert.equal(after.draws,panel.draws,'Maintenance must not paint the static panel again')
  assert.deepEqual(after.resolution,panel.resolution)
  console.log(JSON.stringify({baseline,paused,stillPaused,resumed,panel,after,
    releasedVertexIndexBytes:after.bytes-panel.bytes,extraDraws:after.draws-panel.draws}))
  if(baseline){
    assert.equal(after.resident,panel.resident,'Expected the old stranded static-screen owner')
    assert.equal(after.earthFreed,panel.earthFreed)
  }
  else {
    assert.equal(after.resident,0,'Static settings stranded the previous pass')
    assert.ok(after.bytes>panel.bytes,'Real GPU geometry should be released')
    assert.equal(after.earthFreed-panel.earthFreed,1024*512*4,'Retire the unused Eco Earth base texture')
  }
  await tap('close')
  await enter()
  const reentered=await report()
  assert.equal(reentered.name,paused.name)
  assert.equal(reentered.quality,paused.quality)
  assert.deepEqual(reentered.resolution,paused.resolution)
  if(!baseline)await wait(()=>sceneryFixture.earthCount>=2)
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
