import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

// npm run build && node tests/fresh-profile-journey.mjs > journey.jsonl
// Add --viewport=390x844, --seconds=15 or --dist=/path/to/package for comparisons.
// Empty profile (no saved settings). All logs go to stdout; only same-origin GETs
// reach the loopback server. Do not equate SwiftShader timings with iPhone FPS,
// driver/GPU time, thermal pressure or phone-wide RAM. No forced GC or gl.finish().
const root=fileURLToPath(new URL('../',import.meta.url))
const opt=(k,d)=>process.argv.find(s=>s.startsWith('--'+k+'='))?.slice(k.length+3)??d
const size=String(opt('viewport','896x414')).match(/^(\d+)x(\d+)$/)
assert(size,'--viewport expects WIDTHxHEIGHT')
const [width,height]=size.slice(1).map(Number),seconds=Number(opt('seconds',5))
assert(width>=320&&width<=1920&&height>=320&&height<=1920,'viewport dimensions must be 320…1920 CSS px')
assert(Number.isFinite(seconds)&&seconds>=1&&seconds<=120,'--seconds must be 1…120')
const dist=opt('dist','dist'),route='Midnight Touge'
const emit=(type,data={})=>console.log(JSON.stringify({schema:'highway.journey/1',type,...data}))
const ms=n=>Math.round(n*100)/100
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',build:{outDir:dist},preview:{host:'127.0.0.1',port:0}})
let browser,stage='startup',keys,build
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,screen:{width,height},viewport:{width,height},deviceScaleFactor:1,serviceWorkers:'block'})
  let blockedHttp=0,blockedSockets=0
  await context.route('**/*',r=>{
    if(new URL(r.request().url()).origin===origin&&r.request().method()==='GET')return r.continue()
    blockedHttp++;return r.abort()
  })
  await context.routeWebSocket('**/*',ws=>{blockedSockets++;return ws.close()})
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    const fresh=localStorage.getItem('highway.afterglow.v1')===null
    let win=null,losses=0
    document.addEventListener('webglcontextlost',()=>losses++,true)
    const raf=window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame=function(fn){
      return raf(function(t){
        const w=win
        if(!w)return fn.call(this,t)
        const d=w.drawCalls
        w.callbacks++
        try{return fn.call(this,t)}finally{
          w.rafDrawCalls+=w.drawCalls-d
          if(w.drawCalls!==d&&w.lastDrawStamp!==t){
            if(w.lastDrawStamp!==null)w.drawGaps.push(t-w.lastDrawStamp)
            w.lastDrawStamp=t;w.drawFrames++
          }
        }
      })
    }
    const p=WebGL2RenderingContext.prototype
    for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
      const original=p[k]
      p[k]=function(){if(win)win.drawCalls++;return original.apply(this,arguments)}
    }
    const state=()=>{
      const r=window.highwayReport()
      return {phase:r.phase,build:r.build,ticks:r.ticks,metres:r.metres,city:r.city?{x:r.city.x,z:r.city.z}:null,
        course:r.course?.name??null,quality:r.quality,targetFps:r.targetFps,adaptive:r.adaptiveQuality,
        resolution:r.resolution,sceneGeometries:r.geometries,sceneTextures:r.textures,shaderPrograms:r.shaders,
        lastDrawCalls:r.draws,lastTriangles:r.triangles,cityTiles:r.cityResident,cityBytes:r.cityStream?.liveBytes??0,
        passSections:r.passStream?.resident??0,lost:r.lost}
    }
    window.journeyProbe={fresh,begin(){
      const first=state()
      win={first,start:performance.now(),callbacks:0,drawCalls:0,rafDrawCalls:0,drawFrames:0,lastDrawStamp:null,drawGaps:[]}
    },end(){
      const w=win,elapsedMs=performance.now()-w.start
      win=null
      // Nearest rank over intervals between draw-producing RAF frames only.
      // No '0 ms p95' fiction when there are fewer than two drawn frames.
      const gaps=w.drawGaps.sort((a,b)=>a-b),q=f=>gaps.length?+gaps[Math.ceil(f*gaps.length)-1].toFixed(2):null
      return {elapsedMs:+elapsedMs.toFixed(2),drawnFps:+(w.drawFrames*1000/elapsedMs).toFixed(2),rafCallbacks:w.callbacks,drawnFrames:w.drawFrames,drawCalls:w.drawCalls,
        drawsOutsideRAF:w.drawCalls-w.rafDrawCalls,drawIntervalsMs:{n:gaps.length,p50:q(.5),p95:q(.95),p99:q(.99),max:q(1),
          over50:gaps.filter(v=>v>50).length},first:w.first,last:state(),contextLosses:losses}
    }}
  })
  const p=await context.newPage(),errors=[]
  keys=p.keyboard
  p.setDefaultTimeout(75000)
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{if(/GL_OUT_OF_MEMORY|INVALID_(?:OPERATION|VALUE|ENUM)|Shader Error/i.test(m.text()))errors.push(m.text())})
  const cdp=await context.newCDPSession(p)
  await cdp.send('Performance.enable',{timeDomain:'threadTicks'})
  const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(v=>[v.name,v.value]))
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{polling:100})
  const tap=id=>p.locator('#'+id).tap()
  async function enter(label,action){
    stage=label
    emit('transition-start',{stage,build})
    const t=performance.now();await action()
    emit('transition-ready',{stage,build,uiJourneyElapsedMs:ms(performance.now()-t)})
  }
  async function sample(label,phase,drive=false){
    stage=label
    if(drive)await keys.down('ArrowUp')
    try{
      // CDP bracket includes the two boundary round-trips. Task/script/etc.
      // metrics are nested main-thread CPU durations, NOT additive or GPU times.
      const a=await metrics()
      await p.evaluate(()=>journeyProbe.begin())
      await p.waitForTimeout(seconds*1000)
      const row=await p.evaluate(()=>journeyProbe.end()),b=await metrics()
      const delta=k=>{assert(Number.isFinite(a[k])&&Number.isFinite(b[k]),'missing CDP metric '+k);return ms(1000*(b[k]-a[k]))}
      const cpuMs={task:delta('TaskDuration'),script:delta('ScriptDuration'),layout:delta('LayoutDuration'),style:delta('RecalcStyleDuration')}
      for(const m of [a,b])assert(Number.isFinite(m.JSHeapUsedSize)&&m.JSHeapUsedSize>0,'missing JS heap metric')
      const heapUsedBytes={first:a.JSHeapUsedSize,last:b.JSHeapUsedSize,delta:b.JSHeapUsedSize-a.JSHeapUsedSize}
      emit('sample',{stage,build,input:drive?'held ArrowUp':'none',...row,mainThreadCpuMs:cpuMs,heapUsedBytes})
      assert.equal(row.first.build,build);assert.equal(row.last.build,build)
      assert.equal(row.first.phase,phase);assert.equal(row.last.phase,phase)
      assert(!row.last.lost&&row.contextLosses===0)
      if(phase==='pause')assert(row.drawnFrames===0&&row.first.ticks===row.last.ticks,'pause kept rendering or simulating')
      else assert(row.drawnFrames>0&&row.drawCalls>0,'stage rendered no frames')
      if(drive){
        const travel=row.last.city?Math.hypot(row.last.city.x-row.first.city.x,row.last.city.z-row.first.city.z):row.last.metres-row.first.metres
        assert(row.last.ticks>row.first.ticks&&travel>0,'ride did not advance')
      }
    }finally{if(drive)await keys.up('ArrowUp')}
  }
  emit('environment',{engine:'Chromium',version:browser.version(),node:process.versions.node,graphicsRequested:'SwiftShader',hardwarePhone:false,profile:'fresh; offline standalone emulation',
    viewport:[width,height],dpr:1,sampleSeconds:seconds,cpuClock:'CDP threadTicks',heap:'V8 used heap; GC not forced',route})
  await enter('first Home',async()=>{
    await p.goto(addr)
    await wait(()=>window.highwayReport?.().phase==='menu'&&highwayReport().draws>0)
    build=await p.evaluate(()=>highwayReport().build)
    assert(build&&await p.evaluate(()=>journeyProbe.fresh),'expected a packaged build and empty profile')
  })
  const renderer=await p.evaluate(()=>{
    const gl=document.querySelector('#canvas').getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info')
    return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
  })
  emit('build',{build,renderer,fresh:true})
  await sample('Home','menu')
  await enter('Garage',async()=>{await tap('openGarage');await wait(()=>highwayReport().phase==='garage')})
  await sample('Garage','garage')
  await enter('City',async()=>{
    await tap('leaveGarage');await tap('city')
    await wait(()=>{const r=highwayReport();return r.phase==='drive'&&!!r.city&&r.cityResident>0})
  })
  await sample('City drive','drive',true)
  await enter('Downhill',async()=>{
    await tap('pause');await tap('home');await tap('downhill')
    await p.locator('#summits nav button[data-side="1"]').tap()
    await p.locator('#summits div button').filter({hasText:route}).tap()
    await wait(name=>{const r=highwayReport();return r.phase==='drive'&&r.course?.name===name&&r.passStream?.resident>0},route)
  })
  await sample('Downhill drive','drive',true)
  await enter('Pause',async()=>{
    await tap('pause');await wait(()=>highwayReport().phase==='pause')
    // Entering pause deliberately draws its final still. Let the render loop
    // present it before opening the steady-state observation window.
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
  })
  await sample('Pause','pause')
  assert.deepEqual(errors,[])
  emit('result',{ok:true,build,blockedHttp,blockedSockets,pageOrGLErrors:0})
}catch(e){emit('result',{ok:false,stage,build,error:String(e?.message??e)});throw e}
finally{await keys?.up('ArrowUp').catch(()=>{});await browser?.close();await server.close()}
