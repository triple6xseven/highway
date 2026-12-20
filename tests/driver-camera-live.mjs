
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium} from 'playwright'

// Exercise the actual shortcut, render loop, pause button and camera menu.
// Instrument method boundaries only in this test so no profiler runs in-game.
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await createServer({root,base:'/',server:{host:'127.0.0.1',port:0,open:false,watch:null,hmr:false}})
let browser
try{
  await server.listen()
  const [url]=server.resolvedUrls.local
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:
    {args:['--enable-unsafe-swiftshader']})
  async function fresh(){
    const ctx=await browser.newContext({hasTouch:true,viewport:{width:896,height:414},serviceWorkers:'block'})
    await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    await ctx.addInitScript(()=>{
      Object.defineProperty(navigator,'onLine',{value:false})
      Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({view:'chase',quality:'eco',muted:true,quickMode:'solo',control:'thumb',keepThumb:false}))
    })
    const page=await ctx.newPage()
    page.setDefaultTimeout(45000)
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    await page.goto(url)
    await page.waitForFunction(()=>window.highwayReport?.().draws>0)
    await page.evaluate(async()=>{
      const {DriverSeat}=await import('/src/driver-seat.js')
      const d=window.driverProbe={warm:[],render:[],inside:'',build:0,atlas:0}
      const original=DriverSeat.prototype.build
      DriverSeat.prototype.build=function(...args){
        if(d.inside==='render')d.build++
        if(d.restoring&&d.inside)d.restoring.build++
        return original.apply(this,args)
      }
      const text=CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText=function(...args){
        if(d.inside==='render')d.atlas++
        if(d.restoring&&d.inside)d.restoring.atlas++
        return text.apply(this,args)
      }
      for(const method of ['createShader','texSubImage2D']){
        const original=WebGL2RenderingContext.prototype[method]
        WebGL2RenderingContext.prototype[method]=function(...args){
          if(d.restoring&&d.inside)d.restoring[d.inside][method]++
          return original.apply(this,args)
        }
      }
      for(const k of ['warm','render']){
        const original=DriverSeat.prototype[k]
        DriverSeat.prototype[k]=function(...args){
          const at=performance.now(),prev=d.inside
          d.inside=k
          try{return original.apply(this,args)}
          finally{
            d.inside=prev
            const ms=performance.now()-at
            if(d[k].length<200){
              const {view,phase,ticks,metres,speed,control,wheel}=highwayReport()
              d[k].push({ms,view,phase,ticks,metres,speed,control,radius:wheel?.rx,frame:document.timeline.currentTime})
            }
            if(k==='warm'&&d.afterWarm)queueMicrotask(d.afterWarm)
          }
        }
      }
    })
    return {page,ctx,errors}
  }
  const cycle=(page,n)=>page.evaluate(n=>{
    for(let i=0;i<n;i++)document.querySelector('#switchView').click()
  },n)
  async function drive(page){
    await page.locator('#arcade').tap()
    await page.waitForFunction(()=>highwayReport().phase==='drive')
    await page.keyboard.down('w')
    await page.waitForFunction(()=>highwayReport().speed>2)
  }
  const ready=page=>page.waitForFunction(()=>driverProbe.render.length&&highwayReport().view==='driver'&&highwayReport().wheel?.rx>0)
  const result=page=>page.evaluate(()=>({warm:driverProbe.warm,render:driverProbe.render.slice(0,1),
    syncBuild:driverProbe.build,syncText:driverProbe.atlas,metres:highwayReport().metres,speed:highwayReport().speed}))

  const summary=sample=>({warmFrames:new Set(sample.warm.map(s=>s.frame)).size,
    syncBuild:sample.syncBuild,syncText:sample.syncText,firstMs:sample.render[0].ms.toFixed(1)})
  const validate=sample=>{
    assert.equal(sample.syncBuild,0,'The first Driver frame must not build cabin geometry')
    assert.equal(sample.syncText,0,'The first Driver frame must not rasterize dial text')
    assert(sample.render[0].radius>0,'The first Driver frame must project the steering wheel')
    assert.equal(sample.render[0].control,'wheel')
    assert.equal(sample.render[0].view,'driver')
  }
  const live=await fresh()
  await drive(live.page)
  assert.equal(await live.page.evaluate(()=>driverProbe.warm.length+driverProbe.render.length),0)
  const before=await live.page.evaluate(()=>highwayReport().metres)
  await cycle(live.page,4)
  await ready(live.page)
  const direct=await result(live.page)
  console.log('Live Driver switch',summary(direct))
  validate(direct)
  const outside=direct.warm.filter(s=>s.view==='chase')
  assert(new Set(outside.map(s=>s.frame)).size>=7,'Warm-up should span external drive frames')
  assert(outside.every(s=>s.phase==='drive'&&s.control==='thumb'),'Keep the active view and controls')
  assert(outside.at(-1).ticks>outside[0].ticks&&outside.at(-1).metres>before,'Keep driving during preparation')
  assert.deepEqual(live.errors,[])
  await live.page.evaluate(()=>{
    const canvas=document.getElementById('canvas')
    const extension=canvas.getContext('webgl2').getExtension('WEBGL_lose_context')
    if(!extension)throw Error('Chromium does not expose WEBGL_lose_context')
    driverProbe.context=extension
    driverProbe.restoring={build:0,atlas:0,warm:{createShader:0,texSubImage2D:0},render:{createShader:0,texSubImage2D:0}}
    driverProbe.warm=[]
    driverProbe.render=[]
    extension.loseContext()
  })
  await live.page.waitForFunction(()=>highwayReport().lost&&highwayReport().phase==='pause')
  await live.page.evaluate(()=>driverProbe.context.restoreContext())
  await live.page.waitForFunction(()=>!highwayReport().lost)
  await ready(live.page)
  const restored=await live.page.evaluate(()=>driverProbe.restoring)
  console.log('Driver after WebGL restore',restored)
  assert.equal(restored.build,0,'Reuse cabin geometry after WebGL restore')
  assert.equal(restored.atlas,0,'Reuse the dial atlas after WebGL restore')
  assert(restored.warm.createShader>0&&restored.warm.texSubImage2D>0,'Recreate GPU resources in warm-up')
  assert.deepEqual(restored.render,{createShader:0,texSubImage2D:0},'Do not recreate GPU programs or upload the atlas during Driver draws')
  await live.page.locator('#resume').tap()
  await live.page.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().view==='driver')
  assert.deepEqual(live.errors,[])
  await live.ctx.close()

  const menu=await fresh()
  await drive(menu.page)
  await menu.page.locator('#pause').tap()
  await menu.page.locator('#cameraTab').tap()
  await menu.page.locator('#camera [data-value=driver]').tap()
  await ready(menu.page)
  assert.equal(await menu.page.evaluate(()=>highwayReport().phase),'pause')
  await menu.page.locator('#resume').tap()
  await menu.page.waitForFunction(()=>highwayReport().phase==='drive')
  const parked=await result(menu.page)
  console.log('Parked Driver switch',summary(parked))
  validate(parked)
  assert.deepEqual(menu.errors,[])
  await menu.ctx.close()

  const rapid=await fresh()
  const p=rapid.page
  await drive(p)
  await p.evaluate(()=>{
    // Interrupt immediately after the first real preparation stage, not after
    // an arbitrary timer that could land on either side of the handoff.
    driverProbe.afterWarm=()=>{
      delete driverProbe.afterWarm
      driverProbe.requested=document.querySelector('#camera [data-value=driver]').getAttribute('aria-pressed')
      document.querySelector('#switchView').click()
      driverProbe.cancelTick=highwayReport().ticks
    }
  })
  await cycle(p,4)
  await p.waitForFunction(()=>driverProbe.cancelTick&&highwayReport().ticks>driverProbe.cancelTick+12)
  const cancelled=await p.evaluate(()=>({stages:driverProbe.warm.length,renders:driverProbe.render.length,
    view:highwayReport().view,requested:driverProbe.requested,control:highwayReport().control,
    saved:JSON.parse(localStorage.getItem('highway.afterglow.v1')).view}))
  assert.deepEqual(cancelled,{stages:1,renders:0,view:'chase',requested:'true',control:'thumb',saved:'chase'})
  await p.evaluate(()=>{
    driverProbe.afterWarm=()=>{
      document.querySelector('#pause').click()
      driverProbe.afterWarm=()=>{
        delete driverProbe.afterWarm
        driverProbe.actuallyPaused=highwayReport().phase==='pause'
        document.querySelector('#resume').click()
      }
    }
  })
  await cycle(p,4)
  await ready(p)
  const interrupted=await result(p)
  assert.equal(await p.evaluate(()=>driverProbe.actuallyPaused&&highwayReport().phase==='drive'),true)
  validate(interrupted)
  assert.deepEqual(rapid.errors,[])
  console.log('Cancel and replace during preparation; pause and resume',summary(interrupted))
  await rapid.ctx.close()
}finally{
  await Promise.all([browser?.close(),server.close()])
}
