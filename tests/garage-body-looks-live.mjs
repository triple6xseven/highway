// Build the game, then node tests/garage-body-looks-live.mjs [built checkout].
// Offline, disposable profile; real production UI, not a workshop-only harness.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=process.argv[2]?resolve(process.argv[2]):fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const key='highway.afterglow.v1',id=32,legacy=0xb39,side=0xcad,signature=0x1f000
const narrowLandscape={width:667,height:375},portrait={width:390,height:844},wide={width:896,height:414}
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:wide,deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(({key,id,legacy,side})=>{
    Object.defineProperty(navigator,'onLine',{value:false});Object.defineProperty(navigator,'standalone',{value:true})
    if(!localStorage.getItem(key)){
      const tunes=[];tunes[id]={kit:legacy,paint:0,rim:2,stripe:true,coat:0xf9aa44};tunes[id-1]={kit:side,paint:2,rim:3}
      localStorage.setItem(key,JSON.stringify({variant:id,tunes,plate:'NITEROAD',best:4321,driftBest:340,quality:'eco',
        hudVisibility:{autoDrive:true},adaptiveQuality:false,handling:'sport',quickMode:'solo',muted:true,nitroLooks:{[id]:{effect:'stars',color:0xf23388}}}))
    }
    const set=Storage.prototype.setItem;window.__profileWrites=0
    Storage.prototype.setItem=function(k,v){if(this===localStorage&&(k===key||k===key+'.checkpoint'))window.__profileWrites++;return set.call(this,k,v)}
    // Subscribe to Three's stock inspector hook. Only read the visible hero
    // and its actual drawn mesh; highwayReport().tune is NOT a visual oracle.
    const scenes=[];window.__THREE_DEVTOOLS__=new EventTarget()
    window.__THREE_DEVTOOLS__.addEventListener('observe',({detail})=>{if(detail.isScene)scenes.push(detail)})
    window.__bodyMesh=()=>{
      const heroes=scenes.flatMap(scene=>scene.children.filter(n=>scene.visible&&n.visible&&typeof n.userData.customize==='function'))
      const car=heroes.find(c=>c.userData.paint?.getHex()===0xf9aa44)||heroes[0]
      if(!car)return null
      const mesh=car.children[0]?.children[0]
      return {kit:car.userData.kit,vertices:mesh?.geometry?.attributes.position.count,index:mesh?.geometry?.index?.count??0}
    }
  },{key,id,legacy,side})
  const page=await context.newPage(),errors=[];page.setDefaultTimeout(25000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const el=id=>page.locator('#'+id),profile=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  const fields=p=>({plate:p.plate,nitroLooks:p.nitroLooks,quality:p.quality,adaptiveQuality:p.adaptiveQuality,
    hudVisibility:p.hudVisibility,handling:p.handling,best:p.best,driftBest:p.driftBest,tuning:p.tuning,tunes:p.tunes.map((v,i)=>i===id?{...v,kit:undefined}:v)})
  const writes=()=>page.evaluate(()=>window.__profileWrites),mesh=()=>page.evaluate(()=>window.__bodyMesh())
  const report=()=>page.evaluate(()=>{const r=window.highwayReport();return {kit:r.tune.kit,car:r.variant,assist:r.assisted}})
  const ready=()=>page.waitForFunction(()=>window.highwayReport?.().draws>0&&window.__bodyMesh()?.vertices>0)
  const hit=async b=>b.evaluate(e=>{e.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return {x,y,w:r.width,h:r.height,front:e.contains(document.elementFromPoint(x,y))}})
  async function tap(id){if(process.env.TRACE_GARAGE)console.log('Tap',id);const p=await hit(el(id));assert(p.front,'touch occluded: '+id+' '+JSON.stringify(p));await page.touchscreen.tap(p.x,p.y)}
  async function openShelf(){if(await el('bodyLooksToggle').getAttribute('aria-expanded')!=='true')await tap('bodyLooksToggle')}
  async function save(name,code){
    await openShelf();await el('bodyLookName').fill(name);await tap('bodyLookSave')
    const row=(await profile()).garageBodyLooks?.[id]?.find(item=>item.name===name)
    assert.equal(row?.kit,code,`Saved ${name} should have exact equipped code`);return row.id
  }
  async function choose(row){await openShelf();await el('bodyLookSelect').selectOption(row);assert.match(await el('bodyLooksStatus').textContent(),/Preview only/i)}
  const safeTouch=[]
  async function touchSurvey(size,ids){
    await page.setViewportSize(size)
    let minW=Infinity,minH=Infinity
    for(const id of ids){const v=await hit(el(id));assert(v.front&&v.w>=43.9&&v.h>=43.9,JSON.stringify({id,size,v}));minW=Math.min(minW,v.w);minH=Math.min(minH,v.h)}
    safeTouch.push({width:size.width,height:size.height,controls:ids.length,minW,minH})
  }
  const buttons=['bodyLooksToggle','bodyLookName','bodyLookSave','bodyLookSelect','bodyLookApply','bodyLooksClear','bodyLookDelete']
  await page.goto(addr,{waitUntil:'domcontentloaded'});await ready();await tap('openGarage');await tap('garageBody')
  assert.deepEqual(await report(),{car:id,kit:legacy,assist:false});const legacyMesh=await mesh();assert.equal(legacyMesh.kit,legacy)
  const old=await save('Night shift',legacy),baseline=fields(await profile());console.log('PASS saved existing mixed kit')
  await tap('bodySignature');const fitted=await mesh();assert.equal(fitted.kit,signature);assert.notEqual(fitted.vertices,legacyMesh.vertices)
  const sig=await save('Full aero',signature)
  await tap('bodyStock');const stockMesh=await mesh();assert.equal(stockMesh.kit,0);const zero=await save('Factory',0)
  await tap('bodyStock');assert.deepEqual(await mesh(),fitted,'Stock toggle must restore exact full Signature')
  const stable=await profile(),quiet=await writes();await choose(old)
  assert.deepEqual(await mesh(),legacyMesh);assert.equal((await report()).kit,signature);assert.deepEqual(await profile(),stable)
  await touchSurvey(wide,buttons);await tap('bodyLooksClear');assert.deepEqual(await mesh(),fitted);await choose(zero);assert.deepEqual(await mesh(),stockMesh)
  await tap('bodyLooksToggle');assert.deepEqual(await mesh(),fitted)
  await choose(old);await tap('garageFinish');assert.deepEqual(await mesh(),fitted)
  await tap('garageBody');await choose(zero);await tap('select');assert.deepEqual(await mesh(),fitted)
  assert.equal(await writes(),quiet,'select, preview factory, clear, close, leave Body and exit Garage cannot write the profile')
  console.log('PASS 3 distinct real meshes and no durable writes across preview exits', {legacyMesh,fitted,stockMesh})
  await tap('openGarage');await tap('garageBody');await choose(old);await tap('prev');assert.deepEqual(await report(),{car:id-1,kit:side,assist:false})
  assert.equal((await mesh()).kit,side);await openShelf();assert.equal(await el('bodyLookBrowse').isVisible(),false);await tap('next');assert.deepEqual(await mesh(),fitted)
  assert.deepEqual((await profile()).garageBodyLooks,stable.garageBodyLooks)
  await choose(old);await touchSurvey(narrowLandscape,buttons);await tap('bodyLookApply');assert.equal((await report()).kit,legacy);assert.deepEqual(await mesh(),legacyMesh)
  await page.reload({waitUntil:'domcontentloaded'});await ready();await tap('openGarage');await tap('garageBody')
  assert.deepEqual(await mesh(),legacyMesh);await choose(sig);await touchSurvey(portrait,buttons)
  const beforeDelete=await writes();await tap('bodyLookDelete');await touchSurvey(portrait,['bodyLookDeleteConfirm','bodyLookDeleteCancel']);await tap('bodyLookDeleteCancel')
  assert.equal(await writes(),beforeDelete);assert.deepEqual((await profile()).garageBodyLooks,stable.garageBodyLooks)
  await tap('bodyLookDelete');await tap('bodyLookDeleteConfirm');assert.deepEqual(await mesh(),legacyMesh);assert.equal((await report()).kit,legacy)
  assert.deepEqual((await profile()).garageBodyLooks[id].map(x=>x.id),[old,zero]);assert.deepEqual(fields(await profile()),baseline)
  await choose(zero);await tap('bodyLookApply');assert.equal((await report()).kit,0);assert.deepEqual(await mesh(),stockMesh)
  await page.setViewportSize(wide);await choose(old);await tap('bodyLookApply');assert.equal((await report()).kit,legacy);assert.deepEqual(fields(await profile()),baseline)
  console.log('PASS explicit equip, reload, two-step delete & untouched adjacent car/paint/nitro/tuning/records')
  await tap('select');await tap('city');await page.waitForFunction(()=>{const r=window.highwayReport();return r.phase==='drive'&&!!r.city})
  assert.deepEqual(await report(),{car:id,kit:legacy,assist:false})
  const gas=await hit(el('autoDrive'));assert(gas.front,'opted-in Gas Lock obscured: '+JSON.stringify(gas));const cdp=await context.newCDPSession(page)
  await page.touchscreen.tap(gas.x,gas.y);assert.equal((await report()).assist,false,'simple tap must not latch Gas Lock')
  const touch=type=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:gas.x,y:type==='touchStart'?gas.y:gas.y+(gas.y>70?-55:55),id:1}]})
  await touch('touchStart');await touch('touchMove');await touch('touchEnd');assert.equal((await report()).assist,true)
  await page.touchscreen.tap(gas.x,gas.y);assert.equal((await report()).assist,false);assert.deepEqual(errors,[])
  console.log(JSON.stringify({touch:safeTouch,car:id,legacy,signature,stock:0,adjacent:side,gasLock:'tap/manual, swipe/on, tap/off',errors}))
}finally{await browser?.close();await server.close()}
