import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

// Real packaged application, same-origin tabs, no shared renderer or external
// media. Check the persisted choices and resulting renderer after reload.
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',
  preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:667,height:375},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'&&r.request().resourceType()!=='media'&&!/\.(?:mp3|ogg|wav|m4a|aac)(?:\?|$)/i.test(r.request().url())?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',music:false,effects:false,quality:'high',graphics:{resolution:100,adaptiveQuality:true,experimental:{fisheye:false,fisheyeOG:false}}}))
  })
  const errors=[]
  async function settings(){
    const page=await context.newPage()
    page.setDefaultTimeout(45000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(addr)
    await page.waitForFunction(()=>window.highwayReport?.().draws>0)
    await page.locator('#settings').tap();await page.locator('#viewTab').tap()
    return page
  }
  const a=await settings(),b=await settings()
  for(const tab of [a,b])assert.equal(await tab.locator('[data-experimental="fisheye"]').getAttribute('aria-pressed'),'true','legacy stock inherits Wide')
  await a.locator('#renderOptions summary').tap()
  await a.locator('#adaptiveQuality').tap()
  await a.locator('[data-option="target"] [data-value="60"]').tap()
  await a.locator('#renderScale').evaluate(el=>{el.value='90';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))})
  // B loaded before A performed the edits. Changing optics has no authority
  // to re-enable adaptation, including when both tabs are live.
  await b.locator('[data-experimental="fisheye"]').tap()
  await b.locator('[data-experimental="aberration"]').tap()
  await b.reload();await b.waitForFunction(()=>window.highwayReport?.().draws>0)
  const result=await b.evaluate(()=>{
    const g=JSON.parse(localStorage.getItem('highway.afterglow.v1')).graphics,r=highwayReport()
    return {resolution:g.resolution,target:g.target,adaptive:g.adaptiveQuality,
      fisheye:g.experimental.fisheye,aberration:g.experimental.aberration,
      actualAdaptive:r.adaptiveQuality,actualTarget:r.requestedFps}
  })
  console.log(JSON.stringify(result))
  assert.deepEqual(result,{resolution:90,target:'60',adaptive:false,fisheye:false,aberration:true,actualAdaptive:false,actualTarget:60})
  await b.locator('#arcade').tap()
  await b.waitForFunction(()=>{const r=window.highwayReport?.();return r?.phase==='drive'&&r.draws>0&&r.fisheyeMode==='off'&&r.fisheyeActive===0})
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
