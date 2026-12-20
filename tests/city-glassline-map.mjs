// npm run build, then node tests/city-glassline-map.mjs
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const shot=process.argv.find(s=>s.startsWith('--north-sign-photo='))?.split('=').slice(1).join('=')
const heading=process.argv.includes('--westbound')?-1:1
const park=shot?{x:heading>0?435:765,z:(process.argv.includes('--lower-crossing')?-240:-120)+heading*3.15,
  altitude:0,azimuth:heading*Math.PI/2,spot:'glass',ridge:0,climb:0}:null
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
  await context.addInitScript(cityPark=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,control:'touch',
      weather:'clear',view:'chase',...(cityPark?{cityPark}:{})}))
  },park)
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
  if(park){
    await page.waitForFunction(({x,z})=>{
      const r=highwayReport()
      return r.triangles>1000&&Math.abs(r.city.x-x)+Math.abs(r.city.z-z)<.15
    },park)
    await page.screenshot({path:shot,type:'jpeg',quality:92})
  }
  await tap('#cityStop')
  await tap('#districtGrid [data-zone="5"]')
  const note=page.locator('#glasslineMapNote'),route=page.locator('#glasslineMapRoute'),north=page.locator('#glasslineNorthRoute')
  assert.match(await note.innerText(),/South bypass/)
  assert.match(await note.innerText(),/North bypass/)
  assert(await note.isVisible()&&await route.isVisible()&&await north.isVisible())
  assert.equal(await route.locator('path').last().getAttribute('d'),'M1440 1080L1440 1200L1800 1200L1800 1080')
  assert.equal(await north.locator('path').last().getAttribute('d'),'M1560 960L1560 720L1800 720L1800 960')
  const strokes=await Promise.all([route,north].map(svg=>svg.locator('path').last().evaluate(p=>getComputedStyle(p).stroke)))
  assert.notEqual(strokes[0],strokes[1],'Gold south and cyan north remain distinguishable')
  const street=await page.locator('#mapStreetGrid').evaluate(path=>{
    const point=(x,z)=>new DOMPoint(1080+x,1080+z)
    return [[480,0],[600,0],[600,-120],[600,-240],[540,120],[358,120]]
      .map(([x,z])=>path.isPointInStroke(point(x,z)))
  })
  assert.deepEqual(street,[false,false,false,false,true,true],'Map separates stunt foundations from ordinary roads')
  await tap('#districtGrid [data-zone="8"]')
  const court=page.locator('#basilicaMapRoute'),courtNote=page.locator('#basilicaMapNote')
  assert(await court.isVisible()&&await courtNote.isVisible()&&await route.isHidden()&&await north.isHidden())
  assert.match(await courtNote.innerText(),/one block south/)
  assert.equal(await court.locator('path').last().getAttribute('d'),'M1440 1440L1440 1560L1680 1560L1680 1440')
  const galleryRoad=await page.locator('#mapStreetGrid').evaluate(path=>{
    const point=(x,z)=>new DOMPoint(1080+x,1080+z)
    return [[415,360],[545,360],[480,360],[385,480],[520,480],[360,435],[600,435]]
      .map(([x,z])=>path.isPointInStroke(point(x,z)))
  })
  assert.deepEqual(galleryRoad,[false,false,true,true,true,true,true],
    'Break the E/W gallery line but keep the N/S nave and the real detour')
  await tap('#passView')
  assert(await court.isHidden()&&await courtNote.isHidden(),'No Basilica route overlay in pass mode')
  assert(await note.isHidden()&&await route.isHidden()&&await north.isHidden(),'No route overlay in pass mode')
  await tap('#mapView')
  assert(await court.isVisible()&&await courtNote.isVisible())
  await tap('#districtGrid [data-zone="5"]')
  assert(await note.isVisible()&&await route.isVisible()&&await north.isVisible())
  await tap('#districtGrid [data-zone="4"]')
  assert(await note.isHidden()&&await route.isHidden()&&await north.isHidden(),'No unrelated district overlay')
  for(const [width,height] of [[896,414],[568,320],[320,568]]){
    await page.setViewportSize({width,height})
    await tap('#districtGrid [data-zone="5"]')
    await note.scrollIntoViewIfNeeded()
    const layout=await note.evaluate(el=>{
      const r=el.getBoundingClientRect(),dialog=el.closest('dialog').getBoundingClientRect()
      return r.width>0&&r.left>=dialog.left&&r.right<=dialog.right&&r.left>=0&&r.right<=innerWidth
    })
    assert(layout,'Bypass directions fit '+width+'×'+height)
    assert(await route.isVisible()&&await north.isVisible())
  }
  await tap('#travelSpot')
  await page.waitForFunction(()=>!highwayReport().city.map)
  assert.equal((await page.evaluate(()=>highwayReport())).city.spot,'glass')
  assert.deepEqual(errors,[])
  console.log('Verified Glassline and Basilica detours on phone viewports, real City entry, mode switching and stunt travel')
}finally{
  await browser?.close()
  await server.close()
}
