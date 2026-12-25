// npm run build && node tests/radio-handoff-live.mjs (production, no external stations).
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader']})
  const ctx=await browser.newContext({...devices['iPhone 11 Pro Max landscape'],deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await ctx.routeWebSocket(/^wss?:\/\//,route=>route.close())
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,control:'touch',view:'chase'}))
  })
  const p=await ctx.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(45000)
  await p.goto(url)
  await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  await p.locator('#arcade').tap()
  await p.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().arcade)
  const dial=p.locator('#radioGesture'),cdp=await ctx.newCDPSession(p)
  // Hold a real captured finger while a second control pauses/resumes the ride.
  const station=()=>p.locator('#stations [aria-pressed="true"]').getAttribute('data-id')
  const muted=()=>p.locator('#radioStationReadout small').textContent()
  const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points})
  const begin=async()=>{
    const pt=await dial.evaluate(el=>{const b=el.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;if(!el.contains(document.elementFromPoint(x,y)))throw Error('Station control covered');return {x,y,id:2}})
    await touch('touchStart',[pt])
    await touch('touchMove',[{...pt,x:pt.x-20}])
    await touch('touchMove',[{...pt,x:pt.x-38}])
    assert.equal(await dial.getAttribute('data-swipe'),'left')
  }
  assert.equal(await station(),'chillsynth')
  assert.equal(await muted(),'MUTED')
  await begin()
  await p.keyboard.press('Escape')
  await p.waitForFunction(()=>highwayReport().phase==='pause')
  await p.keyboard.press('Escape')
  await p.waitForFunction(()=>highwayReport().phase==='drive')
  await touch('touchEnd',[])
  assert.equal(await station(),'chillsynth','Pause/resume cannot transfer a held swipe to the new HUD')
  assert.equal(await muted(),'MUTED')
  assert.equal(await p.locator('#radioPicker').isHidden(),true)
  await begin()
  await cdp.send('Emulation.setDeviceMetricsOverride',{width:414,height:896,deviceScaleFactor:1,mobile:true,screenOrientation:{type:'portraitPrimary',angle:0}})
  await p.waitForFunction(()=>innerHeight>innerWidth)
  await touch('touchEnd',[])
  assert.equal(await station(),'chillsynth','Rotation aborts the captured swipe')
  assert.equal(await muted(),'MUTED')
  await dial.tap()
  await p.locator('#radioPicker').waitFor({state:'visible'})
  await p.locator('#radioPicker [aria-label="Close radio stations"]').tap()
  await begin()
  await touch('touchEnd',[])
  assert.equal(await station(),'plaza','Fresh swipe picks the next station exactly once')
  assert.deepEqual(errors,[])
  console.log('Packaged native touch: Free Roam landscape pause/resume and native portrait rotation held the original muted station; fresh tap and fresh swipe still worked, no page errors.')
}finally{await browser?.close();await server.close()}
