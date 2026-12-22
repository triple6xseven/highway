// Real packaged City, iPhone-size landscape inputs and render loop. The
// manually stepped RAF controls simulation time, not pedal forces or road.
// This is an interaction/graphics check; it is not a mobile FPS benchmark.
// npm run build && node tests/stunt-controls-live.mjs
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
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--num-raster-threads=1','--use-angle=swiftshader'],env:{...process.env,LP_NUM_THREADS:'2'}})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    let serial=0,now=0;const frames=new Map()
    window.requestAnimationFrame=cb=>{frames.set(++serial,cb);return serial}
    window.cancelAnimationFrame=id=>frames.delete(id)
    window.stuntFrame=()=>{
      now=Math.max(now+1000/30,Math.min(performance.now(),now+50));
      const batch=[...frames.values()];frames.clear()
      for(const cb of batch)cb(now)
    }
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',variant:31,quality:'eco',muted:true,view:'chase',handling:'pro',control:'touch',weather:'clear',graphics:{target:'30',adaptiveQuality:false,resolution:50,effects:'low',shadows:'off'}}))
  })
  const page=await context.newPage(),errors=[]
  page.setDefaultTimeout(75000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const point=async(id,pointer)=>page.locator('#'+id).evaluate((b,pointer)=>{
    b.scrollIntoView({block:'nearest',behavior:'instant'})
    const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
    if(!b.contains(document.elementFromPoint(x,y)))throw Error(b.id+' touch target occluded')
    return {x,y,id:pointer}
  },pointer)
  const cdp=await context.newCDPSession(page)
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  async function tap(id){await touch('touchStart',await point(id,1));await touch('touchEnd')}
  const frame=()=>page.evaluate(()=>window.stuntFrame())
  const report=()=>page.evaluate(()=>highwayReport())
  const wait=async(fn,description)=>{
    const start=Date.now()
    while(!await page.evaluate(fn)){
      if(Date.now()-start>65000)throw Error('Timed out waiting for '+description)
      await frame();await new Promise(r=>setTimeout(r,40))
    }
  }
  const sample=async(seconds)=>{
    const ticks=(await report()).ticks,rows=[]
    for(let i=0;i<Math.ceil(seconds*45)+45;i++){
      await frame();const r=await report();rows.push(r)
      if(r.ticks-ticks>=seconds*120)break
    }
    assert(rows.at(-1).ticks-ticks>=seconds*120,'The real simulation clock must advance')
    assert(rows.every(r=>r.phase==='drive'&&Number.isFinite(r.speed)&&Number.isFinite(r.physics?.rpm)),'Stable driving throughout')
    return rows
  }
  await page.goto(addr,{waitUntil:'domcontentloaded'})
  await wait(()=>window.highwayReport?.().draws>0,'first world frame')
  await tap('city')
  await wait(()=>highwayReport().phase==='drive'&&!!highwayReport().city,'City drive')
  await frame()
  const gas=await point('gas',1),brake=await point('brake',2),right=await point('right',3)
  // Two independent real touches are held simultaneously, not a JS click.
  await touch('touchStart',gas,brake)
  const burn=await sample(2)
  const stationary=burn.at(-1),d=stationary.physics
  console.log('Both pedals',{speed:stationary.speed,rpm:d.rpm,frontWheel:d.frontWheel,rearWheel:d.rearWheel,throttle:d.throttle,brake:d.brake})
  assert(stationary.speed<1.5,'Brake holds the car with both pedals down')
  assert(d.brake>.6&&d.throttle>.5&&d.rearWheel-Math.abs(d.longitudinal)>8,'Driven rear tyres really spin against the brake')
  assert(Math.abs(d.frontWheel)<3&&d.rpm>2200,'Front tyres remain planted and engine revs rise')
  assert.equal(stationary.score,burn[0].score,'A stationary burnout does not farm road points')
  await touch('touchStart',gas,brake,right)
  const turn=await sample(3)
  let azimuth=stationary.physics.yaw,rotation=0
  for(const r of turn){const delta=r.physics.yaw-azimuth;rotation+=Math.atan2(Math.sin(delta),Math.cos(delta));azimuth=r.physics.yaw}
  console.log('Steer with both pedals',{speed:turn.at(-1).speed,rotationDeg:rotation*180/Math.PI,rearWheel:turn.at(-1).physics.rearWheel})
  assert(rotation>.6,'The steering request generates a real turn, not just wheel animation')
  assert(turn.every(r=>r.speed<15),'Donut-assist must stay a low-speed manoeuvre')
  // Cancel all touches; the following frames must not retain pedal/steering.
  await touch('touchCancel')
  const released=await sample(1)
  assert(released.at(-1).physics.throttle<.1&&released.at(-1).physics.brake<.1,'Release clears both pedals')
  assert.deepEqual(errors,[])
  assert(await page.evaluate(()=>{const gl=document.querySelector('#canvas').getContext('webgl2');return gl&&!gl.isContextLost()&&gl.getError()===gl.NO_ERROR}),'Healthy WebGL context through the stunt')
  console.log('PASS City landscape physical multi-touch; release, render and clock')
}finally{await browser?.close();await server.close()}
