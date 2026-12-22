// Packaged game, real CDP multi-touch events. Manual RAF is a clock fixture,
// not a benchmark. No debug hooks, seeded car poses or test-only game exports.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {chromium,devices} from 'playwright'
import {build,preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url)),out=resolve(root,'.local/touch-recovery')
const flags=new Set(process.argv.slice(2)),baseline=flags.has('--baseline'),portrait=flags.has('--portrait')
const phone=portrait?{width:414,height:896}:{width:896,height:414}
const thumb=flags.has('--thumb'),hidden=flags.has('--hidden')
await build({root,logLevel:'error',build:{outDir:out,emptyOutDir:true}})
const server=await preview({root,base:'/highway/',configFile:false,logLevel:'error',build:{outDir:out},
  preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--num-raster-threads=1','--use-angle=swiftshader'],
    env:{...process.env,LP_NUM_THREADS:'2'}})
  const {defaultBrowserType,...emulated}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...emulated,viewport:phone,deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(({mode,hidden})=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    const frames=new Map();let id=0,t=performance.now()
    window.requestAnimationFrame=cb=>{frames.set(++id,cb);return id}
    window.cancelAnimationFrame=key=>frames.delete(key)
    window.nextRideFrame=()=>{t+=1000/30;const batch=[...frames.values()];frames.clear();for(const cb of batch)cb(t)}
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',variant:11,quality:'eco',muted:true,
      view:'chase',handling:'sport',control:mode,weather:'clear',hudVisibility:hidden?{recoverCity:false}:{},
      graphics:{target:'30',adaptiveQuality:false,resolution:50,effects:'low',shadows:'off'}}))
  },{mode:thumb?'thumb':'touch',hidden})
  const page=await context.newPage(),cdp=await context.newCDPSession(page),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const frame=(count=1)=>page.evaluate(n=>{for(let i=0;i<n;i++)nextRideFrame()},count)
  async function wait(fn,name){for(let i=0;i<320;i++){
    if(await page.evaluate(fn))return
    await frame();await new Promise(r=>setTimeout(r,12))
  }throw Error('Timed out: '+name)}
  const sample=()=>page.evaluate(()=>{const h=highwayReport(),d=h.physics
    return {phase:h.phase,mode:h.handling,control:h.control,metres:h.metres,x:h.x,time:h.rideTime,score:h.score,
      warps:h.warps,speed:h.speed,tank:h.tank,steer:h.steer,yaw:d.yaw,throttle:d.throttle,brake:d.brake,
      drivenSpin:d.rearWheel-d.longitudinal,airborne:d.airborne}})
  async function point(id,contact=1){
    const c=await page.locator('#'+id).evaluate(b=>{const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
      return {x,y,w:r.width,h:r.height,hit:b.contains(document.elementFromPoint(x,y))}})
    assert(c.w>=20&&c.h>=20&&c.hit,id+' inaccessible: '+JSON.stringify(c))
    return {id:contact,x:c.x,y:c.y}
  }
  const fire=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points})
  const begin=points=>fire('touchStart',points),end=points=>fire('touchEnd',points)
  const press=async id=>{await begin([await point(id)]);await end([])}
  const visible=id=>page.locator('#'+id).isVisible()
  await page.goto(addr,{waitUntil:'domcontentloaded'});await wait(()=>window.highwayReport?.().draws>0,'home')
  await press('arcade');await wait(()=>highwayReport().phase==='drive','solo Highway')
  assert.equal((await sample()).mode,'sport')
  const controls={recover:await visible('recoverCity'),burnout:await visible('burnout')}
  console.log('Highway HUD',JSON.stringify({phone,thumb,controls}))
  if(baseline){
    assert.deepEqual(controls,{recover:false,burnout:false})
  }else if(hidden){
    assert.deepEqual(controls,{recover:false,burnout:true})
    const before=await sample()
    await press('pause');await press('pauseRecover')
    const after=await sample()
    assert.equal(after.phase,'drive');assert.equal(after.warps,before.warps+1)
    assert.equal(after.metres,before.metres)
    await press('pause');await press('pauseRecover')
    const denied=await sample()
    assert.equal(denied.phase,'pause');assert.equal(denied.warps,after.warps)
    console.log('Opted-out HUD reset: Pause fallback resumed once; repeated reset left Pause open')
  }else{
    assert.deepEqual(controls,{recover:true,burnout:true})
    // Hold while parked. Cancellation reflects a phone interruption, NOT a completed tap.
    const action=await point('burnout')
    await begin([action]);await frame(42)
    const spinning=await sample()
    assert(spinning.drivenSpin>6&&spinning.speed<1.6&&!spinning.airborne,JSON.stringify(spinning))
    await fire('touchCancel',[]);await frame(45)
    const off=await sample()
    assert(off.throttle<.05&&off.brake<.05,JSON.stringify(off))
    await page.evaluate(()=>{
      window.manualWingCount=0
      new MutationObserver(rs=>{for(const r of rs)for(const n of r.addedNodes)
        if(n.matches?.('.recovery-wings[aria-hidden=true]'))manualWingCount++
      }).observe(document.querySelector('#hud'),{childList:true})
    })
    // Create the sideways body with ordinary inputs, not a debug property.
    await page.keyboard.down('KeyW');await frame(60)
    await page.keyboard.down('ArrowRight');await page.keyboard.down('Space')
    let spin=await sample()
    for(let i=0;i<80&&Math.abs(spin.yaw)<1.17;i+=4){await frame(4);spin=await sample()}
    await page.keyboard.up('ArrowRight');await page.keyboard.up('Space');await page.keyboard.up('KeyW')
    assert(Math.abs(spin.yaw)>1.1&&!spin.airborne,'normal handbrake turn must reach an obvious angle: '+JSON.stringify(spin))
    const reset=await point('recoverCity',2)
    // With Thumb Anywhere active, a genuine first contact on open glass steers;
    // on Arrows hold left. The second finger must still be able to recover.
    const first=thumb?await page.evaluate(()=>{const b=document.querySelector('#hud')
      for(let y=innerHeight*.48;y<innerHeight*.74;y+=12)for(let x=innerWidth*.24;x<innerWidth*.62;x+=12)
        if(document.elementFromPoint(x,y)===b)return {id:1,x,y}
      throw Error('No empty Thumb surface')}):await point('left')
    await begin([first]);await frame(1)
    const before=await sample()
    await begin([first,reset]);await fire('touchCancel',[])
    assert.equal((await sample()).warps,before.warps,'system-cancel must not recover')
    assert.equal(await page.evaluate(()=>manualWingCount),0)
    await begin([first]);await begin([first,reset]);await end([reset])
    const after=await sample()
    assert.equal(after.warps,before.warps+1,'second finger must recover exactly once')
    for(const field of ['metres','time','score','tank'])assert.equal(after[field],before[field],field+' must survive')
    assert.equal(await page.evaluate(()=>manualWingCount),1,'one wing cue per accepted tap')
    assert.equal(after.yaw,0);assert.equal(after.speed,0);assert([1.9,5.7,9.5,13.3].includes(Math.abs(after.x)))
    if(!thumb){
      await frame(12)
      assert((await sample()).steer<-.1,'recover stole the other steering finger')
      assert(await page.locator('#left').evaluate(b=>b.classList.contains('active')))
    }
    await end([]);await frame(4);assert.equal((await sample()).warps,after.warps)
    // The car accepts intentional throttle again. Keyboard avoids conflating
    // this check with Thumb automatic gas, or a stale first finger.
    await page.keyboard.down('KeyW');await frame(70);await page.keyboard.up('KeyW')
    const drive=await sample()
    assert(drive.metres>after.metres+2&&drive.speed>2,JSON.stringify(drive))
    console.log(JSON.stringify({spinning,afterCancel:off,spin,before,after,drive}))
    // Race is a distinct, competitive mode with AI; don't offer free-drive
    // reposition or force trick pedals into its start or recording.
    await press('pause');await press('home');await press('events');await press('start')
    await wait(()=>highwayReport().phase==='drive'&&!highwayReport().arcade,'outlast race')
    const competitive=await page.evaluate(()=>{const h=highwayReport();return {warps:h.warps,score:h.score}})
    assert.equal(await visible('recoverCity'),false);assert.equal(await visible('burnout'),false)
    await page.keyboard.press('KeyX');await page.keyboard.down('KeyE');await frame(6);await page.keyboard.up('KeyE')
    assert.equal(await page.evaluate(()=>highwayReport().warps),competitive.warps)
    assert.equal(await page.evaluate(()=>manualWingCount),1,'no wings for denied reset')
    console.log('Outlast: hidden actions; keyboard actions cannot warp')
  }
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
