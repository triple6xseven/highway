// Mobile-sized, packaged game: real touch -> rewind -> real exterior mesh
// submission, not a HUD flag. Manual RAF is a clock fixture, not an FPS test.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {chromium,devices} from 'playwright'
import {build,preview} from 'vite'
const mode=process.argv.includes('--city')?'city':process.argv.includes('--highway')?'highway':'pass'
const root=fileURLToPath(new URL('../',import.meta.url)),out=resolve(root,'.local/rewind-visibility-'+mode)
const baseline=process.argv.includes('--baseline')
await build({root,logLevel:'error',build:{outDir:out,emptyOutDir:true},plugins:[{
  name:'observe-drawn-hero',transform(code,id){
    if(!id.endsWith('/src/world.js'))return
    const anchor='const hero=playbackCar(race)'
    assert.equal(code.split(anchor).length,2)
    return code.replace(anchor,anchor+`;if(window.rideTrace){const t=window.rideTrace,m=hero.children[0].children[0]
      if(m!==t.mesh){t.mesh=m;const saved=m.onAfterRender
        m.onAfterRender=function(...args){t.draws++;saved.apply(this,args)}}}`)
  }
}]})
const server=await preview({root,base:'/highway/',configFile:false,logLevel:'error',build:{outDir:out},preview:{host:'127.0.0.1',port:0}})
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
    const frames=new Map();let id=0,t=performance.now()
    window.rideTrace={draws:0}
    window.requestAnimationFrame=cb=>{frames.set(++id,cb);return id}
    window.cancelAnimationFrame=key=>frames.delete(key)
    window.nextRideFrame=()=>{t+=1000/30;const batch=[...frames.values()];frames.clear();for(const cb of batch)cb(t)}
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',variant:31,quality:'eco',muted:true,
      view:'chase',handling:'pro',control:'touch',weather:'clear',
      graphics:{target:'30',adaptiveQuality:false,resolution:50,effects:'low',shadows:'off'}}))
  })
  const p=await context.newPage(),cdp=await context.newCDPSession(p),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const frame=()=>p.evaluate(()=>nextRideFrame())
  async function wait(fn,desc){
    for(let i=0;i<320;i++){
      if(await p.evaluate(fn))return
      await frame();await new Promise(r=>setTimeout(r,15))
    }
    throw Error('Timed out waiting for '+desc)
  }
  async function down(locator){
    const c=await locator.evaluate(b=>{
      b.scrollIntoView({block:'nearest'});const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
      if(!b.contains(document.elementFromPoint(x,y)))throw Error('Occluded '+b.outerHTML.slice(0,130))
      return {x,y,id:1}
    })
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[c]})
  }
  const up=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  const tap=async l=>{await down(l);await up()}
  const sample=()=>p.evaluate(()=>{const h=highwayReport();return {tick:h.ticks,warps:h.warps,shield:h.shield,
    rewinding:h.rewinding,draws:rideTrace.draws,mode:h.phase,view:h.view,world:h.course?.name}})
  await p.goto(addr,{waitUntil:'domcontentloaded'});await wait(()=>window.highwayReport?.().draws>0,'home')
  if(mode==='pass'){
    await tap(p.locator('#downhill'))
    await tap(p.locator('#summits div button').filter({hasText:'Foxfire Steps'}))
  }else await tap(p.locator(mode==='city'?'#city':'#arcade'))
  await wait(()=>highwayReport().phase==='drive','free ride')
  await down(p.locator('#gas'))
  for(let i=0;i<32;i++)await frame()
  await up();const before=await sample()
  await down(p.locator('#driveRewind'));await wait(()=>highwayReport().rewinding,'touch rewind')
  for(let i=0;i<5;i++)await frame()
  await up();await wait(()=>!highwayReport().rewinding&&highwayReport().warps>0,'release')
  const after=await sample(),rows=[]
  for(let i=0;i<54;i++){await frame();rows.push(await sample())}
  const final=rows.at(-1),hidden=rows.filter((r,i)=>r.draws===(rows[i-1]??after).draws)
  assert(before.draws>0&&after.view==='chase'&&final.tick-after.tick>144)
  assert.equal(final.warps,after.warps,'no subsequent Reset or teleport')
  if(baseline){assert.equal(mode,'pass');assert.equal(final.shield,1.1);assert.equal(final.draws,after.draws)}
  else{assert.equal(final.shield,0);assert.equal(hidden.length,0,'body must reach WebGL after every 30 Hz chase render')}
  assert.deepEqual(errors,[]);console.log(JSON.stringify({mode,before,after,final,frames:rows.length,missing: hidden.length,baseline}))
}finally{await browser?.close();await server.close()}
