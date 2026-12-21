// npm run build && node tests/city-pass-street-guide-live.mjs
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {elevation} from '../src/city/atlas.js'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:
    {executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(altitude=>{
    // This verifies the actual map and street guide, not software GPU
    // throughput. Keep healthy native cadence; the separate pressure test
    // still drives real automatic parking from deliberately slow callbacks.
    const realFrame=requestAnimationFrame.bind(window)
    let stamp,now=performance.now()
    window.requestAnimationFrame=callback=>realFrame(t=>{
      if(stamp!==t){now+=stamp===undefined?1000/60:Math.min(100,t-stamp);stamp=t}
      callback(now)
    })
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.city.explore1','canyon|ridge5')
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      control:'touch',weather:'clear',view:'chase',cityChallenges:false,
      cityPark:{x:360,z:0,altitude,azimuth:Math.PI,spot:'glass',ridge:0},
      graphics:{target:'30',adaptiveQuality:false,resolution:60,effects:'low',shadows:'off',reflections:'simple'}}))
  },elevation(360,0))
  const page=await context.newPage(),errors=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',message=>{
    if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push(message.text())
  })
  const el=id=>page.locator('#'+id),tap=id=>el(id).tap()
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{polling:100})
  const read=()=>page.evaluate(()=>{const r=highwayReport(),{x,z,target,pass,discovered}=r.city
    return {x,z,target,pass,discovered,hits:r.hits,warps:r.warps}})
  await page.goto(addr,{waitUntil:'domcontentloaded'})
  await wait(()=>window.highwayReport?.().draws>0)
  await tap('city')
  await wait(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  const before=await read()
  assert.deepEqual([before.x,before.z],[360,0])
  await tap('cityStop')
  const opened=await (await wait(()=>{
    const r=highwayReport(),map=document.getElementById('cityMap').open
    return (map||r.phase!=='drive')&&{map,phase:r.phase,notice:document.getElementById('notice').textContent}
  })).jsonValue()
  assert.ok(opened.map&&opened.phase==='drive','City map did not open: '+JSON.stringify(opened))
  await tap('passView')
  await page.locator('#passList [data-pass="ridge2"]').tap()
  assert(await el('passGuide').isDisabled()&&await el('passSummit').isHidden())
  const orchard=page.locator('#passList [data-pass="ridge5"]')
  await orchard.tap()
  assert.equal(await el('passGuide').textContent(),'Guide')
  assert(await el('passSummit').isVisible())
  await tap('passGuide')
  await wait(()=>{const h=document.getElementById('spotHint');return !h.hidden&&
    h.textContent.includes('Cloud Orchard')&&h.textContent.includes('Turn left at junction')})
  assert(await el('cityRadar').isVisible())
  assert.deepEqual(await read(),before,'guidance must not move, discover or start a run')
  await tap('cityStop')
  assert.equal(await orchard.getAttribute('aria-pressed'),'true')
  const overlay=el('scenicStreetRoute')
  assert(await overlay.isVisible())
  assert.equal(await overlay.locator('path').first().getAttribute('d'),
    'M1440 1080L1440 1200M1440 1200L1800 1200M1800 1200L1800 1080M1800 1080L1980 1080')
  assert.equal(await el('passGuide').textContent(),'Clear guide')
  await tap('passGuide')
  await wait(()=>document.getElementById('spotHint').hidden)
  assert.deepEqual(await read(),before)
  assert.deepEqual(errors,[])
  console.log('City / Passes touch route uses the signed Skyglass bypass to Cloud Orchard; no warp, unlock or WebGL error.')
}finally{
  await browser?.close()
  await server.close()
}
