// Production City ride in isolated Chromium, real duplicate button contacts.
// Tests original horn/rewind/rear owners; no hardware/FPS claim.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--num-raster-threads=1','--use-angle=swiftshader'],env:{...process.env,LP_NUM_THREADS:'2'}})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{get:()=>false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    Object.defineProperty(navigator,'standalone',{value:true})
    // Same deterministic host RAF as stunt-controls-live. We exercise real
    // input/ownership without waiting for software rendering in real time.
    let serial=0,now=0;const frames=new Map()
    window.requestAnimationFrame=cb=>{frames.set(++serial,cb);return serial}
    window.cancelAnimationFrame=id=>frames.delete(id)
    window.hudHoldFrame=()=>{
      now=Math.max(now+1000/30,Math.min(performance.now(),now+50))
      const batch=[...frames.values()];frames.clear()
      for(const cb of batch)cb(now)
    }
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',variant:31,quality:'eco',muted:true,weather:'clear',graphics:{target:'30',adaptiveQuality:false,resolution:50,effects:'low',shadows:'off'},
      view:'chase',handling:'sport',control:'touch',useMotion:false,mobileCityCoach:'done',
      hudLayouts:{'shared-city/touch-wide':{
        'driveHorn--copy-1':[.32,.52],'rear--copy-1':[.47,.52],'driveRewind--copy-1':[.63,.52]
      }}}))
  })
  const page=await context.newPage()
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(45000)
  const el=id=>page.locator('#'+id)
  const session=await context.newCDPSession(page)
  const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
  const wait=async(fn,label)=>{
    const start=Date.now()
    while(!await page.evaluate(fn)){
      if(Date.now()-start>65000)throw Error('Timed out '+label+': '+JSON.stringify(await page.evaluate(()=>({phase:window.highwayReport?.().phase,city:document.getElementById('city')?.textContent})))+' '+errors.join(';'))
      await page.evaluate(()=>hudHoldFrame());await new Promise(r=>setTimeout(r,40))
    }
  }
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await wait(()=>window.highwayReport?.().draws>0,'first world frame')
  await touch('touchStart',await point('city',99));await touch('touchEnd')
  await wait(()=>highwayReport().phase==='drive'&&!!highwayReport().city,'City drive')
  await page.evaluate(()=>hudHoldFrame())
  async function point(id,contact){
    await el(id).waitFor()
    const b=await el(id).boundingBox(),p={id:contact,x:b.x+b.width/2,y:b.y+b.height/2}
    assert(await el(id).evaluate((n,p)=>n.contains(document.elementFromPoint(p.x,p.y)),p),id+' accessible')
    return p
  }
  // Instrument actual command dispatch on the game's authored horn node.
  await page.evaluate(()=>{
    window.horns=0
    document.getElementById('meetHorn').addEventListener('click',()=>horns++)
  })
  const active=id=>el(id).evaluate(n=>n.classList.contains('active'))
  const horn=await point('driveHorn',1),hornCopy=await point('driveHorn--copy-1',2)
  await touch('touchStart',hornCopy)
  assert.equal(await page.evaluate(()=>horns),1)
  await touch('touchStart',hornCopy,horn)
  assert.equal(await page.evaluate(()=>horns),1,'one OR-owned horn activation')
  await touch('touchEnd',hornCopy)
  assert(await active('driveHorn'),'other horn contact remains active')
  await touch('touchEnd')
  assert(!(await active('driveHorn')))
  const rear=await point('rear',3),rearCopy=await point('rear--copy-1',4)
  const looking=()=>page.evaluate(()=>!document.getElementById('rearLabel').hidden)
  await touch('touchStart',rearCopy)
  assert(await looking())
  await touch('touchStart',rearCopy,rear)
  await touch('touchEnd',rearCopy)
  assert(await looking(),'one remaining rear-view contact')
  await touch('touchEnd')
  assert(!(await looking()),'two contacts do not latch rear-view as a single short tap')
  await touch('touchStart',rearCopy)
  assert(await looking())
  await touch('touchCancel')
  assert(!(await looking()),'cancel resets rear-view')
  const rewind=await point('driveRewind',5),rewindCopy=await point('driveRewind--copy-1',6)
  await touch('touchStart',rewindCopy)
  assert(await active('driveRewind'),'copy enters actual rewind owner')
  await touch('touchStart',rewindCopy,rewind)
  await touch('touchEnd',rewindCopy)
  assert(await active('driveRewind'),'one original still owns rewind')
  await touch('touchCancel')
  assert(!(await active('driveRewind')))
  assert.deepEqual(errors,[])
  console.log('HUD_COPY_HOLDS_PASS City primary and duplicate horn OR, actual rear-view OR/no latch, cancel, actual rewind OR')
}finally{
  await browser?.close()
  await new Promise(resolve=>server.httpServer.close(resolve))
}
