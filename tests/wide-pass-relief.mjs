import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

// Use real menus, projection, WebGL surface and resize. Only the policy's
// sampled timing is synthetic; this is not a GPU or phone FPS benchmark.
const cityHandoff=process.argv.includes('--city-handoff')
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false},
  plugins:[{name:'wide-pass-policy-fixture',enforce:'pre',transform(code,id){
    if(!id.replaceAll('\\','/').endsWith('/src/frame-budget.js'))return
    const declarations=[...code.matchAll(/^  sample\(dt,automatic=false,passMaximum=0,phoneCadence=false,callbackRate=0(?:,[^\n)]*)?\)\{/gm)]
    assert.equal(declarations.length,1,'expected one FrameBudget.sample declaration')
    const anchor=declarations[0][0]
    // Model slow callbacks as well as late submissions. Real host cadence
    // must not be used by the Auto probe during this synthetic test.
    return code.replace(anchor,anchor+'\n    if(globalThis.__widePassDt){dt=globalThis.__widePassDt;callbackRate=1/dt}')
  }}]})
let browser
try{
  await server.listen()
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    ignoreDefaultArgs:process.env.CHROMIUM_USE_SHM==='1'?['--disable-dev-shm-usage']:undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(cityHandoff=>{
    // The test injects pressure into FrameBudget below. Keep unrelated
    // phone auto-pause from reacting to software WebGL stalls on the runner.
    // Preserve native cadence above 10 Hz; no production clocks are changed.
    const realFrame=requestAnimationFrame.bind(window)
    let stamp,now=performance.now()
    window.requestAnimationFrame=callback=>realFrame(t=>{
      if(stamp!==t){
        now+=stamp===undefined?1000/60:Math.min(100,t-stamp)
        stamp=t
      }
      callback(now)
    })
    if(cityHandoff)localStorage.setItem('highway.city.explore1','ridge4')
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      variant:0,view:'chase',control:'touch',handling:'sport',weather:'clear',
      graphics:{adaptiveQuality:true,target:'auto'}}))
  },cityHandoff)
  const page=await context.newPage(),errors=[]
  page.setDefaultTimeout(75000)
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/.test(m.text()))errors.push(m.text())})
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{polling:100})
  await page.goto(url)
  await wait(()=>window.highwayReport?.().draws>0)
  console.error('Wide-pass fixture: initial WebGL draw')
  let inherited=null
  if(cityHandoff){
    await page.locator('#city').tap()
    await wait(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
    await page.evaluate(()=>{window.__widePassDt=.05})
    inherited=await (await wait(()=>{
      const r=highwayReport()
      return r.adaptive30&&r.loadLevel===4&&!r.widePassRelief&&!r.city.pass&&r.resolution
    })).jsonValue()
    console.error('Wide-pass fixture: City capped at',inherited.join('×'))
    // Too slow to meet the cap, but not a severe-stall sample: the pass has
    // to notice the inherited cap and try a real reduction through normal play.
    await page.evaluate(()=>{window.__widePassDt=.04})
    await page.locator('#cityStop').tap()
    await page.locator('#passView').tap()
    await page.locator('#passList button[data-pass="ridge4"]').tap()
    await page.locator('#passSummit').tap()
    await wait(()=>highwayReport().phase==='drive'&&highwayReport().city?.pass==='Violet Fang')
  }else{
    await page.locator('#downhill').tap()
    await page.locator('#summits nav button[data-side="1"]').tap()
    await page.locator('#summits div button').filter({hasText:'Violet Fang'}).tap()
    await wait(()=>highwayReport().phase==='drive'&&highwayReport().course?.name==='Violet Fang')
    await page.evaluate(()=>{window.__widePassDt=.05})
  }
  const wide=await (await wait(()=>{
    const r=highwayReport()
    return r.widePassRelief&&{resolution:r.resolution,target:r.targetFps,view:r.view,course:r.course?.name??r.city?.pass,lost:r.lost}
  })).jsonValue()
  console.error('Wide-pass fixture: adaptive surface',wide.resolution.join('×'))
  assert.equal(wide.course,'Violet Fang')
  assert.equal(wide.view,'chase')
  assert.equal(wide.lost,false)
  assert.ok(wide.resolution[0]<=620&&wide.resolution[1]<=287,'must use smaller wide-only buffer')
  if(inherited){
    assert.ok(wide.resolution[0]*wide.resolution[1]<.8*inherited[0]*inherited[1])
    assert.notEqual(wide.target,30,'measure the reduction before pacing again')
  }
  // Resize while the same route is alive: no carryover of the extra floor.
  await page.setViewportSize({width:414,height:896})
  const tall=await (await wait(()=>{
    const r=highwayReport()
    return !r.widePassRelief&&r.resolution[1]>r.resolution[0]&&
      {resolution:r.resolution,view:r.view,course:r.course?.name??r.city?.pass,lost:r.lost}
  })).jsonValue()
  assert.equal(tall.course,wide.course)
  assert.equal(tall.view,wide.view)
  assert.equal(tall.lost,false)
  assert.ok(tall.resolution[0]*tall.resolution[1]>wide.resolution[0]*wide.resolution[1])
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({fixture:'synthetic timing / real WebGL and rotation',inherited,wide,tall}))
}finally{await browser?.close();await server.close()}
