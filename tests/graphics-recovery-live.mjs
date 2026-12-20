import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:544,height:252},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      variant:0,view:'chase',control:'touch',handling:'sport',weather:'clear',
      graphics:{adaptiveQuality:false,target:'60'}}))
  })
  const page=await context.newPage(),errors=[]
  page.setDefaultTimeout(25000)
  page.on('pageerror',error=>errors.push(error.message))
  const el=id=>page.locator('#'+id),read=()=>page.evaluate(()=>highwayReport())
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await el('downhill').tap()
  await page.locator('#summits nav button[data-side="1"]').tap()
  await page.locator('#summits div button').filter({hasText:'Midnight Touge'}).tap()
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().course)
  await page.evaluate(()=>{
    const gl=document.querySelector('#canvas').getContext('webgl2')
    window.fixtureContext=gl.getExtension('WEBGL_lose_context')
    if(!window.fixtureContext)throw Error('Missing test extension')
    window.fixtureContext.loseContext()
  })
  await page.waitForFunction(()=>highwayReport().lost&&highwayReport().phase==='pause')
  await el('graphicsRecovery').waitFor({state:'visible',timeout:3000})
  assert.equal(await el('resume').isDisabled(),true)
  await el('reloadGraphics').waitFor({state:'visible',timeout:9000})
  const paused=await read()
  assert.equal(paused.phase,'pause','No reload while waiting for recovery')
  await page.evaluate(()=>window.fixtureContext.restoreContext())
  await page.waitForFunction(()=>!highwayReport().lost)
  assert.equal(await el('graphicsRecovery').isHidden(),true)
  assert.equal(await el('resume').isEnabled(),true)
  const restored=await read()
  assert.equal(restored.course.name,paused.course.name)
  assert.equal(restored.metres,paused.metres)
  await el('resume').tap()
  const touch=await context.newCDPSession(page),gas=await el('gas').boundingBox()
  assert(gas)
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gas.x+gas.width/2,y:gas.y+gas.height/2}]})
  try{await page.waitForFunction(m=>highwayReport().phase==='drive'&&highwayReport().metres>m+3,paused.metres)}
  finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  await el('pause').tap()
  await el('home').tap()
  await page.waitForFunction(()=>highwayReport().phase==='menu')
  await page.evaluate(()=>window.fixtureContext.loseContext())
  await el('reloadGraphics').waitFor({state:'visible',timeout:9000})
  const navigated=page.waitForEvent('framenavigated',{predicate:frame=>frame===page.mainFrame()})
  await el('reloadGraphics').tap()
  await navigated
  await page.waitForFunction(()=>window.highwayReport?.().draws>0&&!highwayReport().lost)
  assert.equal((await read()).phase,'menu')
  assert.deepEqual(errors,[])
  console.log('WebGL loss waited without navigation; restoration kept the route and drove again; menu reload required a tap.')
}finally{await browser?.close();await server.close()}
