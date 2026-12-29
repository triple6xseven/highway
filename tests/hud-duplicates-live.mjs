// Production HUD editor smoke, no physical iPhone claim.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{get:()=>false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    Object.defineProperty(navigator,'standalone',{value:true})
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      view:'chase',control:'touch',useMotion:false}))
  })
  const page=await context.newPage()
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(45000)
  const el=id=>page.locator('#'+id),tap=id=>el(id).tap()
  const toolbar=el('layoutBar'),label=el('layoutSelection')
  const box=id=>el(id).boundingBox()
  async function select(name){
    for(let i=0;i<42&&await label.textContent()!==name;i++)await label.tap()
    assert.equal(await label.textContent(),name)
  }
  async function open(){
    await tap('settings');await tap('viewTab');await tap('arrangeViewHud')
    await toolbar.waitFor()
  }
  async function reopened(){await tap('arrangeViewHud');await toolbar.waitFor()}
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')))
  await page.goto(url);await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await open();await select('Gas')
  const before=await box('gas')
  await tap('hudLayoutCopy')
  await el('gas--copy-1').waitFor()
  assert.equal(await label.textContent(),'Gas 2')
  const duplicate=await box('gas--copy-1')
  assert(Math.abs(before.width-duplicate.width)<.5&&Math.abs(before.height-duplicate.height)<.5,'same target dimensions')
  assert(Math.abs(before.x-duplicate.x)>before.width*.8||Math.abs(before.y-duplicate.y)>before.height*.8,'separate targets')
  assert.equal(await page.locator('#gas').count(),1)
  await toolbar.getByRole('button',{name:'Cancel',exact:true}).tap()
  assert.equal(await page.locator('[data-hud-action]').count(),0)
  assert.equal((await saved()).hudLayouts?.['shared-highway/touch-wide']?.['gas--copy-1'],undefined)
  await reopened()
  await select('Gas');await tap('hudLayoutCopy')
  const original=await box('gas'),copyBefore=await box('gas--copy-1')
  // Nudge only the selected alias; try all axes since free space depends
  // on the responsive layout and the user's authored controls.
  let moved=false
  for(const key of ['ArrowRight','ArrowLeft','ArrowUp','ArrowDown']){
    await page.keyboard.press('Shift+'+key)
    const b=await box('gas--copy-1')
    if(Math.hypot(copyBefore.x-b.x,copyBefore.y-b.y)>2){
      await select('Gas')
      const landed=await box('gas--copy-1')
      if(Math.hypot(copyBefore.x-landed.x,copyBefore.y-landed.y)>2){moved=true;break}
      await select('Gas 2')
    }
  }
  assert(moved,'independent copy was moved')
  assert.deepEqual(await box('gas'),original)
  await select('Brake');await tap('hudLayoutCopy')
  await el('brake--copy-1').waitFor()
  await toolbar.getByRole('button',{name:'Save',exact:true}).tap()
  const row=(await saved()).hudLayouts['shared-highway/touch-wide']
  assert(row['gas--copy-1']&&row['brake--copy-1'])
  await reopened()
  assert(await el('gas--copy-1').isVisible())
  await select('Gas 2');await tap('hudLayoutCopy')
  assert.equal(await el('gas--copy-1').count(),0)
  await toolbar.getByRole('button',{name:'Cancel',exact:true}).tap()
  await reopened()
  assert(await el('gas--copy-1').isVisible(),'cancel restores removed saved copy')
  await toolbar.getByRole('button',{name:'Reset',exact:true}).tap()
  assert.equal(await page.locator('[data-hud-action]').count(),0)
  await toolbar.getByRole('button',{name:'Save',exact:true}).tap()
  assert.deepEqual((await saved()).hudLayouts['shared-highway/touch-wide'],{})
  assert.deepEqual(errors,[])
  console.log('HUD_COPY_LIVE_PASS same original dimensions, independent identities, cancel, save, reopen, remove, reset')
}finally{
  await browser?.close()
  await new Promise(resolve=>server.httpServer.close(resolve))
}
