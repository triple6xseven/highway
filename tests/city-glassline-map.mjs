// npm run build, then node tests/city-glassline-map.mjs
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [url]=server.resolvedUrls.local
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:
    {args:['--enable-unsafe-swiftshader']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  const origin=new URL(url).origin
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',socket=>socket.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,control:'touch'}))
  })
  const page=await context.newPage()
  const errors=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  const tap=selector=>page.locator(selector).tap()
  await tap('#city')
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  await tap('#cityStop')
  await tap('#districtGrid [data-zone="5"]')
  const note=page.locator('#glasslineMapNote'),route=page.locator('#glasslineMapRoute')
  assert.match(await note.innerText(),/South bypass/)
  assert(await note.isVisible()&&await route.isVisible())
  assert.equal(await route.locator('path').last().getAttribute('d'),'M1440 1080L1440 1200L1800 1200L1800 1080')
  const street=await page.locator('#mapStreetGrid').evaluate(path=>{
    const point=(x,z)=>new DOMPoint(1080+x,1080+z)
    return [[480,0],[600,0],[600,-120],[600,-240],[540,120],[358,120]]
      .map(([x,z])=>path.isPointInStroke(point(x,z)))
  })
  assert.deepEqual(street,[false,false,false,false,true,true],'Map separates stunt foundations from ordinary roads')
  await tap('#passView')
  assert(await note.isHidden()&&await route.isHidden(),'No route overlay in pass mode')
  await tap('#mapView')
  assert(await note.isVisible()&&await route.isVisible())
  await tap('#districtGrid [data-zone="4"]')
  assert(await note.isHidden()&&await route.isHidden(),'No unrelated district overlay')
  for(const [width,height] of [[896,414],[568,320],[320,568]]){
    await page.setViewportSize({width,height})
    await tap('#districtGrid [data-zone="5"]')
    await note.scrollIntoViewIfNeeded()
    const layout=await note.evaluate(el=>{
      const r=el.getBoundingClientRect(),dialog=el.closest('dialog').getBoundingClientRect()
      return r.width>0&&r.left>=dialog.left&&r.right<=dialog.right&&r.left>=0&&r.right<=innerWidth
    })
    assert(layout,'Bypass directions fit '+width+'×'+height)
    assert(await route.isVisible())
  }
  await tap('#travelSpot')
  await page.waitForFunction(()=>!highwayReport().city.map)
  assert.equal((await page.evaluate(()=>highwayReport())).city.spot,'glass')
  assert.deepEqual(errors,[])
  console.log('Verified Glassline route on three phone viewports, real City entry, mode switching and stunt travel')
}finally{
  await browser?.close()
  await server.close()
}
