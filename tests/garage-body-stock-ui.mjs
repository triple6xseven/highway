// npm run build, then node tests/garage-body-stock-ui.mjs
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,
    args:process.platform==='win32'?['--enable-gpu','--use-angle=d3d11']:['--enable-unsafe-swiftshader']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key)){
      const tunes=[]
      tunes[28]={paint:3,rim:2,stripe:true,coat:0xa477bb,kit:0xb39}
      localStorage.setItem(key,JSON.stringify({variant:28,tunes,plate:'MY CAR',nitroLooks:{28:{effect:'stars',color:0xe12277}},
        quickMode:'solo',quality:'eco',muted:true}))
    }
  })
  const page=await context.newPage()
  page.setDefaultTimeout(45000)
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const el=id=>page.locator('#'+id),tap=id=>el(id).tap()
  const stock=el('bodyStock')
  const ready=()=>page.waitForFunction(()=>window.highwayReport?.().draws>0)
  const report=()=>page.evaluate(()=>{const r=window.highwayReport();return {variant:r.variant,tune:r.tune}})
  const meta=()=>page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('highway.afterglow.v1'));return {nitro:s.nitroLooks,tuning:s.tuning,plate:s.plate}})
  const rows=()=>el('bodyParts').locator('[aria-pressed=true]').allTextContents()
  const accessible=async()=>{
    await el('carPanels').evaluate(e=>e.scrollTop=e.scrollHeight)
    await stock.scrollIntoViewIfNeeded()
    const hit=await stock.evaluate(b=>{
      const r=b.getBoundingClientRect()
      return {width:r.width,height:r.height,front:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b}
    })
    assert(hit.width>=44&&hit.height>=44&&hit.front,JSON.stringify(hit))
    return hit
  }
  await page.goto(url);await ready();await tap('openGarage');await tap('garageBody')
  const before=await report(),options=await rows(),untouched=await meta(),landscape=await accessible()
  assert.equal(before.variant,28);assert.equal(before.tune.kit,0xb39)
  assert(await el('resetCar').isHidden())
  await stock.tap()
  assert.equal(await stock.getAttribute('aria-pressed'),'true')
  assert.deepEqual(await rows(),Array(5).fill('Stock'))
  assert.deepEqual(await report(),{variant:28,tune:{...before.tune,kit:0}})
  assert.deepEqual(await meta(),untouched)
  await tap('next');assert(await stock.isDisabled())
  await tap('prev');assert(await stock.isEnabled())
  await tap('select');await page.reload();await ready();await tap('openGarage');await tap('garageBody')
  assert.deepEqual(await rows(),Array(5).fill('Stock'))
  await page.setViewportSize({width:390,height:844})
  const portrait=await accessible()
  await stock.focus();await page.keyboard.press('Space')
  assert.deepEqual(await report(),before);assert.deepEqual(await rows(),options)
  assert.deepEqual(await meta(),untouched)
  // Every slot is a direct row (including the current car's own part).
  // Use native taps, not dispatched DOM events. No category/picker or Apply.
  await page.setViewportSize({width:896,height:414})
  assert.equal(await el('bodyParts').locator('[role=group]').count(),5)
  assert.equal(await el('bodyPanel').locator('select:visible').count(),0)
  for(const [slot,label] of ['Front','Skirts','Arches','Rear','Wing'].entries()){
    const row=el('bodyParts').getByRole('group',{name:label,exact:true})
    const parts=row.locator('button'),n=slot===0||slot===3||slot===4?6:5
    assert.equal(await parts.count(),n)
    assert.equal(await parts.last().getAttribute('class'),'signaturePart')
    assert.equal(await parts.last().getAttribute('data-part'),String(slot===4?5:4))
    if(slot===0||slot===3)assert.equal(await parts.nth(n-2).getAttribute('data-part'),'5')
    for(const button of [parts.last(),parts.nth(1)]){
      await button.scrollIntoViewIfNeeded()
      const box=await button.boundingBox()
      assert(box.width>=43.5&&box.height>=43.5,JSON.stringify({label,box}))
      const scroll=await el('carPanels').evaluate(e=>e.scrollTop)
      await button.tap();assert.equal(await button.getAttribute('aria-pressed'),'true')
      assert.equal(await el('carPanels').evaluate(e=>e.scrollTop),scroll,'swap must not jump to another row')
    }
  }
  assert.deepEqual(await rows(),['Chin','Satin','Carbon','Sport','None'])
  const fitted=await report()
  await page.reload();await ready();await tap('openGarage');await tap('garageBody')
  assert.deepEqual(await report(),fitted)
  await tap('garageSpecs');assert(await el('resetCar').isVisible())
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({test:'Garage reversible five-part Stock',vehicle:'Bingo',landscape,portrait,
    customKit:before.tune.kit,restoredKit:before.tune.kit,swappedKit:fitted.tune.kit,stockRows:5,errors:errors.length}))
}finally{await browser?.close();await server.close()}
