import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [url]=server.resolvedUrls.local
  browser=await chromium.launch(process.platform==='win32'?{channel:'chromium'}:
    {args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  const origin=new URL(url).origin,errors=[],writes=[]
  await context.route('**/*',r=>{
    const req=r.request()
    if(req.method()!=='GET')writes.push(req.method()+' '+new URL(req.url()).pathname)
    return new URL(req.url()).origin===origin?r.continue():r.abort('blockedbyclient')
  })
  await context.routeWebSocket('**/*',socket=>socket.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',
      quality:'eco',muted:true,view:'chase',handling:'sport',control:'touch',cityChallenges:true,
      cityPark:{x:684,z:-678,altitude:0,azimuth:0,spot:'glass',ridge:0,climb:0}}))
  })
  const page=await context.newPage()
  page.setDefaultTimeout(45000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const tap=selector=>page.locator(selector).tap()
  const snapshot=()=>page.evaluate(()=>{
    const saved=JSON.parse(localStorage.getItem('highway.afterglow.v1'))
    const records=Object.keys(localStorage).filter(k=>/^(?:highway\.(?:city\.|touge\.|pass\.|daily\.))/.test(k))
      .sort().map(key=>[key,localStorage.getItem(key)])
    return {park:saved.cityPark,career:saved.cityCareer,challenges:saved.cityChallenges,
      reflex:localStorage.getItem('highway.reflex.r1'),records}
  })
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  const before=await snapshot()
  await tap('#settings')
  await tap('#driveTab')
  assert.equal(await page.locator('#startNitroPractice').isVisible(),false)
  await tap('#citySetup > summary')
  await tap('#startNitroPractice')
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().city?.nitroPractice===true)
  // A launch changes phase before the next paced HUD paint. Observe that
  // paint rather than relying on an uninterrupted frame after the tap.
  await page.waitForFunction(()=>document.getElementById('relicCount').textContent.includes('TEST · No records'))
  assert.match(await page.locator('#relicCount').textContent(),/TEST · No records/)
  assert.equal(await page.evaluate(()=>highwayReport().handling),'sport')
  const session=await context.newCDPSession(page)
  const hit=await page.locator('#nitro').boundingBox()
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[
    {x:hit.x+hit.width/2,y:hit.y+hit.height/2,id:1}
  ]})
  try{await page.waitForFunction(()=>highwayReport().nitro>.5&&highwayReport().speed>6)}
  finally{await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  await tap('#cityStop')
  await page.locator('#allowEvents').waitFor({state:'visible'})
  assert(await page.locator('#allowEvents').isDisabled())
  assert(await page.locator('#dailyRide').isDisabled())
  assert(await page.locator('#lightOpen').isDisabled())
  assert.match(await page.locator('#siteTip').textContent(),/records are off/)
  await tap('#leaveMap')
  await tap('#pause')
  await tap('#home')
  await page.waitForFunction(()=>highwayReport().phase==='menu')
  assert.deepEqual(await snapshot(),before,'A separate nitro test must not replace the regular parking, records or preferences')
  await tap('#city')
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().city?.nitroPractice===false)
  assert.equal(await page.evaluate(()=>highwayReport().city.enabled),true)
  assert.equal(writes.filter(p=>/records|leader|score/.test(p)).length,0)
  assert.deepEqual(errors,[])
  console.log('City Nitro test starts a separate stock-Sport solo practice, boosts from real touch and does not change saves/ranks; normal City still has challenges.')
}finally{
  await browser?.close()
  await server.close()
}
