// Real mobile-landscape UI + WebGL: no online rides, uploads, streamed audio or camera test hooks.
// From the repo root: CHROMIUM_EXECUTABLE=/path/to/chromium node tests/camera-advanced-live.mjs
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {build,preview} from 'vite'
import {chromium} from 'playwright'
import {DEV_CAMERAS} from '../src/dev-cameras.js'
import {SKATE_CAMERAS} from '../src/skate-camera-lab.js'

const stock=['chase','close','bonnet','cockpit','driver']
const mounts=DEV_CAMERAS.map(m=>m.id),all=[...stock,...mounts]
const key='highway.afterglow.v1',out=await mkdtemp(join(tmpdir(),'highway-advanced-cameras-'))
let server,browser
try{
  await build({logLevel:'error',build:{outDir:out,emptyOutDir:true}})
  server=await preview({configFile:false,base:'./',logLevel:'error',build:{outDir:out},preview:{host:'127.0.0.1',port:0}})
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:896,height:414},isMobile:true,hasTouch:true,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await ctx.routeWebSocket('**/*',s=>s.close())
  await ctx.addInitScript(key=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify({quickMode:'solo',quality:'eco',view:'chase',
      handling:'sport',muted:true,music:false,effects:false,weather:'clear',
      // Exercise the authored mounts' base lens and the cycle, independent
      // of the selectable Wide/OG optical projection.
      graphics:{resolution:65,aa:'none',effects:'low',shadows:'off',adaptiveQuality:false,target:'30',experimental:{fisheyeMode:'off',fisheye:false,fisheyeOG:false}}}))
  },key)
  const p=await ctx.newPage(),errors=[]
  p.setDefaultTimeout(75000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const click=selector=>p.locator(selector).click(),ready=()=>p.waitForFunction(()=>window.highwayReport?.().draws>0)
  const save=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),key)
  const currentOrder=()=>p.locator('#cameraCycle [data-camera-cycle]').evaluateAll(rs=>rs.map(r=>r.dataset.cameraCycle))
  const select=id=>click(`[data-camera-select="${id}"]`),toggle=id=>click(`[data-camera-toggle="${id}"]`)
  const advanced=async()=>{
    await click('#cameraTab')
    assert.equal(await p.locator('#cameraPage details#advancedCameras').count(),1,'Camera must contain Advanced cameras without unlocking Help')
    if(!await p.locator('#advancedCameras').evaluate(d=>d.open))await click('#advancedCameras > summary')
  }
  const actual=async id=>{
    const h=await p.waitForFunction(({id,advanced})=>{
      const q=window.highwayReport(),c=q.devCamera
      if(q.phase!=='drive'||q.draws<=0||q.lost)return false
      if(advanced){if(c?.active&&c.selected===id&&c.pose)return c.pose}
      else if(c?.selected==='off'&&!c.active&&q.view===id)return {stock:id}
      return false
    },{id,advanced:mounts.includes(id)||SKATE_CAMERAS.some(c=>c.id===id)})
    try{return await h.jsonValue()}finally{await h.dispose()}
  }
  await p.goto(url);await ready();await click('#settings');await advanced()
  assert.deepEqual(await currentOrder(),stock,'historical default cycle')
  const choices=await p.locator('#advancedCameras [data-camera-select]').evaluateAll(bs=>bs.map(b=>b.dataset.cameraSelect))
  assert.deepEqual([...choices].sort(),[...all].sort(),'every stock and experimental camera is directly selectable')
  for(const id of mounts)await toggle(id)
  assert.deepEqual(await currentOrder(),all,'all cameras fit in one cycle')
  await select(mounts[0]);await click('#close');await click('#arcade')
  // Check actual renderer output, not merely a label or a localStorage value.
  const poses=new Set()
  for(const [i,id] of mounts.entries()){
    if(i>0)await click('#switchView')
    const pose=await actual(id)
    assert.ok([...pose.position,...pose.quaternion,pose.fov].every(Number.isFinite),id+' must submit a finite pose')
    const {lens,motion}=DEV_CAMERAS[i]
    assert.ok(pose.fov>=lens-.01&&pose.fov<=lens+(motion==='rush'?6:0)+.01,
      `${id} must render its own ${lens}° lens, not a stale ${pose.fov}° frame`)
    poses.add(pose.position.map(v=>v.toFixed(2)).join(':'))
  }
  assert.equal(poses.size,mounts.length,'each mount submitted a distinct camera position')
  await click('#switchView');await actual('chase')
  await click('#pause');await advanced()
  const keep=['chase','road-skimmer','tele-chase']
  for(const id of all.filter(id=>!keep.includes(id)))await toggle(id)
  assert.deepEqual(await currentOrder(),keep)
  // Drag the second row to the first via a real touch pointer (no synthetic DOM drag events).
  const grip=p.locator('[data-camera-grip="road-skimmer"]'),target=p.locator('[data-camera-cycle="chase"]')
  await grip.scrollIntoViewIfNeeded();await target.scrollIntoViewIfNeeded()
  const a=await grip.boundingBox(),b=await target.boundingBox()
  assert.ok(a&&b,'drag targets have layout')
  const x=a.x+a.width/2,start=a.y+a.height/2,end=b.y+b.height/2
  const client=await ctx.newCDPSession(p)
  const touch=(type,y)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:y===null?[]:[{x,y,id:1}]})
  await touch('touchStart',start)
  for(let i=1;i<=8;i++)await touch('touchMove',start+(end-start)*i/8)
  await touch('touchEnd',null);await client.detach()
  const custom=['road-skimmer','chase','tele-chase']
  assert.deepEqual(await currentOrder(),custom,'touch drag reorders the actual preset')
  assert.deepEqual((await save()).cameraOrder,custom,'reorder is saved')
  await select('tele-chase')
  // Closing a pause must remember the exact position inside the expanded camera editor.
  const scroll=await p.locator('#optionBody').evaluate(async el=>{
    el.scrollTop=Math.min(118,el.scrollHeight-el.clientHeight)
    await new Promise(resolve=>requestAnimationFrame(resolve));return el.scrollTop
  })
  assert.ok(scroll>25,'scroll assertion must not pass on an unscrollable fixture')
  await click('#resume');await actual('tele-chase');await click('#pause')
  assert.equal(await p.locator('#cameraTab').getAttribute('aria-selected'),'true')
  assert.equal(await p.locator('#advancedCameras').evaluate(e=>e.open),true)
  await p.waitForFunction(n=>Math.abs(document.querySelector('#optionBody').scrollTop-n)<=1,scroll)
  await click('#resume')
  for(const id of [...custom,'road-skimmer']){await click('#switchView');await actual(id)}
  await click('#pause')
  for(let i=0;i<9;i++)await click('#helpTab')
  assert.equal(await p.locator('#developerMenu').isVisible(),false)
  await click('#helpTab');assert.equal(await p.locator('#developerMenu').isVisible(),true)
  assert.equal(await p.locator('#rideLogPanel').evaluate(e=>e.open),true)
  assert.equal(await p.locator('#helpPage [data-camera-select], #helpPage [data-camera-toggle]').count(),0,'Help must not duplicate the saved camera editor')
  const film=p.locator('#filmerCamera'),shots=SKATE_CAMERAS.map(c=>c.id)
  assert.deepEqual(await film.locator('option').evaluateAll(os=>os.map(o=>o.value)),['off',...shots])
  const filmPoses=new Set()
  for(const id of shots){
    await film.selectOption(id);await click('#resume')
    const pose=await actual(id);filmPoses.add(pose.position.map(x=>x.toFixed(2)).join(','))
    assert.equal((await save()).advancedCamera,'road-skimmer')
    assert.deepEqual((await save()).cameraOrder,custom)
    await click('#pause')
  }
  assert.equal(filmPoses.size,shots.length)
  await click('#developerMenu .filmerLab button');await click('#resume');await actual('road-skimmer');await click('#pause')
  await film.selectOption(shots[0]);await click('#resume');await actual(shots[0]);await click('#switchView');await actual('chase')
  await click('#pause');await advanced();await select('road-skimmer');await click('#helpTab');await film.selectOption(shots[0])
  await click('#home');await p.reload();await ready()
  assert.deepEqual((await save()).cameraOrder,custom,'reload must not restore the old preset')
  assert.equal((await save()).advancedCamera,'road-skimmer','active advanced mount saved with the cycle')
  assert.equal(await p.evaluate(()=>window.highwayReport().cameraLab),'off','live preview must not persist across reloads')
  await click('#settings');await advanced();assert.deepEqual(await currentOrder(),custom)
  await select('tele-chase');await click('#close');await click('#city');await actual('tele-chase')
  await click('#switchView');await actual('road-skimmer');await click('#switchView');await actual('chase')
  await click('#pause');await advanced();await select('cockpit')
  for(let i=0;i<10;i++)await click('#helpTab')
  await film.selectOption('lab-curb-tripod');await click('#resume');await actual('lab-curb-tripod')
  assert.equal((await save()).view,'cockpit','filming a City run must not migrate the cabin preference')
  await click('#pause');await click('#developerMenu .filmerLab button');await click('#resume');await actual('cockpit')
  assert.deepEqual(errors,[])
  console.log(`Camera: ${all.length} selectable; ${mounts.length} distinct rendered mounts; real touch drag, ordered cycle and reload verified. Six session-only filming rigs, restore, Advanced pause, Help x10 and City verified.`)
}finally{
  await browser?.close();await server?.close();await rm(out,{recursive:true,force:true})
}
