// npm run build && node tests/city-lyra-scenic-live.mjs
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {elevation,hairpin,half} from '../src/city/atlas.js'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const z=445,x=-480+hairpin(z),azimuth=Math.atan2(hairpin(z+1)-hairpin(z),-1)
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
  await context.addInitScript(cityPark=>{
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      control:'touch',weather:'clear',view:'chase',cityPark,
      graphics:{target:'30',adaptiveQuality:false,resolution:60,effects:'low',shadows:'off',reflections:'simple'}}))
  },{x,z,altitude:elevation(x,z),azimuth,spot:'lyra',ridge:0})
  const page=await context.newPage(),errors=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',message=>{
    if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push(message.text())
  })
  const el=id=>page.locator('#'+id),tap=id=>el(id).tap()
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{polling:100})
  const report=()=>page.evaluate(()=>{const r=highwayReport();return {city:r.city,hits:r.hits,warps:r.warps}})
  await page.goto(addr,{waitUntil:'domcontentloaded'})
  await wait(()=>window.highwayReport?.().draws>0)
  await tap('city')
  await wait(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  const before=await report()
  assert(Math.hypot(before.city.x-x,before.city.z-z)<.25,'City actually resumed on Lyra’s bent street')
  await tap('cityStop')
  await page.locator('[data-vista-pin="moonchalk"]').tap()
  await tap('markSpot')
  await wait(()=>{const h=document.getElementById('spotHint');return !h.hidden&&h.textContent.includes('Follow the switchback')})
  assert(await el('cityRadar').isVisible())
  const guided=await report()
  assert.equal(guided.warps,before.warps)
  assert.equal(guided.hits,before.hits)
  assert.equal(guided.city.target,'')
  await tap('cityStop')
  const layer=el('scenicStreetRoute')
  assert(await layer.isVisible())
  const d=await layer.locator('path').first().getAttribute('d')
  const first=d.match(/^M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)/)?.slice(1).map(Number)
  assert(first?.length===4&&Math.hypot(first[0]-half-x,first[1]-half-z)<.25)
  assert(first[2]<first[0]-5&&first[3]>first[1]+5,'draws the curved lane, never the imaginary north–south grid line')
  assert(d.includes(`L${-480+hairpin(480)+half} ${480+half}`),'the map overlay reaches the real crossing')
  assert.equal(await el('markSpot').textContent(),'Clear route')
  await tap('markSpot')
  await wait(()=>document.getElementById('spotHint').hidden)
  assert.equal((await report()).warps,before.warps)
  assert.deepEqual(errors,[])
  console.log('City / Explore touch entry on Lyra plotted the real switchback and cleared without warps, challenge activation or GL errors.')
}finally{
  await browser?.close()
  await server.close()
}
