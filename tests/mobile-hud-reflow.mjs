// node tests/mobile-hud-reflow.mjs
// Measure the real Solo City layout with one matched, synchronous application
// per case. The controls and collision boxes are real Chromium DOM geometry.
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

const root=process.env.HUD_LAYOUT_BASE??fileURLToPath(new URL('../',import.meta.url))
const modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const cacheDir=await mkdtemp(join(tmpdir(),'highway-hud-vite-'))
const server=await createServer({root,cacheDir,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,s=>s.close())
  await context.route('**/src/touch-layout.js*',async request=>{
    const response=await request.fetch()
    const body=(await response.text()).replace(/\breturn\s*\{\s*apply,\s*reflow,/, `window.hudFixture={apply,saved}; return {apply,reflow,`)
    assert(body.includes('window.hudFixture'),'Could not attach the test-only layout handle')
    await request.fulfill({response,body})
  })
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      control:'touch',graphics:{target:'30',adaptiveQuality:false,resolution:60,effects:'low',shadows:'off',reflections:'simple'}}))
  })
  const page=await context.newPage(),errors=[]
  page.setDefaultTimeout(75000)
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await page.locator('#city').tap()
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  const measure=alternate=>page.evaluate(alternate=>{
    const {apply,saved}=hudFixture,before=saved.hudLayouts
    const hud=document.querySelector('#hud'),rect=Element.prototype.getBoundingClientRect
    const ids=['left','right','gas','brake','handbrake','nitro','autoDrive','pause','cityStop','radioGesture']
    const probe={}
    if(alternate)saved.hudLayouts={'city/touch-tall':alternate}
    Element.prototype.getBoundingClientRect=function(){
      if(hud.contains(this))probe[this.id||this.className]=(probe[this.id||this.className]||0)+1
      return rect.call(this)
    }
    try{
      apply()
      const boxes=Object.fromEntries(ids.map(id=>{
        const node=document.getElementById(id),{x,y,width,height}=rect.call(node)
        const hit=width>0&&height>0&&node.contains(document.elementFromPoint(x+width/2,y+height/2))
        return [id,{x,y,width,height,hit,placed:node.classList.contains('placed')}]
      }))
      return {total:Object.values(probe).reduce((a,b)=>a+b,0),speed:probe.speed??0,boxes}
    }finally{
      Element.prototype.getBoundingClientRect=rect
      saved.hudLayouts=before
      apply()
    }
  },alternate)
  const stock=await measure(null)
  const radioOnly=await measure({radioGesture:[.89,.209]})
  const inherited=await measure({pause:[.50,.50]})
  await page.setViewportSize({width:414,height:896})
  await page.waitForFunction(()=>innerWidth===414&&innerHeight===896)
  const portrait=await measure(null)
  console.log(JSON.stringify({stock,radioOnly,inherited,portrait}))
  assert.equal(stock.speed,1,'Stock landscape only needs the radio collision scan')
  assert.equal(radioOnly.speed,1,'A station-side hint must not gather unrelated fallback collisions')
  assert.equal(inherited.speed,2,'A real inherited control still needs both collision scans')
  assert(inherited.boxes.pause.placed&&inherited.boxes.pause.hit,'The alternate pause placement remains usable')
  assert.equal(portrait.speed,1,'Stock portrait avoids the same unnecessary scan')
  for(const sample of [stock,radioOnly,inherited,portrait])
    for(const id of ['left','right','gas','brake','pause','radioGesture'])
      assert(sample.boxes[id].hit,id+' is covered in fixture')
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  await server.close()
  await rm(cacheDir,{recursive:true,force:true})
}
