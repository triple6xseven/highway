// npm run build && node tests/city-challenge-entry.mjs
// Test the packaged City through actual map controls; no public records or services.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-gpu-compositing','--disable-gpu-vsync','--num-raster-threads=1','--use-angle=swiftshader'],env:{...process.env,LP_NUM_THREADS:'2'}})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    // This is an interaction check, not an FPS benchmark. Step the real
    // callbacks on demand so GPU work never starves the touch dispatch.
    let serial=0
    const frames=new Map()
    window.requestAnimationFrame=cb=>{frames.set(++serial,cb);return serial}
    window.cancelAnimationFrame=id=>frames.delete(id)
    window.stepEntryFrame=()=>{
      const batch=[...frames.values()];frames.clear()
      for(const cb of batch)cb(performance.now())
    }
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      control:'touch',weather:'clear',graphics:{target:'30',adaptiveQuality:false,resolution:50,effects:'low',shadows:'off'}}))
  })
  const page=await context.newPage(),errors=[]
  page.setDefaultTimeout(75000)
  page.on('pageerror',err=>errors.push(err.message))
  const el=id=>page.locator('#'+id),cdp=await context.newCDPSession(page)
  const wait=async(f,v)=>{
    const start=Date.now()
    while(!await page.evaluate(f,v)){
      if(Date.now()-start>65000)throw new Error('Timed out waiting for '+f)
      await page.evaluate(()=>window.stepEntryFrame())
      await new Promise(r=>setTimeout(r,70))
    }
  }
  async function tap(id){
    const pos=await el(id).evaluate(b=>{
      b.scrollIntoView({block:'nearest',behavior:'instant'})
      const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
      return {x,y,hit:b.contains(document.elementFromPoint(x,y))}
    })
    assert(pos.hit,id+' touch target occluded')
    const {x,y}=pos
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    console.log('Tapped '+id)
  }
  await page.goto(addr,{waitUntil:'domcontentloaded'})
  await wait(()=>window.highwayReport?.().draws>0)
  await tap('city')
  await wait(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  await tap('cityStop');await tap('pinView')
  const warps=()=>page.evaluate(()=>highwayReport().warps)
  const before=await warps()
  const pin=el('mapChallenges').getByRole('button',{name:'Pulse Run',exact:true})
  // Keyboard selection must not start a run or take the player to records.
  await pin.focus();await page.keyboard.press('Enter')
  assert(await el('mapBody').isVisible())
  assert.equal(await pin.getAttribute('aria-pressed'),'true')
  assert.match(await el('siteTip').textContent(),/first pink gate heading north/)
  assert.equal(await warps(),before)
  assert.equal(await el('travelSpot').textContent(),'Go to start')
  await tap('spotRecords')
  assert(await el('cityBook').isVisible())
  await tap('pinView')
  for(const [width,height] of [[667,375],[896,414]]){
    await page.setViewportSize({width,height})
    await el('travelSpot').evaluate(b=>b.scrollIntoView({block:'nearest',behavior:'instant'}))
    assert(await el('travelSpot').evaluate(b=>{
      const r=b.getBoundingClientRect()
      return r.width>=44&&r.height>=32&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    }),'The start button is reachable at '+width+'×'+height)
  }
  await tap('travelSpot')
  await wait(()=>!document.querySelector('#cityMap').open&&highwayReport().city?.spot==='pulse')
  assert((await warps())>before)
  await wait(()=>document.querySelector('#spotHint span')?.textContent.includes('Cross gate 1'))
  await tap('cityStop');await tap('allowEvents')
  assert(await el('dailyRide').isDisabled())
  assert.match(await el('dailyRide').textContent(),/Turn Challenges on/)
  await tap('allowEvents');await tap('dailyRide')
  await wait(()=>document.querySelector('#spotHint b')?.textContent.startsWith('Daily · '))
  assert.match(await el('spotHint').textContent(),/Ready · Cross gate 1 northbound/)
  await tap('cityStop')
  assert.match(await el('dailyRide').textContent(),/Restart/)
  assert.deepEqual(errors,[])
  console.log('City/Pins → Pulse → Records → Go to start; two landscape touch layouts; Daily disabled, ready and restart: passed')
}catch(error){console.error(error);throw error}finally{await browser?.close();await server.close()}
