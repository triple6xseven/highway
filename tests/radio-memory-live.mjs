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
  assert.deepEqual(await owners(),{created:0,active:0,feeds:0},'Launching at zero must not start a station decoder')
  await p.locator('#arcade').tap()
  await p.waitForFunction(()=>highwayReport().phase==='drive')
  // The fake worker intentionally never delivers audio. Inspect the actual
  // synchronous fader and lifecycle handlers as one task, so a slow software
  // GPU cannot run the real 12 s station watchdog between test round trips.
  const snapshots=await p.evaluate(()=>{
    const slider=document.querySelector('#vol-music')
    const read=()=>({...radioOwners})
    const level=n=>{slider.value=String(n);slider.dispatchEvent(new Event('input',{bubbles:true}));return read()}
    const row=[level(35),level(36),level(0),level(35)]
    document.querySelector('#stations [data-id="nightride"]').click()
    row.push(read())
    Object.defineProperty(document,'hidden',{value:true,configurable:true})
    document.dispatchEvent(new Event('visibilitychange'))
    row.push(read())
    window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}))
    window.dispatchEvent(new Event('focus'))
    row.push(read())
    return row
  })
  assert.deepEqual(snapshots.slice(0,4).map(s=>[s.created,s.active]),[[1,1],[1,1],[1,0],[2,1]],
    'Fader 35/36/0/35 must start, keep, release and restart the decoder once')
  assert.equal(snapshots[4].feeds,1,'Pending now-playing stream is open')
  assert.equal(snapshots[5].active,0)
  assert.equal(snapshots[5].feeds,0,'Backgrounding cancels metadata immediately without a timer')
  assert.equal(snapshots[6].active,0)
  assert.deepEqual(errors,[])
  await p.close()
  const cold=await ctx.newPage(),coldErrors=[]
  cold.on('pageerror',e=>coldErrors.push(e.message))
  await cold.goto(url+'?cold')
  await cold.waitForFunction(()=>window.highwayReport?.().draws>0,null,{timeout:45000})
  assert.deepEqual(coldErrors,[],'Empty profiles must boot before mixer defaults are normalized')
  console.log('Packaged iPhone profile: muted startup 0 workers; fader 35/36/0/35 = 1/1/0/1 live worker; hide closes station and pending metadata.')
}finally{await browser?.close();await server.close()}
