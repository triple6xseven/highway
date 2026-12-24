// Build first; accepts another built checkout to verify the regression on a baseline.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=process.argv[2]?resolve(process.argv[2]):fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{Object.defineProperty(navigator,'onLine',{value:false});localStorage.setItem('highway.afterglow.v1',JSON.stringify({quality:'eco',quickMode:'solo',muted:true}))})
  const p=await context.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(String(e)))
  const lab=p.locator('#vinylLab'),inside=key=>lab.locator('[data-do='+key+']')
  await p.goto(addr,{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  await p.locator('#openGarage').tap()
  const vinyl=p.locator('#garageVinyl')
  assert(!/[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F\u20E3]/u.test(await vinyl.evaluate(b=>getComputedStyle(b,'::after').content)),'Garage Vinyl label has an emoji-capable CSS suffix')
  await p.locator('#garageFinish').tap()
  const heart=p.getByRole('button',{name:'Insert heart'}),plate=p.locator('#licencePlate')
  assert.equal(await heart.textContent(),'','Plate symbol should be a vector, not a platform emoji')
  await heart.tap();assert.equal(await plate.inputValue(),'♥') // User-entered content is intentionally unchanged.
  await p.getByRole('button',{name:'Insert star'}).tap();assert.equal(await plate.inputValue(),'♥★')
  await p.getByRole('button',{name:'Restore original license plate on all cars'}).tap();assert.equal(await plate.inputValue(),'')
  await vinyl.tap()
  await lab.waitFor({state:'visible'})
  await inside('text').tap()
  await inside('copy').tap()
  const ordinal=()=>inside('ordinal').textContent()
  const second=await ordinal()
  const directions=[['lower','Move layer down'],['raise','Move layer up'],['prior','Previous layer'],['next','Next layer'],['left','Turn left'],['right','Turn right']]
  for(const [key,name] of directions){
    const button=inside(key)
    assert.equal(await button.getAttribute('aria-label'),name)
    assert.equal(await button.textContent(),'')
    assert(await button.locator('svg').isVisible())
    assert(await button.locator('use').evaluate(n=>n.getBBox().width>0),'Empty vector '+key)
  }
  await inside('lower').tap();const first=await ordinal();assert.notEqual(first,second)
  await inside('raise').tap();assert.equal(await ordinal(),second)
  await inside('prior').tap();assert.equal(await ordinal(),first)
  await inside('next').tap();assert.equal(await ordinal(),second)
  assert.deepEqual(errors,[])
  console.log('PASS landscape Garage > Vinyl: plain launch label, plate heart/star/reset, six accessible vector controls, working layer order/selection')
}finally{await browser?.close();await server.close()}
