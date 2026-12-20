// npm run build, then node tests/hud-layout-menu.mjs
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
  const context=await browser.newContext({...phone,viewport:{width:320,height:568},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    Object.defineProperty(navigator,'standalone',{value:true})
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',quality:'eco',muted:true,view:'chase'}))
  })
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.setDefaultTimeout(45000)
  const el=id=>page.locator('#'+id),tap=id=>el(id).tap()
  const bar=page.getByRole('group',{name:'HUD layout editor'})
  const mode=bar.getByRole('combobox',{name:'HUD layer'})
  const cancel=bar.getByRole('button',{name:'Cancel',exact:true})
  const smaller=bar.getByRole('button',{name:'Decrease selected HUD item size by 10 percentage points'})
  const larger=bar.getByRole('button',{name:'Increase selected HUD item size by 10 percentage points'})
  const size=bar.getByLabel('Current size')
  const focused=()=>page.evaluate(()=>document.activeElement?.id)
  const phase=()=>page.evaluate(()=>highwayReport().phase)
  const actualLayer=layer=>page.waitForFunction(value=>window.observedHudLayer===value,layer)
  async function bounds(){
    const layout=await bar.evaluate(bar=>{
      const selector=bar.querySelector('select'),r=bar.getBoundingClientRect()
      const nodes=[selector,...Array.from(bar.querySelectorAll('button')).filter(b=>b.getClientRects().length)]
      return {box:[r.left,r.top,r.right,r.bottom],viewport:[innerWidth,innerHeight],
        children:nodes.map(n=>{
          const box=n.getBoundingClientRect()
          return {inside:box.left>=r.left-.5&&box.top>=r.top-.5&&box.right<=r.right+.5&&box.bottom<=r.bottom+.5,
            width:box.width,height:box.height,hit:document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)===n}
        })}
    })
    const [left,top,right,bottom]=layout.box,[w,h]=layout.viewport
    assert(left>=0&&top>=0&&right<=w&&bottom<=h,JSON.stringify(layout))
    assert(layout.children[0].height>=44,'Native selector has a phone-sized target')
    assert(layout.children.every(n=>n.inside&&n.width>0&&n.height>0&&n.hit),JSON.stringify(layout))
    return [w,h]
  }
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await page.evaluate(()=>document.getElementById('hud').addEventListener('hudlayoutlayer',({detail})=>{window.observedHudLayer=detail.layer}))
  await tap('settings')
  await tap('viewTab')
  assert.equal(await el('arrangeViewHud').getAttribute('aria-controls'),'layoutBar')
  await tap('arrangeViewHud')
  await mode.waitFor()
  await actualLayer('highway')
  assert.equal(await mode.inputValue(),'highway')
  assert.deepEqual(await mode.locator('option').evaluateAll(options=>options.map(option=>option.value).sort()),
    ['academy','city','city-light','city-pass','downhill','highway','online-city','online-city-pass','online-downhill','online-highway'].sort())
  assert.deepEqual(await bounds(),[320,568])
  await mode.selectOption('online-city-pass')
  await actualLayer('online-city-pass')
  assert.equal(await phase(),'settings','Previewing another layer must not start a ride')
  await cancel.tap()
  await bar.waitFor({state:'hidden'})
  assert.equal(await focused(),'arrangeViewHud')
  assert.equal(await el('viewTab').getAttribute('aria-selected'),'true')

  await page.setViewportSize({width:896,height:414})
  await tap('controlsTab')
  assert.equal(await el('arrangeTouch').getAttribute('aria-controls'),'layoutBar')
  await el('arrangeTouch').focus()
  await page.keyboard.press('Enter')
  await mode.waitFor()
  assert.equal(await focused(),'hudLayoutLayer','Keyboard activation moves focus into the editor')
  assert.equal(await mode.inputValue(),'highway','A canceled preview does not change the default ride layer')
  assert.deepEqual(await bounds(),[896,414])
  await page.keyboard.press('ArrowDown')
  assert.notEqual(await mode.inputValue(),'highway','Native keys change the selected layer')
  await actualLayer(await mode.inputValue())
  await page.keyboard.press('Tab')
  assert.equal(await focused(),'layoutSelection')
  await page.keyboard.press('Shift+Tab')
  assert.equal(await focused(),'hudLayoutLayer')
  await mode.selectOption('highway')
  await actualLayer('highway')
  // Put the 44px Pause button in a clear spot, away from the editor and
  // road controls, so collision guards do not decide the endpoint check.
  const pauseBox=await el('pause').boundingBox()
  assert(pauseBox,'Pause is available in this layer')
  await page.mouse.move(pauseBox.x+pauseBox.width/2,pauseBox.y+pauseBox.height/2)
  await page.mouse.down()
  await page.mouse.move(580,310,{steps:10})
  await page.mouse.up()
  assert.equal(await focused(),'hudLayoutLayer')
  assert.equal(await size.textContent(),'100%')
  assert(await smaller.isDisabled(),'A native 44px control cannot shrink below its touch target')
  for(const percent of [110,120,130,140,150]){
    await larger.tap()
    assert.equal(await size.textContent(),percent+'%')
  }
  assert(await larger.isDisabled(),'The maximum disables another increase')
  await smaller.tap()
  assert.equal(await size.textContent(),'140%')
  await page.keyboard.press('Escape')
  await bar.waitFor({state:'hidden'})
  assert.equal(await focused(),'arrangeTouch')
  assert.equal(await el('controlsTab').getAttribute('aria-selected'),'true')
  assert.equal(await phase(),'settings')
  await tap('close')

  await tap('downhill')
  await page.locator('#summits div button').filter({hasText:'Foxfire Steps'}).tap()
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().course?.name==='Foxfire Steps')
  await tap('pause')
  await tap('viewTab')
  await tap('arrangeViewHud')
  await mode.waitFor()
  await actualLayer('downhill')
  assert.equal(await mode.inputValue(),'downhill','Opening on a paused descent previews the current ride')
  await mode.selectOption('city-light')
  await actualLayer('city-light')
  assert.equal(await phase(),'pause')
  await cancel.tap()
  await tap('resume')
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().course?.name==='Foxfire Steps')
  assert.deepEqual(errors,[])
  console.log('HUD layout editor: View and Controls, 320×568 and 896×414, native keyboard, focus return, preview without starting/altering an actual Downhill ride')
}finally{
  await browser?.close()
  await server.close()
}
