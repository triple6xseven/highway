// npm run build && node tests/city-starter-drive.mjs
// A real local packaged game. The driver uses one captured road gesture.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:
    {executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      control:'thumb',mobileCityCoach:'pending',analog:{layout:2,anywherePad:true},weather:'clear',
      graphics:{target:'30',adaptiveQuality:false,resolution:60,effects:'low'}}))
  })
  const page=await context.newPage()
  const errors=[]
  page.setDefaultTimeout(75000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',message=>{
    if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push(message.text())
  })
  const el=id=>page.locator('#'+id),tap=id=>el(id).tap()
  const pose=()=>page.evaluate(()=>{
    const r=highwayReport()
    return {x:r.city.x,z:r.city.z,warps:r.warps,map:r.city.map,speed:r.speed,hits:r.hits,goal:r.city.target,discovered:r.city.discovered}
  })

  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await tap('city')
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  const before=await pose()
  assert.deepEqual([before.x,before.z,before.goal],[480,225,'glass'])
  await tap('cityStop')
  await el('cityStarterDrive').waitFor({state:'visible'})
  assert.equal(await el('cityStarterSkip').textContent(),'Not now')
  assert.match(await el('cityStarterTip').textContent(),/No timer or score/)
  assert.ok(await el('cityStarterAction').evaluate(b=>b.offsetHeight>=44))
  await tap('cityStarterAction')
  await el('cityMap').waitFor({state:'hidden'})
  await page.waitForFunction(()=>document.querySelector('#spotHint').textContent.includes('First City drive'))
  assert.deepEqual(await pose(),before,'starting the guide moves nothing, spends nothing and opens no score attempt')

  const cdp=await context.newCDPSession(page),x=650,y=244
  assert(await el('firstCityCoach').isVisible(),'exercise sampler while normal Thumb coaching is still pending')
  assert(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)===document.querySelector('#hud'),{x,y}))
  const point=(type,dy)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[{x,y:y+dy,id:1}]})
  const release=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  const started=Date.now(),trace=[]
  let ready=false,sawGuide=false
  try{
    await point('touchStart',0)
    while(Date.now()-started<65000){
      const sample=await page.evaluate(()=>{
        const r=highwayReport(),hint=document.querySelector('#spotHint')
        return {speed:r.speed,z:r.city.z,hint:hint.textContent,visible:!hint.hidden&&hint.getClientRects().length>0&&getComputedStyle(hint).visibility==='visible'}
      })
      if(sample.visible&&sample.hint.includes('First City drive'))sawGuide=true
      if(sample.visible&&sample.hint.includes('Look right for the canopy')){ready=true;break}
      if(trace.length>=12)trace.shift()
      trace.push(sample)
      // Ease toward 4 m/s by the last few metres. This manipulates only
      // the real touch input, never a car pose, the clock or a route flag.
      const target=sample.z>178?8:4
      const error=target-sample.speed
      const delta=error>.6?-Math.min(33,16+error*2):error<-.6?Math.min(45,17-error*4):0
      await point('touchMove',delta)
      await page.waitForTimeout(130)
    }
  }finally{await release()}
  assert.ok(sawGuide,'the sampler guidance must become visible after the existing coach dismisses')
  assert.ok(ready,'the real gesture did not reach the Court slowly: '+JSON.stringify(trace))
  assert(await el('firstCityCoach').isHidden())
  const arrived=await pose()
  assert.ok(arrived.z>=143&&arrived.z<=165&&arrived.speed<5.5)
  assert.deepEqual([arrived.warps,arrived.hits,arrived.goal,arrived.discovered],[before.warps,0,before.goal,before.discovered])

  await page.setViewportSize({width:568,height:320})
  await tap('cityStop')
  assert.equal(await el('cityStarterAction').textContent(),'See nearby passes')
  assert.ok(await el('cityStarterAction').evaluate(b=>b.offsetHeight>=44))
  await tap('cityStarterAction')
  assert.equal(await el('passView').getAttribute('aria-pressed'),'true')
  assert.equal(await page.locator('#passList [data-pass="ridge5"]').getAttribute('aria-pressed'),'true')
  assert.match(await el('passAside').locator('strong').textContent(),/West of the giant wood/i)
  assert.equal(await el('passSummit').isVisible(),false,'the sampler cannot unlock a mountain pass')
  const after=await pose()
  assert.equal(after.warps,before.warps)
  assert.ok(Math.hypot(after.x-arrived.x,after.z-arrived.z)<8,'the pass handoff must not move the car')
  assert.deepEqual(errors,[])
  console.log('Optional City drive: touch arrival, no warp, unchanged goal/records, locked pass preview',JSON.stringify({before,arrived,after}))
}finally{
  await browser?.close()
  await server.close()
}
