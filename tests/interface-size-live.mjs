// Build, then run with CHROMIUM_EXECUTABLE for a local browser if needed.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,logLevel:'error',base:'/highway/',preview:{host:'127.0.0.1',port:0}})
const url=server.resolvedUrls.local[0],origin=new URL(url).origin
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  const rows={'shared-highway/touch-wide':{gas:[.63,.83],_sizes:{gas:120}}}
  await context.addInitScript(rows=>{
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({control:'touch',thumbDefaultsRevision:1,muted:true,quality:'eco',adaptiveQuality:false,quickMode:'solo',hudLayouts:rows}))
  },rows)
  const p=await context.newPage()
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(30000)
  const tap=id=>p.locator('#'+id).tap(),pick=n=>p.locator('#interfaceScale [data-value="'+n+'"]').tap()
  const view=async()=>{await tap('settings');await tap('viewTab')}
  const ready=()=>p.waitForFunction(()=>window.highwayReport?.().draws>0)
  const rect=async id=>p.locator('#'+id).boundingBox()
  const rangeHeight=sel=>p.locator(sel).evaluate(el=>{const r=document.createRange();r.selectNodeContents(el);return r.getBoundingClientRect().height})
  const canvas=()=>p.locator('#canvas').evaluate(el=>[el.width,el.height,...['width','height'].map(k=>el.getBoundingClientRect()[k])])
  async function verifySizeUI(n){
    assert.equal(await p.locator('#interfaceScale [aria-pressed=true]').textContent(),n+'%')
    for(const choice of await p.locator('#interfaceScale button').all()){
      const b=await choice.boundingBox();assert(b.height>=43.5&&b.width>=43.5,JSON.stringify(b))
      assert(await choice.evaluate(el=>{const b=el.getBoundingClientRect();return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}),'Scale control reachable')
    }
  }
  await p.goto(url);await ready()
  const base=await rect('arcade'),font=await rangeHeight('#arcade b'),surface=await canvas()
  await view();await verifySizeUI(100)
  for(const n of [80,110,90,100,80]){
    await pick(n);await verifySizeUI(n)
    await tap('close')
    const card=await rect('arcade'),line=await rangeHeight('#arcade b')
    assert(Math.abs(card.height/base.height-n/100)<.02,JSON.stringify([n,card,base]))
    assert(Math.abs(line/font-n/100)<.16,JSON.stringify([n,line,font]))
    assert.deepEqual(await canvas(),surface,'Menu scaling never changes the render surface')
    await view()
  }
  await p.reload();await ready();await view();await verifySizeUI(80)
  for(const size of [{width:667,height:375},{width:375,height:667},{width:896,height:414}]){
    await p.setViewportSize(size);await p.locator('#interfaceScale').scrollIntoViewIfNeeded();await verifySizeUI(80)
  }
  await tap('close');await tap('openGarage')
  await p.locator('#garage:not([hidden])').waitFor()
  await tap('garageVinyl')
  assert(await p.locator('#vinylLab').isVisible())
  const lab=await p.locator('#vinylLab').evaluate(dialog=>{
    const pane=dialog.querySelector('section'),button=pane.querySelector('[data-do=save]'),r=button.getBoundingClientRect()
    return {zoom:Number(getComputedStyle(pane).zoom),dialogZoom:getComputedStyle(dialog).zoom,
      onScreen:r.top>=0&&r.left>=0&&r.bottom<=innerHeight&&r.right<=innerWidth,hit:button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}
  })
  assert.equal(lab.zoom,.8);assert(lab.dialogZoom==='1'||lab.dialogZoom==='normal');assert(lab.onScreen&&lab.hit,JSON.stringify(lab))
  await p.locator('#vinylLab [data-do=cancel]').tap()
  await p.locator('#vinylLab').waitFor({state:'hidden'})
  assert.equal(await p.locator('#garage').evaluate(e=>Number(getComputedStyle(e).zoom)),.8)
  await tap('leaveGarage');await tap('arcade')
  await p.waitForFunction(()=>highwayReport().phase==='drive')
  const gas=await rect('gas'),pause=await rect('pause')
  assert(gas&&pause&&Math.min(gas.width,gas.height)>=43.5&&Math.min(pause.width,pause.height)>=43.5)
  assert(Math.abs(gas.x+gas.width/2-.63*896)<2&&Math.abs(gas.y+gas.height/2-.83*414)<2,JSON.stringify(gas))
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')).hudLayouts),rows)
  await tap('pause');await tap('viewTab');await tap('arrangeViewHud')
  await p.locator('#layoutBar').waitFor()
  await tap('gas')
  assert.equal(await p.locator('#layoutSelection').textContent(),'Gas')
  assert.equal(await p.locator('#hudLayoutSizeValue').textContent(),'120%')
  await tap('hudLayoutSizeDown')
  assert.equal(await p.locator('#hudLayoutSizeValue').textContent(),'110%')
  await p.locator('#layoutBar button').filter({hasText:/^Cancel$/}).tap()
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')).hudLayouts),rows,'Cancel does not persist the relative edit')
  await pick(100);await tap('resume')
  const restored=await rect('gas')
  assert(Math.abs(restored.x+restored.width/2-.63*896)<2&&Math.abs(restored.y+restored.height/2-.83*414)<2,JSON.stringify(restored))
  assert.deepEqual(errors,[])
  console.log('Verified Vinyl Studio panel, relative HUD editor tap, four interface scales, three phone viewports, real Settings taps/reload/Garage/drive, unchanged scene and saved custom pedal center.')
}finally{await browser?.close();await server.close()}
