import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'
import {padDefaults} from '../src/pad-controls.js'

// Real game entry, captured touch events and keyboard; only gamepad snapshots are simulated.
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await createServer({root,base:'/',logLevel:'error',cacheDir:root+'.local/rear-input-vite',
  server:{host:'127.0.0.1',port:0,open:false,hmr:false,watch:null}})
let browser
try{
  await server.listen()
  const origin=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader']})
  const ctx=await browser.newContext({...devices['iPhone 11 Pro Max landscape'],deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort())
  await ctx.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,s=>s.close())
  await ctx.addInitScript(()=>{
    // This verifies touch/key/pad ownership, not software-renderer speed.
    // Leave native events and healthy cadence alone; the deliberately slow
    // phone-pressure fixture independently tests the legitimate auto-pause.
    const realFrame=requestAnimationFrame.bind(window)
    let stamp,now=performance.now()
    window.requestAnimationFrame=callback=>realFrame(t=>{
      if(stamp!==t){now+=stamp===undefined?1000/60:Math.min(100,t-stamp);stamp=t}
      callback(now)
    })
    for(const event of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(event,e=>{if(window.dropRideTerminal)e.stopImmediatePropagation()},true)
    Object.defineProperty(navigator,'onLine',{value:false})
    window.controller={id:'Wireless Controller',index:0,connected:true,mapping:'standard',
      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[controller]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,control:'thumb',view:'chase'}))
  })
  const p=await ctx.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(origin)
  await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  await p.locator('#city').tap()
  await p.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  const rear=p.locator('#rear'),cdp=await ctx.newCDPSession(p)
  await rear.evaluate(b=>{
    window.rearEvents=[]
    for(const type of ['pointerdown','pointercancel','lostpointercapture'])b.addEventListener(type,e=>{
      if(e.isTrusted)rearEvents.push({type,id:e.pointerId})
    })
  })
  const state=()=>rear.getAttribute('aria-pressed')
  const point=await rear.evaluate(b=>{
    const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
    if(!b.contains(document.elementFromPoint(x,y)))throw Error('Rear HUD button is not hit-testable')
    return {x,y,id:1}
  })
  const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points})
  const start=()=>touch('touchStart',[point])
  const cancel=()=>touch('touchCancel',[])
  const end=()=>touch('touchEnd',[])
  const pad=on=>p.evaluate(([i,on])=>{
    Object.assign(controller.buttons[i],{pressed:on,value:Number(on)})
    return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  },[padDefaults[4],on])

  // Cancelling one contact must not discard either keyboard owner.
  await p.keyboard.down('v')
  await p.keyboard.down('r')
  await start()
  await p.keyboard.up('v')
  await cancel()
  const firstCancel=await p.evaluate(()=>({pressed:document.querySelector('#rear').getAttribute('aria-pressed'),
    phase:highwayReport().phase,notice:document.querySelector('#notice').textContent}))
  assert.equal(firstCancel.phase,'drive','Touch cancellation left the ride: '+JSON.stringify(firstCancel))
  assert.equal(firstCancel.pressed,'true','Touch cancel must preserve a still-held mirror key: '+JSON.stringify(firstCancel))
  await p.keyboard.up('r')
  assert.equal(await state(),'false','The last released key turns the mirror off')

  // A key released while touch still owns the mirror must not be resurrected.
  await p.keyboard.down('r')
  await start()
  await p.keyboard.up('r')
  assert.equal(await state(),'true')
  await cancel()
  assert.equal(await state(),'false')

  // Losing capture without pointerup also releases only touch, not the controller.
  await pad(true)
  assert.equal(await state(),'true','The controller owns the mirror')
  await start()
  await touch('touchMove',[{...point,x:point.x+4}])
  await rear.evaluate(b=>b.releasePointerCapture(rearEvents.filter(e=>e.type==='pointerdown').at(-1).id))
  await touch('touchMove',[{...point,x:point.x+12}])
  assert.equal(await state(),'true','Lost capture must preserve a held gamepad mirror')
  await pad(false)
  assert.equal(await state(),'false','The last released controller button turns the mirror off')
  await end()
  assert.equal(await state(),'false','A late pointerup cannot latch the mirror')

  await start()
  await cancel()
  assert.equal(await state(),'false','An interrupted touch alone must not latch')
  // A stalled page can lose the entire terminal sequence. Resume with
  // another trusted primary contact, not a focus/visibility change.
  await start()
  await p.evaluate(()=>window.dropRideTerminal=true)
  await end()
  await p.evaluate(()=>window.dropRideTerminal=false)
  assert.equal(await state(),'true','fixture must retain the old rear contact')
  await start();await cancel()
  assert.equal(await state(),'false','fresh primary contact must recover an abandoned rear owner')
  const events=await p.evaluate(()=>rearEvents)
  assert.ok(events.some(e=>e.type==='pointercancel'))
  assert.ok(events.some(e=>e.type==='lostpointercapture'&&e.id===events.filter(e=>e.type==='pointerdown')[2].id))
  assert.deepEqual(errors,[])
  console.log('City rear view: trusted touch cancel and capture loss preserve held keyboard/gamepad owners; released inputs stay released.')
}finally{
  await browser?.close()
  await server.close()
}
