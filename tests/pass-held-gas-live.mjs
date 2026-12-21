// Build the requested checkout first. This tests browser delivery of a
// primary Gas touch and a separate, non-primary Restart touch, not a call
// to the Restart function. Real iOS Safari is not simulated by Chromium.
//   CHROMIUM_EXECUTABLE=/path/to/chrome node tests/pass-held-gas-live.mjs
//   node tests/pass-held-gas-live.mjs --root=../baseline --expect=broken
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const flag=key=>process.argv.find(s=>s.startsWith('--'+key+'='))?.slice(key.length+3)
const root=resolve(flag('root')??fileURLToPath(new URL('../',import.meta.url)))
const mode=flag('mode')??'all',expect=flag('expect')??'fixed',timeout=Number(flag('timeout')??90000)
const action=flag('action')??(expect==='broken'?'pause':'all')
assert(['all','standalone','city'].includes(mode)&&['fixed','broken'].includes(expect)&&['all','ride','pause'].includes(action))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:[
  '--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
try{
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const viewport={width:Number(flag('width')??896),height:Number(flag('height')??414)}
  for(const kind of mode==='all'?['standalone','city']:[mode]){
    const context=await browser.newContext({...phone,screen:viewport,viewport,deviceScaleFactor:1,serviceWorkers:'block'})
    const errors=[],writes=[]
    try{
      await context.route('**/*',r=>{
        const req=r.request()
        if(new URL(req.url()).origin===origin&&['GET','HEAD'].includes(req.method()))return r.continue()
        if(req.method()==='POST')writes.push(req.url())
        return r.abort('blockedbyclient')
      })
      await context.routeWebSocket('**/*',s=>s.close())
      await context.addInitScript(()=>{
        Object.defineProperty(navigator,'onLine',{value:false})
        Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
        localStorage.setItem('highway.city.explore1','ridge2')
        localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
          control:'touch',showLeader:false,raceReflex:false,view:'chase',handling:'sport',weather:'clear',
          graphics:{target:'auto',resolution:60,adaptiveQuality:false,aa:'off',effects:'off',shadows:'off',reflections:'off'}}))
      })
      const page=await context.newPage()
      page.setDefaultTimeout(timeout)
      const wait=(fn,arg)=>page.waitForFunction(fn,arg,{polling:42,timeout})
      const el=id=>page.locator('#'+id),route=kind==='city'?'Foxfire Steps':'Sunline FM'
      page.on('pageerror',error=>errors.push(error.message))
      page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
      await page.goto(url,{waitUntil:'domcontentloaded'})
      await wait(()=>window.highwayReport?.().draws>0)
      console.log(kind+': game booted')
      const select=locator=>locator.evaluate(n=>n.click())
      if(kind==='city'){
        await select(el('city'))
        await wait(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
        await select(el('cityStop'));await select(el('passView'))
        await select(page.locator('#passList button[data-pass="ridge2"]'))
        await select(el('passSummit'))
      }else{
        await select(el('downhill'))
        await select(page.locator('#summits nav button[data-side="1"]'))
        await select(page.locator('#summits div button').filter({hasText:route}))
      }
      await wait(route=>{const r=highwayReport();return r.phase==='drive'&&(r.city?.pass??r.course?.name)===route},route)
      await el('restartClimb').waitFor({state:'visible'})
      console.log(kind+': '+route+' is drivable')

      await page.evaluate(()=>{
        window.sampleGasRetry=()=>{
          const r=highwayReport()
          return {route:r.city?.pass??r.course?.name,phase:r.phase,station:r.city?-r.city.climb:r.metres,
            speed:r.speed,throttle:r.physics?.throttle,time:r.rideTime,ticks:r.ticks,warps:r.warps,
            active:document.getElementById('gas').classList.contains('active'),lost:r.lost}
        }
        window.gasEvents=[]
        for(const name of ['pointerdown','pointerup','pointercancel','lostpointercapture','touchstart','touchend','touchcancel'])window.addEventListener(name,e=>{
          const id=e.target.closest?.('button')?.id
          if(['gas','restartClimb','restart','pause'].includes(id))gasEvents.push({
            type:name,target:id,trusted:e.isTrusted,primary:e.isPrimary,pointer:e.pointerId,
            touches:[...e.touches??[]].map(t=>t.identifier),changed:[...e.changedTouches??[]].map(t=>t.identifier)
          })
        },true)
      })
      const cdp=await context.newCDPSession(page),sample=()=>page.evaluate(()=>sampleGasRetry())
      const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
      const point=async(id,finger)=>{
        const b=await el(id).boundingBox()
        assert(b,'No target '+id)
        const x=b.x+b.width/2,y=b.y+b.height/2
        assert(await el(id).evaluate((n,[x,y])=>n.contains(document.elementFromPoint(x,y)),[x,y]),'Target covered: '+id)
        return {x,y,id:finger}
      }
      const pressOther=async(id,gas)=>{
        const button=await point(id,22)
        await touch('touchStart',gas?[gas,button]:[button])
        await touch('touchEnd',[button])
      }
      const scenarios=expect==='broken'?['pause-held']:[
        ...action!=='pause'?['ride-release','ride-cancel']:[],
        ...action!=='ride'?['pause-held','pause-release','pause-cancel']:[]
      ]
      for(const scenario of scenarios){
        await page.evaluate(()=>gasEvents.length=0)
        const start=await sample(),gas=await point('gas',11),pausing=scenario.startsWith('pause')
        const end=scenario.endsWith('cancel')?'touchCancel':'touchEnd'
        const letGo=pausing&&!scenario.endsWith('held')
        await touch('touchStart',[gas])
        console.log(JSON.stringify({kind,scenario,gas,contact:await sample(),events:await page.evaluate(()=>gasEvents.slice())}))
        try{
          await wait(({station})=>{const r=sampleGasRetry();return r.active&&r.speed>2.5&&r.station-station>3},start)
        }catch(error){console.error(kind+' initially held Gas:',await sample(),await page.evaluate(()=>gasEvents));throw error}
        const before=await sample()
        console.log(kind+': attempting '+scenario)
        if(pausing){
          await pressOther('pause',gas)
          await wait(({ticks})=>{const r=sampleGasRetry();return r.phase==='pause'||r.ticks>=ticks+12},before)
          const parked=await sample()
          if(expect==='broken'&&parked.phase==='drive'){
            // Old primary-only click handlers fail before Pause even opens.
            const events=await page.evaluate(()=>gasEvents.slice())
            assert(events.some(e=>e.target==='pause'&&e.type==='pointerup'&&e.trusted&&!e.primary))
            assert.equal(parked.warps,before.warps)
            console.log(JSON.stringify({kind,scenario,before,parked,events,result:'baseline: secondary Pause ignored'}))
            await touch('touchEnd',[])
            continue
          }
          assert.equal(parked.phase,'pause','a native second-finger Pause must open')
          assert(!parked.active,'a parked pedal must not show active while paused')
          if(letGo)await touch(end,[])
        }
        // Only the action finger is lifted. No new Gas event is sent.
        const restart=pausing?'restart':'restartClimb'
        await pressOther(restart,letGo?null:gas)
        await wait(({warps})=>sampleGasRetry().warps>warps,before)
        const reset=await sample()
        const events=await page.evaluate(()=>gasEvents.slice())
        console.log(JSON.stringify({kind,scenario,before,reset,events}))
        assert.equal(reset.warps,before.warps+1,'Retry must fire exactly once')
        assert.equal(reset.route,route);assert.equal(reset.phase,'drive');assert(!reset.lost)
        assert(reset.station<before.station-1,'Retry must actually send the car back to the timing start')
        assert.equal(events.filter(e=>e.type==='pointerdown'&&e.target==='gas').length,1)
        assert(events.some(e=>e.type==='pointerdown'&&e.target==='gas'&&e.trusted&&e.primary))
        assert(events.some(e=>e.type==='pointerup'&&e.target===restart&&e.trusted&&e.primary===letGo))
        assert(events.some(e=>e.type==='touchend'&&e.target===restart&&e.trusted&&e.touches.includes(11)===!letGo&&!e.touches.includes(22)))
        if(!letGo)assert(!events.some(e=>e.target==='gas'&&['pointerup','pointercancel'].includes(e.type)),
          'Chromium did not end the Gas contact before Retry')
        if(expect==='broken'||letGo){
          assert(!reset.active,'a pedal released or cancelled while paused cannot be restored')
          await wait(({ticks})=>sampleGasRetry().ticks>=ticks+40,reset)
          assert((await sample()).throttle<.12,'the drivetrain stays off throttle without the contact')
        }else{
          assert(reset.active,'physically held Gas must remain active immediately after Retry')
          await wait(({station})=>{const r=sampleGasRetry();return r.active&&r.throttle>.5&&r.speed>1.5&&r.station>station+.55},reset)
        }
        const held=await sample()
        if(!letGo)await touch(end,[])
        await wait(({ticks})=>{
          const r=sampleGasRetry()
          return r.ticks>ticks+20&&!r.active&&r.throttle<.12
        },held)
        const released=await sample()
        assert.equal(released.warps,reset.warps,'releasing or cancelling Gas must not trigger Retry again')
        const finalEvents=await page.evaluate(()=>gasEvents.slice())
        assert.equal(finalEvents.filter(e=>e.type==='pointerdown'&&e.target==='gas').length,1)
        const pointerEnd=end==='touchEnd'?'pointerup':'pointercancel'
        assert(finalEvents.some(e=>e.target==='gas'&&e.type===pointerEnd&&e.trusted)||
          finalEvents.some(e=>e.target==='gas'&&e.type===end.toLowerCase()&&e.trusted&&e.changed.includes(11)),
          'required native final event '+pointerEnd)
        console.log(JSON.stringify({kind,scenario,held,released,result:expect}))
      }
      assert.deepEqual(errors,[])
      assert.deepEqual(writes,[])
    }finally{await context.close()}
  }
}finally{await browser.close();await server.close()}
