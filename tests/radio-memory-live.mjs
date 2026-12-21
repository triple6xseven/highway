// npm run build && node tests/radio-memory-live.mjs. No third-party radio requests.
import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
const server=await preview({base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader']})
  const ctx=await browser.newContext({...devices['iPhone 11 Pro Max landscape'],deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await ctx.routeWebSocket(/^wss?:\/\//,r=>r.close())
  await ctx.addInitScript(()=>{
    if(new URL(location.href).searchParams.has('cold'))localStorage.removeItem('highway.afterglow.v1')
    else localStorage.setItem('highway.afterglow.v1',JSON.stringify({quality:'eco',quickMode:'solo',control:'touch',
      muted:false,music:true,effects:true,backgroundMusic:false,levels:{music:0}}))
    // Let the real Web Audio context and UI run; hold just station traffic pending.
    const NativeWorker=window.Worker
    const stats=window.radioOwners={created:0,active:0,feeds:0}
    window.Worker=function(url,options){
      if(!String(url).includes('radio-worker'))return new NativeWorker(url,options)
      stats.created++;stats.active++
      let closed=false
      return {postMessage(){},terminate(){if(!closed)stats.active--;closed=true}}
    }
    window.EventSource=class{
      constructor(){stats.feeds++;this.closed=false}
      close(){if(!this.closed)stats.feeds--;this.closed=true}
    }
  })
  const p=await ctx.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(45000)
  await p.goto(url)
  await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  const owners=()=>p.evaluate(()=>{const {created,active,feeds}=radioOwners;return {created,active,feeds}})
  const level=n=>p.locator('#vol-music').evaluate((slider,val)=>{
    slider.value=String(val);slider.dispatchEvent(new Event('input',{bubbles:true}))
  },n)
  assert.deepEqual(await owners(),{created:0,active:0,feeds:0},'Launching at zero must not start a station decoder')
  await p.locator('#arcade').tap()
  await p.waitForFunction(()=>highwayReport().phase==='drive')
  await level(35)
  assert.equal((await owners()).active,1,'Raising the fader starts exactly one station')
  await level(36)
  assert.equal((await owners()).created,1,'Moving between nonzero levels keeps the stream')
  await level(0)
  assert.equal((await owners()).active,0,'Zero immediately releases the existing decoder')
  await level(35)
  assert.equal((await owners()).active,1)
  await p.locator('#stations [data-id="nightride"]').evaluate(b=>b.click())
  assert.equal((await owners()).feeds,1,'Pending now-playing stream is open')
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))})
  assert.equal((await owners()).active,0)
  assert.equal((await owners()).feeds,0,'Backgrounding cancels metadata immediately without a timer')
  await p.evaluate(()=>{window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}));window.dispatchEvent(new Event('focus'))})
  assert.equal((await owners()).active,0)
  assert.deepEqual(errors,[])
  await p.close()
  const cold=await ctx.newPage(),coldErrors=[]
  cold.on('pageerror',e=>coldErrors.push(e.message))
  await cold.goto(url+'?cold')
  await cold.waitForFunction(()=>window.highwayReport?.().draws>0,null,{timeout:45000})
  assert.deepEqual(coldErrors,[],'Empty profiles must boot before mixer defaults are normalized')
  console.log('Packaged iPhone profile: muted startup 0 workers; fader 35/36/0/35 = 1/1/0/1 live worker; hide closes station and pending metadata.')
}finally{await browser?.close();await server.close()}
