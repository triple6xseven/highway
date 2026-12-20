import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

// Measure the initial tap targets, not locator clicks that scroll them into view.
const root=fileURLToPath(new URL('../',import.meta.url))
const modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,fs:{allow:[root,modules]}}})
let browser
try{
  await server.listen()
  const [url]=server.resolvedUrls.local
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:{args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await context.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true}))
    localStorage.setItem('highway.city.explore1','canyon|ridge1|ridge2|ridge3|ridge4|ridge5|ridge6|ridge7')
  })
  const page=await context.newPage()
  page.setDefaultTimeout(75000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const el=id=>page.locator('#'+id)
  const tap=id=>el(id).tap()
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await tap('city')
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  await tap('cityStop')
  await tap('passView')
  const route=page.locator('#passList button').filter({hasText:'Ember Circuit'})
  await route.tap()
  const sizes=[[896,414],[414,896],[667,375],[568,320],[375,667],[320,568]]
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    assert.equal(await route.getAttribute('aria-pressed'),'true','Rotation changed the selected pass')
    const clipped=await page.evaluate(()=>{
      const map=document.getElementById('cityMap')
      map.scrollTop=0
      const bounds=map.getBoundingClientRect()
      const problems=[]
      for(const id of ['passGuide','passSummit','passStandings']){
        const button=document.getElementById(id),r=button.getBoundingClientRect()
        const x=(r.left+r.right)/2
        if(r.top<bounds.top||r.bottom>bounds.bottom||r.left<bounds.left||r.right>bounds.right||
          ![r.top+3,r.bottom-3].every(y=>button.contains(document.elementFromPoint(x,y)))){
          problems.push(id+' '+Math.round(r.top)+'–'+Math.round(r.bottom)+' within '+Math.round(bounds.top)+'–'+Math.round(bounds.bottom))
        }
      }
      return problems
    })
    assert.deepEqual(clipped,[],width+'x'+height+' pass action tap targets')
  }

  const compactWidth=(await el('districtGrid').boundingBox()).width
  await tap('mapView')
  assert((await el('districtGrid').boundingBox()).width>compactWidth,'Explore map should stay full width')
  await tap('passView')
  await route.tap()
  const {x,y,width,height}=await el('passSummit').boundingBox()
  await page.touchscreen.tap(x+width/2,y+height/2)
  await page.waitForFunction(()=>{
    const r=highwayReport()
    return r.phase==='drive'&&r.city?.pass==='Ember Circuit'&&!r.city.map&&r.descent?.direction===1
  })
  assert.deepEqual(errors,[])
  console.log('City Pass actions fit six iPhone viewports, selection survived rotation, and the compact Summit tap entered Ember Circuit.')
}finally{
  await browser?.close()
  await server.close()
}
