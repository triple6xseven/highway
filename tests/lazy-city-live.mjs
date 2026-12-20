// Build with npm run build. A blocked City chunk must not strand the
// launcher, start an invisible drive, or affect the independent Arcade.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch(process.platform==='win32'?{channel:'chromium'}:
    {args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  let loads=0
  await context.route('**/*',route=>{
    const {origin:target,pathname}=new URL(route.request().url())
    if(target!==origin)return route.abort('blockedbyclient')
    if(/\/assets\/view-[^/]+\.js$/.test(pathname)){
      loads++
      return route.abort('failed')
    }
    return route.continue()
  })
  await context.routeWebSocket('**/*',socket=>socket.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',view:'chase',control:'touch',
      muted:true,graphics:{saver:true}}))
  })
  const page=await context.newPage()
  const errors=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  assert.equal(loads,0,'Cold menu must not import City')
  const city=page.locator('#city'),caption=await city.locator('span').textContent()
  await city.tap()
  await page.waitForFunction(()=>!document.getElementById('city').disabled&&
    document.getElementById('notice').textContent.includes('City assets could not load'))
  assert(loads>=1&&loads<=2,'One Vite request or preloader plus import')
  assert.equal(await city.locator('span').textContent(),caption)
  assert.equal(await page.evaluate(()=>highwayReport().phase),'menu')
  const requests=loads
  await city.tap()
  assert.equal(loads,requests,'A rejected import must not spin or refetch the same chunk')
  assert(await city.isEnabled())
  await page.locator('#arcade').tap()
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().arcade&&highwayReport().ticks>5)
  assert.equal(await page.evaluate(()=>highwayReport().city),null)
  assert.deepEqual(errors,[])
  console.log('Blocked lazy City: settles its launcher with a clear reload notice, no duplicate imports, Arcade still renders and advances.')
}finally{
  await browser?.close()
  await server.close()
}
