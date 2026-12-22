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
  const page=await ctx.newPage(),errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.route('**/*',r=>{
    const url=r.request().url()
    if(url===origin+'/')return r.fulfill({contentType:'text/html',body:
      '<style>*{touch-action:none}body{margin:0}#hud{width:750px;height:370px}button{width:100px;height:55px}</style>'+
      '<main id="hud"><i id="thumbGuide"></i><i id="stick" hidden></i><button id="gas">Gas</button><button id="brake">Brake</button></main>'})
    return new URL(url).origin===origin?r.continue():r.abort('blockedbyclient')
  })
  await page.goto(origin+'/')
  await page.evaluate(async()=>{
    const {createInput}=await import('/src/input.js')
    let playing=true
    const hud=document.querySelector('#hud')
    window.qa=createInput(()=>playing,()=>{},()=>{},()=>({x:0,v:0}),()=>'touch',()=>false,()=>false,()=>'sport')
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
  assert.deepEqual(errors,[])
  console.log('Independent multitouch and keyboard throttle + brake survive sampling; all release paths clear them.')
}finally{
  await Promise.all([browser?.close(),server.close()])
}
