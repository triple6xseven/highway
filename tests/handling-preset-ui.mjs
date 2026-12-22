/* Production package, clean landscape PWA profile: settings, persistence, real drive. */
import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium,devices} from 'playwright'
const server=await preview({base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--num-raster-threads=1','--use-angle=swiftshader']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const ctx=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await ctx.routeWebSocket('**/*',s=>s.close())
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    if(!localStorage.getItem('highway.afterglow.v1'))
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({variant:31,quickMode:'solo',quality:'eco',muted:true,view:'chase',control:'touch',graphics:{resolution:65,adaptiveQuality:false}}))
  })
  const p=await ctx.newPage(),errors=[]
  p.setDefaultTimeout(75000)
  p.on('pageerror',e=>errors.push(String(e)))
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const choice=value=>p.locator('#handlingMode [data-value="'+value+'"]')
  const ready=()=>p.waitForFunction(()=>window.highwayReport?.().draws>0)
  async function selected(value){
    await p.waitForFunction(value=>document.querySelector('#handlingMode [data-value="'+value+'"]')?.getAttribute('aria-pressed')==='true',value)
    assert.equal(await choice(value).getAttribute('aria-pressed'),'true')
  }
  await p.goto(url);await ready()
  await p.locator('#settings').tap();await selected('sport')
  assert.equal((await choice('noobies').textContent()).trim(),'Noobies')
  await choice('noobies').tap();await selected('noobies')
  await p.reload();await ready()
  const restored=await p.evaluate(()=>highwayReport().selection)
  assert.equal(restored,'noobies')
  await p.locator('#arcade').tap()
  await p.waitForFunction(()=>highwayReport()?.phase==='drive'&&highwayReport().handling==='noobies')
  await p.keyboard.down('w')
  await p.waitForFunction(()=>highwayReport().speed>2)
  await p.keyboard.up('w')
  await p.locator('#pause').tap();await selected('noobies')
  await choice('sport').tap();await selected('sport')
  const switched=await p.evaluate(()=>({mode:highwayReport().handling,selection:highwayReport().selection}))
  assert.deepEqual(switched,{mode:'sport',selection:'sport'})
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({profile:'landscape iPhone emulation',default:'sport',restored,noobiesDrive:true,switched,errors}))
}finally{await browser?.close();await server.close()}
