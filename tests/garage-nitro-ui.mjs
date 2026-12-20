// npm run build, then node tests/garage-nitro-ui.mjs
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:{args:['--enable-unsafe-swiftshader']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:320,height:568},
    deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',quality:'eco',muted:true,variant:0}))
  })
  const page=await context.newPage()
  const errors=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',message=>{
    if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push(message.text())
  })
  const el=id=>page.locator('#'+id),tap=id=>el(id).tap()
  const effect=id=>el('nitroLookEffects').locator('[data-effect="'+id+'"]')
  const color=id=>el('nitroLookColors').locator('[data-color="'+id+'"]')
  const summary=el('nitroLookSummary'),current=el('nitroLookStatus'),picker=el('nitroLookCustom'),reset=el('nitroLookReset')
  const ready=()=>page.waitForFunction(()=>window.highwayReport?.().draws>0)
  async function confirm(text){
    await current.filter({hasText:text}).waitFor()
    assert.equal(await current.innerText(),text)
  }
  async function target(el){
    await el.scrollIntoViewIfNeeded()
    const info=await el.evaluate(node=>{
      const r=node.getBoundingClientRect(),scroll=node.closest('#carPanels').getBoundingClientRect()
      const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
      return {width:r.width,height:r.height,shown:r.left>=scroll.left-.5&&r.right<=scroll.right+.5&&
        r.top>=scroll.top-.5&&r.bottom<=scroll.bottom+.5&&node.contains(hit)}
    })
    assert(info.width>=44&&info.height>=44&&info.shown,JSON.stringify(info))
  }
  await page.goto(url)
  await ready()
  await tap('openGarage')
  assert.deepEqual(await el('garagePages').locator('button').allTextContents(),['Finish','Body','Vinyl','Specs','Tuning'])
  await confirm('Stock')
  assert(await effect('bubbles').isHidden())
  await target(summary)
  await summary.tap()
  assert(await reset.isDisabled(),'Stock need not be reset')
  assert.equal(await color('stock').getAttribute('aria-pressed'),'true')
  assert.equal(await effect('stock').getAttribute('aria-pressed'),'true')
  for(const [id,title] of [['bubbles','Bubbles'],['butterflies','Butterflies'],['hearts','Hearts'],['stars','Stars']]){
    const choice=effect(id)
    await target(choice)
    await choice.tap()
    await confirm(title)
    assert.equal(await choice.getAttribute('aria-pressed'),'true')
  }
  const ice=color('#7ef7ff')
  await target(ice)
  await ice.tap()
  await confirm('Stars · Ice')
  await target(picker)
  // Browser input and change events, not the host iOS picker window.
  await picker.fill('#a14aff')
  await confirm('Stars · #A14AFF')
  assert.equal(await ice.getAttribute('aria-pressed'),'false')
  assert.deepEqual(await el('nitroLookColors').locator('button[aria-pressed=true]').allTextContents(),[])

  await tap('resetCar')
  await confirm('Stars · #A14AFF')
  await tap('next')
  await confirm('Stock')
  assert(await reset.isDisabled())
  await tap('prev')
  await confirm('Stars · #A14AFF')

  await page.setViewportSize({width:896,height:414})
  await target(reset)
  await tap('garageBody')
  assert(await summary.isHidden()&&await el('bodyPanel').isVisible())
  await tap('garageSpecs')
  assert(await summary.isHidden()&&await el('specPanel').isVisible())
  await tap('garageTuning')
  assert(await summary.isHidden()&&await el('tunePanel').isVisible())
  await tap('garageFinish')
  await confirm('Stars · #A14AFF')
  await tap('select')
  await page.reload()
  await ready()
  await tap('openGarage')
  await confirm('Stars · #A14AFF')
  assert(await effect('stars').isHidden(),'Panel remains collapsed on a fresh page')
  await summary.tap()
  await target(reset)
  await reset.tap()
  await confirm('Stock')
  assert.equal(await effect('stock').getAttribute('aria-pressed'),'true')
  assert.equal(await color('stock').getAttribute('aria-pressed'),'true')
  assert(await reset.isDisabled())
  assert.deepEqual(errors,[])
  console.log('Garage Nitro look: stock, all four shaped presets, independent color, car choice, normal paint reset, reload and Nitro reset at 320×568 / 896×414')
}finally{
  await browser?.close()
  await server.close()
}
