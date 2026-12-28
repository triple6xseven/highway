// Built game, stock app resize listeners, real WebGL. Canvas setter dimensions
// are requests, not measurements of iOS driver memory or screenshot performance.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',build:{outDir:process.env.ROTATION_BASELINE_DIST||'dist'},preview:{host:'127.0.0.1',port:0}})
const fxaa=process.argv.includes('--fxaa')
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:640,height:300},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',ws=>ws.close())
  await context.addInitScript(fxaa=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quality:'ultra',quickMode:'solo',muted:true,
      graphics:{adaptiveQuality:false,resolution:110,aa:fxaa?'fxaa':'auto'}}))
    const events=window.surfaceTrace=[]
    for(const key of ['width','height']){
      const proto=HTMLCanvasElement.prototype,d=Object.getOwnPropertyDescriptor(proto,key)
      Object.defineProperty(proto,key,{...d,set(value){
        d.set.call(this,value)
        if(this.id==='canvas')events.push([key,this.width,this.height])
      }})
    }
    const p=WebGL2RenderingContext.prototype,del=p.deleteFramebuffer
    p.deleteFramebuffer=function(fb){
      if(this.canvas.id==='canvas')events.push(['retire'])
      return del.call(this,fb)
    }
  },fxaa)
  const page=await context.newPage(),errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await page.locator('#arcade').click()
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().draws>0)
  const sequence=await page.evaluate(async()=>{
    // Use fixed CSS extents instead of CDP rotation timing so the square
    // followed by a settled landscape can be repeated identically in CI.
    const canvas=document.getElementById('canvas'),gl=canvas.getContext('webgl2')
    const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    const rows=[]
    for(const [w,h] of [[300,640],[465,450],[640,300],[300,640],[640,300],[640,300]]){
      const start=[canvas.width,canvas.height]
      surfaceTrace.length=0
      Object.defineProperties(window,{innerWidth:{configurable:true,value:w},innerHeight:{configurable:true,value:h}})
      dispatchEvent(new Event('resize'))
      await paint()
      const a=highwayReport()
      rows.push({start,end:a.resolution,events:surfaceTrace.slice(),phase:a.phase,quality:a.quality,samples:a.samples,aa:a.effectiveAA,adaptive:a.adaptiveQuality,scale:a.renderScale,
        final:[gl.drawingBufferWidth,gl.drawingBufferHeight],viewport:Array.from(gl.getParameter(gl.VIEWPORT)),
        targetClear:gl.getParameter(gl.FRAMEBUFFER_BINDING)===null,lost:gl.isContextLost()})
    }
    // Several layout notifications before the game can present again:
    // keep the final landscape buffer untouched rather than spending two
    // complete scene/default target sets on dimensions nobody could see.
    surfaceTrace.length=0
    for(const [w,h] of [[300,640],[465,450],[640,300]]){
      Object.defineProperties(window,{innerWidth:{configurable:true,value:w},innerHeight:{configurable:true,value:h}})
      dispatchEvent(new Event('resize'))
    }
    await paint()
    return {rows,burst:surfaceTrace.slice()}
  })
  await context.close()
  console.log(JSON.stringify(sequence))
  for(const [i,s] of sequence.rows.entries()){
    const [w,h]=s.end,[oldW,oldH]=s.start
    assert.deepEqual(s.final,s.end)
    assert.deepEqual(s.viewport,[0,0,w,h])
    assert(s.targetClear&&!s.lost&&s.phase==='drive'&&s.quality==='ultra')
    assert(fxaa?s.samples===0&&s.aa==='fxaa':s.samples>0&&s.samples===sequence.rows[0].samples)
    assert.equal(s.adaptive,false);assert.equal(s.scale,1.1)
    const firstWrite=s.events.findIndex(([k])=>k!=='retire')
    const maxPixels=Math.max(w*h,oldW*oldH)
    for(const [k,x,y] of s.events)if(k!=='retire')assert(x*y<=maxPixels,`rotation ${i} briefly requested ${x}×${y}, envelope ${maxPixels} px`)
    if(i===sequence.rows.length-1)assert.equal(s.events.length,0,'unchanged viewport must allocate nothing')
    else assert(firstWrite>0&&s.events[0][0]==='retire','old scene target must retire before resizing the visible buffer')
  }
  assert.deepEqual(sequence.rows.at(-2).end,sequence.rows[0].start)
  assert.deepEqual(sequence.burst,[],'no unpresented intermediate target allocation')
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
