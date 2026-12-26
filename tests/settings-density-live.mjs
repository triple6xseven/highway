// Use real settings on the built game. No live radio, diagnostics upload or
// external network access; the same UI handlers and offline preferences run.
import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const url=server.resolvedUrls.local[0],origin=new URL(url).origin
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:1194,height:552},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    Object.defineProperty(navigator,'vibrate',{value:undefined})
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({control:'thumb',thumbDefaultsRevision:20,muted:true,quality:'eco',adaptiveQuality:false,quickMode:'solo'}))
  })
  const p=await context.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(45000)
  const get=sel=>p.locator(sel),tap=sel=>get(sel).tap(),saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')))
  const ready=()=>p.waitForFunction(()=>window.highwayReport?.().draws>0)
  const top=()=>p.evaluate(()=>document.getElementById('optionBody').scrollTop=0)
  const layout=()=>p.evaluate(()=>{const body=document.getElementById('optionBody');return {overflow:body.scrollWidth-body.clientWidth,scroll:body.scrollHeight-body.clientHeight}})
  async function noOverflow(){const l=await layout();assert(l.overflow<=1,JSON.stringify(l))}
  async function hit(sel,min=43.5){
    const el=get(sel);await el.scrollIntoViewIfNeeded()
    const r=await el.evaluate(e=>{const b=e.getBoundingClientRect(),body=document.getElementById('optionBody').getBoundingClientRect(),target=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return {w:b.width,h:b.height,inside:b.left>=body.left-.8&&b.right<=body.right+.8&&b.top>=body.top-.8&&b.bottom<=body.bottom+.8,hit:e.contains(target)}})
    assert(r.w>=min&&r.h>=min&&r.inside&&r.hit,JSON.stringify({sel,r}))
  }
  async function counts(){
    const groups=await get('.experimentalGroup').evaluateAll(groups=>groups.map(g=>{const all=[...g.querySelectorAll('button[data-experimental]')];return {count:g.querySelector('.experimentalCount').textContent,expected:all.filter(b=>b.getAttribute('aria-pressed')==='true').length+'/'+all.length+' selected'}}))
    assert.equal(groups.length,3);for(const g of groups)assert.equal(g.count,g.expected)
  }
  async function group(id){const button=get(`[data-experimental=${id}]`),details=button.locator('xpath=ancestor::details[contains(@class,"experimentalGroup")]');if(!await details.evaluate(e=>e.open))await details.locator('summary').tap();return button}
  await p.goto(url);await ready();await tap('#settings');await tap('#soundTab')
  assert.equal(await get('#stations button').count(),26)
  const starting=Number(await get('#vol-music').inputValue())
  await hit('#vol-music');await get('#vol-music').press('ArrowRight');assert.equal((await saved()).levels.music,starting+1)
  await tap('#rememberRadio');assert.equal((await saved()).radioPreset,'chillsynth')
  await tap('#nightCircuit');assert.equal(await get('#nightCircuit').getAttribute('aria-pressed'),'true');await tap('#nightCircuit')
  await tap('#stations [data-id=darksynth]');assert.equal((await saved()).radioPreset,'darksynth')
  await tap('#muteAll')
  for(const size of [{width:1194,height:552},{width:896,height:414},{width:568,height:320},{width:390,height:844},{width:320,height:568}]){
    await p.setViewportSize(size);await tap('#soundTab');await top();await noOverflow()
    for(const sel of ['#muteAll','#music','#effects','#vol-music','#track button:last-child','#nightCircuit','#stations button:first-child','#stations button:last-child','#rememberRadio','#backgroundMusic','#radioGestureSetting','#radioStationName','#mixBoard summary'])await hit(sel)
    if(!await get('#mixBoard').evaluate(e=>e.open))await tap('#mixBoard summary')
    await hit('#vol-horn');await tap('#mixBoard summary')
    await tap('#controlsTab');await tap('#controlDevices [aria-controls=touchControls]');await noOverflow()
    await hit('#arrangeTouch');await hit('#controls [data-value=thumb]');await hit('#controlSize')
    if(!await get('#analogSettings').evaluate(e=>e.open))await tap('#analogSettings summary');await noOverflow();await hit('#analogReset');await tap('#analogSettings summary')
    await tap('#controlDevices [aria-controls=keyControls]');await noOverflow();await hit('#keyControls .keyGrid section:first-child div:first-of-type button:first-of-type');await hit('#keyControls .keyGrid section:last-child div:last-child button')
    await tap('#controlDevices [aria-controls=padControls]');await noOverflow();await hit('#padFeel summary');await hit('#padRumble');await hit('#padSetup > label:first-of-type select');await noOverflow()
    await tap('#helpTab');await top();await noOverflow()
    if(size.width===568){const b=await get('#serverRecord').boundingBox();assert(b.y+b.height<299,JSON.stringify(b))}
    await hit('#serverRecord');await hit('#ridePrivacy summary');await tap('#ridePrivacy summary');assert(await get('#serverGpuProbes').isVisible());await tap('#ridePrivacy summary')
    // Unlocks remain intact and never start or upload a recording.
    assert.equal(await get('#serverRecord').getAttribute('data-stage'),'idle')
    await tap('#viewTab');if(!await get('#experimentalGraphics').evaluate(e=>e.open))await tap('#experimentalGraphics > summary')
    await counts();await noOverflow()
    for(const id of ['normalMap','playerShadow','heatHaze']){
      const button=await group(id);await hit(`[data-experimental=${id}]`);await button.tap();await counts();await button.tap();await counts()
      await button.locator('xpath=ancestor::details[contains(@class,"experimentalGroup")]').locator('summary').tap()
    }
    await hit('#experimentalReset');await noOverflow();await tap('#experimentalGraphics > summary')
    console.log(JSON.stringify({size,sound:true,controls:true,help:true,experimental:true}))
  }
  await p.setViewportSize({width:896,height:414});await tap('#viewTab')
  const scale=get('#interfaceScale');await scale.focus();await scale.press('Home');await p.waitForFunction(()=>document.documentElement.dataset.interfaceSize==='80');await tap('#soundTab')
  await hit('#muteAll');await hit('#vol-music');await hit('#stations button:last-child');await noOverflow();await tap('#controlsTab');await hit('#arrangeTouch');await tap('#helpTab');await hit('#serverRecord')
  await tap('#viewTab');await scale.focus();await scale.press('End');await p.waitForFunction(()=>document.documentElement.dataset.interfaceSize==='110');await tap('#soundTab');await hit('#muteAll');await noOverflow();await tap('#controlsTab');await hit('#arrangeTouch');await noOverflow();await tap('#viewTab');await scale.focus();await scale.press('Home');await p.waitForFunction(()=>document.documentElement.dataset.interfaceSize==='80')
  await tap('#experimentalGraphics > summary');const normal=await group('normalMap');await normal.tap();const toggled=(await saved()).graphics.experimental.normalMap
  await p.reload();await ready();await tap('#settings');await tap('#viewTab');await tap('#experimentalGraphics > summary');await counts();assert.equal((await saved()).graphics.experimental.normalMap,toggled);assert.equal(await get('[data-experimental=normalMap]').getAttribute('aria-pressed'),String(toggled));assert.equal((await saved()).levels.music,starting+1)
  assert.deepEqual(errors,[])
  console.log('Settings reflow, touch hit targets, radio preference, disclosure counts and persistence passed.')
}finally{await browser.close();await server.close()}
