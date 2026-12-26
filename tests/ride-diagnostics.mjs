
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import inbox from '../diagnostics/worker.js'
import {storage} from './ride-fixture.js'
import {areas,telemetryColumns as columns,endpoint,limit,modes,telemetrySpikeColumns as spikeColumns,summaryColumns,telemetryVersion as version} from '../diagnostics/format.js'
import {passes} from '../src/touge-track.js'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',preview:{host:'127.0.0.1',port:0,open:false}})
const db=storage()
const rideRoute=process.argv.find(arg=>arg.startsWith('--route='))?.slice(8)??'Foxfire Steps'
assert(passes.some(([name])=>name===rideRoute),'Unknown Downhill route')
const hitches=process.argv.includes('--hitches'),stages=process.argv.includes('--stages'),outsideUI=process.argv.includes('--outside-ui')
let browser
try{
  const [url]=server.resolvedUrls.local
  browser=await chromium.launch({
    executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']
  })
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,deviceScaleFactor:1})
  const origin=new URL(url).origin
  await context.routeWebSocket('**/*',ws=>ws.close())
  const bodies=[]
  const cors={
    'access-control-allow-origin':origin,
    'access-control-allow-methods':'POST',
    'access-control-allow-headers':'Content-Type'
  }
  await context.route('**/*',async route=>{
    const req=route.request()
    if(new URL(req.url()).origin===origin)return route.continue()
    if(req.url()!==endpoint)return route.abort('blockedbyclient')
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors})
    assert.equal(req.method(),'POST')
    const body=req.postData()
    bodies.push(body)
    const result=await inbox.fetch(new Request(endpoint,{method:'POST',headers:{
      'Origin':'https://triple6xseven.github.io','Content-Type':req.headers()['content-type'],
      'Content-Length':String(Buffer.byteLength(body))
    },body}),{RIDES:db})
    // Simulate losing the acknowledgement after storage, not merely a
    // request that never reached the inbox.
    return route.fulfill({status:bodies.length===1&&result.ok?503:result.status,headers:cors,json:await result.json()})
  })
  const autoUpload=[]
  context.on('request',req=>{
    // Track every attempted send, even a request routed through a worker
    // or attempted offline before the mock server sees a POST.
    if(req.url()===endpoint&&req.method()==='POST')autoUpload.push(req.url())
  })
  const seed=({stages=false,outsideUI=false}={})=>{
    window.rideGpuCalls={fenceSync:0,clientWaitSync:0,timerExtension:0,beginQuery:0}
    const proto=WebGL2RenderingContext.prototype
    for(const name of ['fenceSync','clientWaitSync','getExtension','beginQuery']){
      const original=proto[name]
      proto[name]=function(...args){
        if(name!=='getExtension')window.rideGpuCalls[name]++
        else if(args[0]==='EXT_disjoint_timer_query_webgl2')window.rideGpuCalls.timerExtension++
        return original.apply(this,args)
      }
    }
    let delay=null
    Object.defineProperty(navigator,'getGamepads',{value:()=>{
      if(delay){
        const done=delay
        delay=null
        const start=performance.now()
        while(performance.now()-start<750){}
        done(performance.now()-start)
      }
      return []
    }})
    if(stages){
      window.injectInputDelay=()=>new Promise(resolve=>{
        const before=highwayReport().timingSamples
        // The second rAF observer follows at least one full game callback
        // after the injected one, regardless of same-frame callback order.
        delay=blockedMs=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve({before,blockedMs})))
      })
    }
    if(stages||outsideUI)Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.lastTimingCopy=text}}})
    Object.defineProperty(navigator,'standalone',{value:true})
    const browserOnline=Object.getOwnPropertyDescriptor(Navigator.prototype,'onLine').get.bind(navigator)
    window.diagnosticsOnline=true
    Object.defineProperty(navigator,'onLine',{get:()=>browserOnline()&&window.diagnosticsOnline})
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      muted:true,quickMode:'solo',nick:'PrivateNick',quality:'eco',variant:0,
      ...(outsideUI?{graphics:{adaptiveQuality:false,target:'30'}}:stages?{graphics:{adaptiveQuality:false}}:{})
    }))
  }
  await context.addInitScript(seed,{stages,outsideUI})
  if(hitches)await context.addInitScript(()=>{
    // Test only: postpone RAF delivery while the task queue stays live,
    // or block that same queue without changing the app's callbacks.
    const raf=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window)
    let heldUntil=0,recordAt=0
    const pending=new Map()
    document.addEventListener('click',event=>{
      if(event.target.closest('#serverRecord[data-stage=idle]'))recordAt=performance.now()
    },true)
    window.requestAnimationFrame=callback=>{
      const invoke=stamp=>{
        if(performance.now()<heldUntil)pending.set(id,raf(invoke))
        else{pending.delete(id);callback(stamp)}
      }
      const id=raf(invoke)
      pending.set(id,id)
      return id
    }
    window.cancelAnimationFrame=id=>{
      cancel(pending.get(id)??id)
      pending.delete(id)
    }
    window.injectOutsideHitch=kind=>new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error('Hitch test never reached RAF: '+kind)),6000)
      raf(()=>setTimeout(()=>{
        const begin=performance.now(),end=begin+330
        let inside=0
        const watch=setInterval(()=>{
          const at=performance.now()
          if(at>=begin+30&&at<=end-30)inside++
        },34)
        if(kind==='task'){while(performance.now()<end){}}
        else heldUntil=end
        setTimeout(()=>{
          clearInterval(watch)
          clearTimeout(timeout)
          resolve({kind,end:end-recordAt,inside})
        },40+Math.max(0,end-performance.now()))
      },0))
    })
  })
  const errors=[]
  const track=page=>{
    page.setDefaultTimeout(45000)
    page.on('pageerror',error=>errors.push(error.message))
    return page
  }
  let page=track(await context.newPage())
  const el=id=>page.locator('#'+id)
  const tap=id=>el(id).tap()
  const ready=()=>page.waitForFunction(()=>window.highwayReport?.().draws>0)
  async function help(){
    await ready()
    await tap('settings')
    await tap('helpTab')
  }
  async function idle(expectedPosts){
    assert(await el('serverRide').isVisible())
    assert.equal(await el('serverRecord').getAttribute('data-stage'),'idle')
    assert(await el('serverRecord').isEnabled())
    assert(await el('serverDiscard').isHidden())
    assert.equal(await el('serverRideSize').textContent(),'')
    assert.equal(bodies.length,expectedPosts)
    assert.equal(autoUpload.length,expectedPosts,'Only explicit actions may attempt upload')
  }
  const message=(part)=>page.waitForFunction(text=>
    document.querySelector('#serverRideStatus').textContent.includes(text),part)

  await page.goto(url)
  await help()
  await idle(0)
  // The actual release cache is ready before the test takes the next
  // document offline. Neither the mock inbox nor its data is cached.
  await page.waitForFunction(async()=>(await navigator.serviceWorker.getRegistration())?.active?.state==='activated')
  const readGpu=()=>page.evaluate(()=>window.rideGpuCalls)
  assert.deepEqual(await readGpu(),{fenceSync:0,clientWaitSync:0,timerExtension:0,beginQuery:0},'Idle Help must not probe GPU')
  await tap('serverRecord')
  assert.equal(await el('serverRecord').getAttribute('data-stage'),'recording')
  await tap('close')
  await tap('downhill')
  await page.locator('#summits div button').filter({hasText:rideRoute}).tap()
  await page.waitForFunction(()=>highwayReport().phase==='drive')
  assert.equal(await page.evaluate(()=>highwayReport().world),rideRoute,'Report the road actually selected in Downhill')
  await page.keyboard.down('w')
  await page.waitForFunction(()=>highwayReport().descent?.elapsed>1100)
  if(outsideUI){
    for(const [width,height] of [[844,414],[414,896],[852,414],[414,844],[844,414],[896,414]]){
      await page.setViewportSize({width,height})
      await page.waitForTimeout(140)
    }
  }
  const interruptions=[]
  if(hitches)for(const kind of ['task','raf']){
    await page.waitForTimeout(1380)
    interruptions.push(await page.evaluate(kind=>window.injectOutsideHitch(kind),kind))
  }
  if(hitches)await page.waitForTimeout(420)
  let inputHitch
  if(stages){
    // Leave the injection until the end so unrelated test work cannot
    // displace it from the eight worst gaps on a busy SwiftShader host.
    assert.equal(await page.evaluate(()=>highwayReport().targetFps),'display')
    inputHitch=await page.evaluate(()=>window.injectInputDelay())
    assert.ok(inputHitch.blockedMs>=750)
    await page.waitForFunction(before=>highwayReport().timingSamples>=before+2,inputHitch.before)
    await page.waitForTimeout(225)
  }
  await page.keyboard.up('w')
  await tap('pause')
  await tap('helpTab')
  await tap('serverRecord')
  await message('Ready to send · iOS')
  assert.equal(bodies.length,0,'Recording and stopping must not upload')
  const firstGpu=await readGpu()
  assert.deepEqual(firstGpu,{fenceSync:0,clientWaitSync:0,timerExtension:0,beginQuery:0},
    'Ordinary extended recording must collect CPU evidence without touching GPU probes')
  assert.equal(await el('serverRecord').getAttribute('data-stage'),'ready')

  async function timingCopy(){
    await tap('serverRideDetail')
    await page.waitForFunction(()=>document.querySelector('#serverRideDetailStatus')?.textContent.includes('Frame timing copied'))
    const text=await page.evaluate(()=>window.lastTimingCopy)
    assert.match(text,/^Highway frame timing v1\n/)
    assert(!text.includes('PrivateNick'))
    return JSON.parse(text.slice(text.indexOf('\n')+1))
  }
  if(outsideUI){
    const detail=await timingCopy()
    const tasks=detail.spans.map(row=>row.outsideGameTasks).filter(Boolean)
    const hud=tasks.reduce((sum,t)=>sum+(t.hudReflow?.count||0),0)
    const resize=tasks.reduce((sum,t)=>sum+(t.viewportResize?.count||0),0)
    assert.ok(hud>0&&resize>0,'must record both external UI tasks in the local clipboard detail')
    console.log('Outside draw callbacks: '+hud+' HUD layout and '+resize+' viewport resize events in retained gaps')
  }
  let timingBefore
  if(stages){
    const detail=timingBefore=await timingCopy()
    assert.equal(detail.log,null)
    const callbacks=['previousDraw','currentDraw','largestSkip']
    const hit=callbacks.flatMap(callback=>detail.spans.filter(span=>span[callback]?.stages.inputAndAudio>=725)
      .map(row=>({row,callback})))[0]
    if(!hit)console.error('input-delay retention:',JSON.stringify({inputHitch,spans:detail.spans}))
    assert.ok(hit,'the one-time input-side delay must be charged to a retained driving callback')
    const {row,callback}=hit,input=row[callback].stages.inputAndAudio
    assert.equal(input,Math.max(...Object.values(row[callback].stages)),
      'the injected delay is the largest stage in its owning callback')
    // The test host can independently stall between callbacks. Verify the
    // report chooses the actual maximum instead of assuming a quiet GPU.
    const stageValues=[row.previousDraw,row.largestSkip,row.currentDraw]
      .flatMap(callback=>Object.values(callback?.stages??{}))
    const dominantValue=row.dominant.callback==='outside'?row.outsideMaxMs:
      row[row.dominant.callback]?.stages[row.dominant.stage]
    assert.equal(row.dominant.ms,dominantValue,'the named stage owns the reported value')
    assert.equal(row.dominant.ms,Math.max(row.outsideMaxMs,...stageValues),
      'overall dominance includes unrelated waits outside the injected callback')
    console.log('input interruption: '+input+' ms in '+callback+', '+row.outsideMaxMs+' ms outside; dominant '+
      row.dominant.callback+'/'+row.dominant.stage+' '+row.dominant.ms+' ms')
  }

  await page.evaluate(()=>window.diagnosticsOnline=false)
  await tap('serverRecord')
  await message('Offline')
  assert.equal(bodies.length,0,'Offline must not consume the unsent recording')
  await page.evaluate(()=>window.diagnosticsOnline=true)
  const send=el('serverRecord'),box=await send.boundingBox()
  assert(box&&box.width>96,'The explicit touch retry needs a distinct hit point')
  const onPost=()=>page.waitForResponse(r=>r.url()===endpoint&&r.request().method()==='POST')
  // A fast tap repeated at the same position can be click.detail=2, which
  // the app intentionally rejects to protect Stop from an accidental Send.
  // Tap well away from the offline tap's center; don't time a double click.
  const [unacknowledged]=await Promise.all([onPost(),send.tap({position:{x:12,y:box.height/2}})])
  assert.equal(unacknowledged.status(),503,'The inbox deliberately loses the first acknowledgement')
  await message('Upload failed')
  assert.equal(await send.getAttribute('data-stage'),'ready')
  assert.equal(await send.getAttribute('aria-busy'),'false')
  assert.deepEqual([bodies.length,autoUpload.length,db.keys().length],[1,1,1])
  // A deliberate native Enter is independent of tap counting and exercises
  // the same button's accessible retry without changing the saved packet.
  const [acknowledged]=await Promise.all([onPost(),send.press('Enter')])
  assert.equal(acknowledged.status(),200)
  await message('Log #1 saved')
  if(stages){
    assert.deepEqual(await timingCopy(),{...timingBefore,log:1},
      'the same clipboard supplement links to its existing numeric receipt only')
    assert.match(await el('serverRideStatus').textContent(),/Log #1 saved/,
      'Copy feedback must leave the inbox receipt visible')
  }
  assert.equal(db.keys().length,1,'A lost acknowledgement must not store a second ride')
  assert.equal(bodies.length,2)
  assert.equal(bodies[0],bodies[1],'Retry must preserve the recording and its receipt')
  assert(!bodies[1].includes('PrivateNick'))
  assert(!bodies[1].includes('outsideGameTasks'),'wire contains no named or raw external UI payload')
  assert(bodies[1].length<limit)
  const [meta,rows,spikes]=bodies[1].split('\n').map(line=>JSON.parse(line))
  assert.equal(meta[0],version)
  assert.equal(meta[3].length,summaryColumns.length)
  assert.equal(meta[3][summaryColumns.indexOf('platform')],1,'The iPhone profile should be identified as iOS')
  assert.equal(meta[3][summaryColumns.indexOf('installed')],1,'Identify the simulated Home Screen session')
  assert(meta[3][summaryColumns.indexOf('durationMs')]>1000)
  assert(rows.every(row=>row.length===columns.length))
  const col=k=>columns.indexOf(k)
  assert(rows.some(row=>row[col('layoutOrientation')]===1&&row[col('renderViewportW')]>row[col('renderViewportH')]),'real landscape layout and render viewport are recorded')
  assert(rows.some(row=>row[col('timedDraws')]>0&&row[col('renderSubmitTotal10')]!==null),'bounded timing buckets are on the server wire')
  assert(rows.some(row=>row[col('pointerDown')]>0),'opt-in pointer activity count is on the wire')
  assert(rows.every(row=>row[columns.indexOf('ping')]===null),
    'A solo recording must not report zero or substitute a room-server heartbeat as peer RTT')
  assert(rows.every(row=>row[columns.indexOf('queueChecks')]===0&&row[columns.indexOf('queueBusy')]===0&&row[columns.indexOf('gpu10')]===null),
    'Ordinary capture must not imply GPU time or queue measurements')
  assert(rows.every(row=>row[columns.indexOf('gpu10')]===null||Number.isFinite(row[columns.indexOf('gpu10')])))

  assert(spikes.every(row=>row.length===spikeColumns.length))
  assert(rows.some(row=>row[columns.indexOf('area')]===areas.indexOf(rideRoute)&&
    row[columns.indexOf('mode')]===modes.indexOf('downhill')&&row[columns.indexOf('rendered')]>0))
  if(hitches){
    assert(spikes.some(row=>row[spikeColumns.indexOf('area')]===areas.indexOf(rideRoute)&&
      row[spikeColumns.indexOf('mode')]===modes.indexOf('downhill')))
    const c=Object.fromEntries(columns.map((key,i)=>[key,i]))
    for(const {kind,end,inside} of interruptions){
      const windows=rows.filter(row=>row[c.ms]>=end-80&&row[c.ms]-row[c.windowMs]<=end+80)
      const outside=Math.max(0,...windows.map(row=>row[c.outsideFrameMax10]))
      assert(outside>=2550,kind+' injected outside delay was not captured: '+outside)
      if(kind==='task')assert.equal(inside,0,'A main-thread task blocks timers')
      else assert(inside>=2,'Timers are still responsive when only animation frames are held')
      console.log(kind+' interruption: '+outside/10+' ms outside measured work, '+inside+' interior timer callbacks')
    }
  }
  assert.equal(await el('serverRecord').getAttribute('data-stage'),'idle')

  if(!hitches&&!stages&&!outsideUI){
    if(!await el('serverGpuProbes').isVisible())await el('ridePrivacy').locator('summary').tap()
    await el('serverGpuProbes').check()
    await tap('serverRecord')
    await message('GPU checks on')
    await tap('resume')
    await page.waitForFunction(()=>rideGpuCalls.fenceSync>0&&rideGpuCalls.timerExtension>0)
    await tap('pause')
    await tap('helpTab')
    await tap('serverRecord')
    assert.equal(await el('serverRecord').getAttribute('data-stage'),'ready')
    assert.equal(bodies.length,2,'A deep recording is still local until sent')
    assert(!await el('serverGpuProbes').isChecked(),'Stop must retire the one-shot deep probe')
    const frozen=await readGpu()
    console.log('GPU calls ordinary/deep:',JSON.stringify(firstGpu),JSON.stringify(frozen))
    await tap('serverDiscard')
    await tap('resume')
    const samples=await page.evaluate(()=>highwayReport().timingSamples)
    if(samples<170)await page.waitForFunction(before=>highwayReport().timingSamples>=before+5,samples)
    else await page.waitForTimeout(300)
    assert.deepEqual(await readGpu(),frozen,'After Stop no new GPU probes run')
    await tap('pause')
    await tap('helpTab')
    console.log('GPU diagnostic calls: zero while idle, available during explicit capture, no calls after Stop')
  }
  await tap('serverRecord')
  await tap('serverRecord')
  await tap('serverDiscard')
  await idle(2)
  await page.reload()
  await help()
  await idle(2)
  // The action stays available after reload, but a live recording does not.
  await tap('serverRecord')
  assert.equal(await el('serverRecord').getAttribute('data-stage'),'recording')
  await page.reload()
  await help()
  await idle(2)
  // An unsent, stopped recording must not be reattached to a new client.
  // A real double-click can stop it but its second click must never Send.
  await tap('serverRecord')
  await el('serverRecord').dblclick()
  await message('Ready to send · iOS')
  assert.equal(await el('serverRecord').getAttribute('data-stage'),'ready')
  assert.equal(autoUpload.length,2)
  await page.close()
  await context.setOffline(true)
  page=track(await context.newPage())
  const cached=await page.goto(url,{waitUntil:'domcontentloaded'})
  assert(cached?.ok()&&cached.fromServiceWorker(),'The reopened offline client needs the real PWA cache')
  await help()
  await idle(2)
  await context.close()

  // The action must not read or write the legacy reveal flag at all.
  const denied=await browser.newContext({...phone,deviceScaleFactor:1,serviceWorkers:'block'})
  await denied.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await denied.routeWebSocket('**/*',ws=>ws.close())
  await denied.addInitScript(seed)
  await denied.addInitScript(()=>{
    const key='highway.afterglow.ride-tools.v1'
    for(const name of ['getItem','setItem']){
      const original=Storage.prototype[name]
      Storage.prototype[name]=function(item,...args){
        if(item===key)throw new DOMException('Storage denied','SecurityError')
        return original.call(this,item,...args)
      }
    }
  })
  page=track(await denied.newPage())
  await page.goto(url)
  await help()
  await idle(2)
  await page.reload()
  await help()
  await idle(2)
  assert.equal(bodies.length,2)
  assert.deepEqual(errors,[])
  console.log('Mobile diagnostics: one manual Record/Stop/Send action, retry, discard, reload and offline reopen passed')
}finally{
  db.close()
  await Promise.all([browser?.close(),server.close()])
}
