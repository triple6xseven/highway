import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// Use trusted touch and mouse events against the actual game input adapter.
// No WebGL needed: isolate contact cleanup from frame pacing or the test car.
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await createServer({root,configFile:false,logLevel:'error',appType:'custom',
  cacheDir:resolve(root,'.local/touch-contact-vite'),optimizeDeps:{noDiscovery:true},
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen()
  const origin='http://127.0.0.1:'+server.httpServer.address().port
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
  const ctx=await browser.newContext({hasTouch:true,viewport:{width:800,height:400},serviceWorkers:'block'})
  await ctx.addInitScript(()=>{
    window.dropRideTerminals=false
    // Deliver real trusted contacts and let Chromium end them. Only omit
    // the terminal events from the game's handlers to emulate the reported
    // interruption. This is not a claim that Chromium/Safari loses events.
    for(const name of ['pointerup','pointercancel','lostpointercapture','touchend','touchcancel'])
      window.addEventListener(name,e=>{if(dropRideTerminals===true)e.stopImmediatePropagation()},true)
  })
  const page=await ctx.newPage(),errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.route('**/*',r=>{
    const url=r.request().url()
    if(url===origin+'/')return r.fulfill({contentType:'text/html',body:
      '<style>*{touch-action:none}body{margin:0}#hud{width:750px;height:370px}button{width:100px;height:55px}</style>'+
      '<main id="hud"><i id="thumbGuide"></i><i id="stick" hidden></i><button id="gas">Gas</button><button id="brake">Brake</button><button id="pause">Pause</button></main>'})
    return new URL(url).origin===origin?r.continue():r.abort('blockedbyclient')
  })
  await page.goto(origin+'/')
  await page.evaluate(async()=>{
    const {createInput}=await import('/src/input.js')
    const {bindRideTap}=await import('/src/ride-tap.js')
    let playing=true
    window.controlMode='touch'
    window.pauseHits=0
    bindRideTap(document.querySelector('#pause'),()=>pauseHits++,()=>true,{secondaryOnly:true})
    const hud=document.querySelector('#hud')
    window.qa=createInput(()=>playing,()=>{},()=>{},()=>({x:0,v:0}),()=>controlMode,()=>false,()=>false,()=>'sport')
    window.parkHeld=()=>{
      playing=false
      qa.pauseHeldPedals()
      hud.hidden=true
    }
    window.restartHeld=()=>qa.withHeldPedalRestart(()=>{
      qa.clear()
      hud.hidden=false
      playing=true
      qa.restart()
      return true
    })
    window.events=[]
    for(const name of ['pointerdown','pointerup','touchend'])document.addEventListener(name,e=>{
      if(e.isTrusted)events.push([e.type,e.target.id,e.pointerType])
    },true)
  })
  const read=()=>page.evaluate(()=>({...qa.sample(1/60)}))
  await page.mouse.move(50,25)
  await page.mouse.down()
  assert.equal((await read()).throttle,1)
  await page.touchscreen.tap(155,25)
  const after=await read(),events=await page.evaluate(()=>window.events)
  assert(events.some(([n,id,t])=>n==='pointerdown'&&id==='gas'&&t==='mouse'))
  assert(events.some(([n,id])=>n==='touchend'&&id==='brake'))
  assert.equal(after.brake,1,'Retain the normal brief brake tap until the next sample')
  assert.equal(after.throttle,1,'A touchscreen release cannot release a mouse-held pedal')
  await page.mouse.up()
  assert.equal((await read()).throttle,0)
  console.log('Trusted touchscreen brake tap preserved the independent mouse accelerator until mouseup.')
  const session=await ctx.newCDPSession(page)
  const gas={id:11,x:50,y:25},other={id:22,x:320,y:130}
  const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
  await touch('touchStart',gas)
  assert.equal((await read()).throttle,1)
  await page.evaluate(()=>parkHeld())
  assert.equal((await read()).throttle,0)
  await touch('touchStart',gas,other)
  await touch('touchEnd',other)
  assert.equal((await read()).throttle,0,'lifting the action finger cannot start throttle while paused')
  assert.equal(await page.evaluate(()=>restartHeld()),true)
  assert.equal((await read()).throttle,1,'held touchscreen accelerator survives exactly the successful restart')
  await touch('touchEnd')
  assert.equal((await read()).throttle,0)
  await touch('touchStart',gas)
  await page.evaluate(()=>parkHeld())
  await touch('touchCancel')
  assert.equal(await page.evaluate(()=>restartHeld()),true)
  assert.equal((await read()).throttle,0,'restarted drive never resumes a cancelled touch')
  // Two independently held road pedals are a deliberate stunt input in the
  // current vehicle solver. Deliver both contacts, NOT a gas -> brake swipe.
  const brake={id:33,x:155,y:25}
  await touch('touchStart',gas,brake)
  const both=await read()
  assert.equal(both.throttle,1)
  assert.equal(both.brake,1)
  await touch('touchCancel')
  const cancelled=await read()
  assert.equal(cancelled.throttle,0)
  assert.equal(cancelled.brake,0)
  await page.keyboard.down('KeyW');await page.keyboard.down('KeyS')
  const keys=await read()
  assert.equal(keys.throttle,1);assert.equal(keys.brake,1)
  await page.keyboard.up('KeyW');await page.keyboard.up('KeyS')
  assert.equal((await read()).throttle,0)
  assert.equal((await read()).brake,0)
  console.log('Independent multitouch and keyboard throttle + brake survive sampling; all release paths clear them.')
  const omit=on=>page.evaluate(on=>{window.dropRideTerminals=on},on)
  const lost=async()=>{await omit(true);await touch('touchEnd');await omit(false)}
  await touch('touchStart',brake)
  assert.equal((await read()).brake,1)
  await lost()
  assert.equal((await read()).brake,1,'injected missing terminal leaves the old brake pressed')
  await touch('touchStart',gas)
  const renewed=await read()
  assert.equal(renewed.brake,0,'fresh primary touch cancels the expired brake without a focus change')
  assert.equal(renewed.throttle,1)
  await touch('touchEnd')
  assert.equal((await read()).throttle,0)
  await page.evaluate(()=>{window.controlMode='thumb'})
  const leftOrigin={id:71,x:270,y:295},rightOrigin={id:72,x:380,y:295}
  await touch('touchStart',leftOrigin)
  await touch('touchMove',{...leftOrigin,x:330,y:250})
  assert((await read()).steer>0)
  await lost()
  await touch('touchStart',rightOrigin)
  await touch('touchMove',{...rightOrigin,x:305,y:250})
  assert((await read()).steer<0,'new thumb gesture is not blocked by a lost terminal')
  await touch('touchEnd')
  assert.equal(await page.evaluate(()=>qa.manualDriveActive()),false)
  await page.evaluate(()=>{window.controlMode='touch';window.pauseHits=0})
  const pause={id:78,x:255,y:25}
  await touch('touchStart',gas)
  await touch('touchStart',gas,pause)
  await lost()
  assert.equal(await page.evaluate(()=>pauseHits),0)
  await touch('touchStart',gas)
  await touch('touchStart',gas,pause)
  await touch('touchEnd',pause)
  assert.equal(await page.evaluate(()=>pauseHits),1,
    'new sole touch must reopen the secondary Pause path after an abandoned contact')
  assert.equal((await read()).throttle,1)
  await touch('touchEnd')
  assert.equal((await read()).throttle,0)
  assert.deepEqual(errors,[])
  console.log('Trusted new touches recovered stale brake, thumb steering and secondary Pause without focus loss.')
}finally{
  await Promise.all([browser?.close(),server.close()])
}
