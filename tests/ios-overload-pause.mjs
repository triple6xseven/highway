// npm run build, then node tests/ios-overload-pause.mjs
// A genuine browser task queue remains responsive during delayed animation
// delivery. This is a functional watchdog test, not Safari/phone FPS data.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [url]=server.resolvedUrls.local
  const nonce=randomUUID(),origin=new URL(url).origin
  const testURL=new URL(url)
  testURL.searchParams.set('ios-overload-fixture',nonce)
  browser=await chromium.launch(process.platform==='win32'?{channel:'chromium'}:
    {args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},
    deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(nonce=>{
    if(new URL(location.href).searchParams.get('ios-overload-fixture')!==nonce)return
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({
      quickMode:'solo',quality:'high',muted:true,view:'chase',control:'touch',
      graphics:{adaptiveQuality:true,resolution:60,target:'auto',aa:'none',effects:'low',shadows:'off'}
    }))

    const raf=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window)
    const pending=new Map(),recursive=new WeakSet()
    let last=0,id=0,loop=null,calling=null,one=0,every=0
    const state={draws:0,callbacks:0,hidden:0,lastLong:-Infinity,recent:[],delays:[],
      once(ms){one=ms},
      overload(ms){this.delays.length=0;every=ms},
      normal(){
        one=every=0
        for(const entry of pending.values()){
          if(entry.fn===loop&&entry.timer){
            clearTimeout(entry.timer)
            entry.timer=0
            entry.start()
          }
        }
      },
      get slow(){return every}
    }
    const proto=WebGL2RenderingContext.prototype
    for(const name of ['clear','drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
      const original=proto[name]
      proto[name]=function(...args){
        if(this.canvas.id==='canvas'){
          state.draws++
          // The real game loop has rescheduled the same callback by the
          // time it draws. Layout, previews and automation stay native.
          if(!loop&&calling&&recursive.has(calling))loop=calling
        }
        return original.apply(this,args)
      }
    }
    window.requestAnimationFrame=fn=>{
      if(fn===calling)recursive.add(fn)
      const token=++id
      const delay=fn===loop?(one||every):0
      if(delay&&one)one=0
      const entry={fn,timer:0,frame:0}
      entry.start=()=>{entry.frame=raf(stamp=>{
        pending.delete(token)
        if(fn===loop){
          if(last){
            const gap=stamp-last
            if(gap>=500)state.lastLong=stamp
            state.recent.push(Math.round(gap))
            if(state.recent.length>14)state.recent.shift()
            if(delay)state.delays.push({requested:delay,gap})
          }
          last=stamp
          state.callbacks++
        }
        const previous=calling
        calling=fn
        try{fn(stamp)}finally{calling=previous}
      })}
      pending.set(token,entry)
      if(delay)entry.timer=setTimeout(()=>{entry.timer=0;entry.start()},delay)
      else entry.start()
      return token
    }
    window.cancelAnimationFrame=token=>{
      const entry=pending.get(token)
      if(!entry)return
      if(entry.timer)clearTimeout(entry.timer)
      if(entry.frame)cancel(entry.frame)
      pending.delete(token)
    }
    document.addEventListener('visibilitychange',()=>{if(document.hidden)state.hidden++})
    window.overloadFixture=state
  },nonce)
  const page=await context.newPage()
  const errors=[]
  page.setDefaultTimeout(75000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',message=>{
    if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push(message.text())
  })
  const wait=(fn,arg,timeout)=>page.waitForFunction(fn,arg,{polling:40,timeout})
  const el=id=>page.locator('#'+id),tap=id=>el(id).tap()
  const preference=()=>page.evaluate(()=>{
    const {quality,graphics}=JSON.parse(localStorage.getItem('highway.afterglow.v1'))
    const {resolution,target,aa,effects,shadows,adaptiveQuality}=graphics
    return {quality,resolution,target,aa,effects,shadows,adaptiveQuality}
  })
  await page.goto(testURL.href)
  await wait(()=>window.highwayReport?.().draws>0&&window.overloadFixture?.callbacks>=3)
  await tap('city')
  await wait(()=>window.highwayReport?.().phase==='drive'&&highwayReport().city&&!highwayReport().city.pass&&highwayReport().timingSamples>=3)
  const settings=await preference()
  assert.equal(settings.quality,'high')
  assert.equal(settings.target,'auto')
  assert.equal(await page.evaluate(()=>highwayReport().openLAN),false)
  const evidence=()=>page.evaluate(()=>({mode:highwayReport().phase,hint:document.getElementById('pauseHint').textContent,
    delays:overloadFixture.delays.slice(-15),recent:overloadFixture.recent,lastLongAge:performance.now()-overloadFixture.lastLong}))
  const quiet=()=>wait(()=>{
    const f=overloadFixture
    return highwayReport().phase==='drive'&&performance.now()-f.lastLong>6100&&
      f.recent.length>=10&&f.recent.slice(-10).every(gap=>gap<120)
  },null,25000).catch(async e=>{throw new Error('No quiet City period: '+JSON.stringify(await evidence()),{cause:e})})

  // A real cold WebGL stall on a shared test runner can precede this step.
  // Wait out the published two-gap window before creating the isolated one.
  await quiet()
  await page.evaluate(()=>overloadFixture.once(620))
  await wait(()=>overloadFixture.delays.some(row=>row.requested===620&&row.gap>=550))
  const isolated=await evidence()
  assert.equal(isolated.mode,'drive','One isolated callback gap should not pause: '+JSON.stringify(isolated))
  await quiet()

  await page.evaluate(()=>overloadFixture.overload(150))
  try{
    await wait(()=>highwayReport().phase==='pause'&&getComputedStyle(document.getElementById('canvas')).visibility==='hidden',null,10000)
  }catch(error){
    throw new Error('The overload guard did not park a live City drive: '+JSON.stringify(await evidence()),{cause:error})
  }
  assert.match(await el('pauseHint').textContent(),/Paused after repeated frame stalls/i)
  assert(await el('pauseHint').isVisible())
  assert(await el('resume').isEnabled())
  const parkedDraws=await page.evaluate(()=>overloadFixture.draws)
  await tap('helpTab')
  await el('helpPage').waitFor({state:'visible'})
  assert(await el('pauseHint').isVisible(),'reason persists when the user opens Help')
  assert.equal(await el('helpTab').getAttribute('aria-selected'),'true')
  assert(await el('home').evaluate(button=>{
    const b=button.getBoundingClientRect()
    return !button.disabled&&b.width>0&&b.height>0&&button.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))
  }),'the ordinary Home action remains reachable while rendering is parked')
  // Let three throttled intervals pass. Neither Help nor the parked main
  // animation loop may submit an expensive canvas draw in the background.
  await page.waitForTimeout(510)
  const parked=await page.evaluate(()=>({draws:overloadFixture.draws,slow:overloadFixture.slow,hidden:overloadFixture.hidden,
    visibility:getComputedStyle(document.getElementById('canvas')).visibility,
    slowCallbacks:overloadFixture.delays.filter(row=>row.requested===150&&row.gap>=120).length}))
  assert.equal(parked.slow,150)
  assert.equal(parked.hidden,0,'page visibility did not produce an ordinary blur pause')
  assert(parked.slowCallbacks>=5,'the guard saw sustained real callback delays')
  assert.equal(parked.visibility,'hidden')
  assert.equal(parked.draws,parkedDraws,'the main canvas submits no draws while everything stays delayed')
  assert.deepEqual(await preference(),settings,'parking did not lower saved quality or change the cap')

  await page.evaluate(()=>overloadFixture.normal())
  await tap('resume')
  await wait(n=>highwayReport().phase==='drive'&&overloadFixture.draws>n&&
    getComputedStyle(document.getElementById('canvas')).visibility==='visible',parkedDraws)
  assert.equal(await page.evaluate(()=>highwayReport().quality),'high')
  assert.deepEqual(await preference(),settings)
  assert.deepEqual(errors,[])
  console.log('iOS overload: isolated '+Math.round(isolated.delays[0].gap)+'ms gap ignored; '+parked.slowCallbacks+
    ' slow RAF deliveries witnessed. City pauses, stops canvas draws, preserves preferences and allows Help/Home and healthy Resume.')
}finally{
  await browser?.close()
  await server.close()
}
