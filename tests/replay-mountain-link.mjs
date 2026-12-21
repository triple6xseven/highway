import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

// npm run build && node tests/replay-mountain-link.mjs
const root=process.env.REPLAY_LINK_BASE??fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
const url=server.resolvedUrls.local[0],origin=new URL(url).origin
const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const errors=[]
  async function fresh(){
    const ctx=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
    await ctx.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,s=>s.close())
    await ctx.addInitScript(()=>{
      Object.defineProperty(navigator,'onLine',{value:false})
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{
        if(window.deferClipboard)await new Promise(resolve=>{window.finishClipboard=resolve})
        window.routeOnClipboard=text
      }}})
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
        control:'touch',weather:'clear',passDirection:1,mountainPass:0,showLeader:false}))
    })
    const page=await ctx.newPage()
    page.setDefaultTimeout(75000)
    page.on('pageerror',err=>errors.push(err.message))
    const tap=id=>page.locator('#'+id).tap()
    const ready=async link=>{await page.goto(link);await page.waitForFunction(()=>window.highwayReport?.().draws>0)}
    const uphill=page.locator('#summits nav button[data-side="-1"]')
    const tile=page.locator('#summits div button').filter({hasText:'Kestrel Shelf'})
    const entered=()=>page.waitForFunction(()=>highwayReport().phase==='drive'&&
      highwayReport().course?.name==='Kestrel Shelf'&&highwayReport().course?.direction===-1)
    return {ctx,page,tap,ready,uphill,tile,entered}
  }
  const sender=await fresh()
  await sender.ready(url)
  await sender.tap('downhill')
  await sender.uphill.tap()
  await sender.tile.tap()
  await sender.entered()
  const pedal=await sender.page.locator('#gas').boundingBox()
  assert(pedal)
  const touch=await sender.ctx.newCDPSession(sender.page)
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pedal.x+pedal.width/2,y:pedal.y+pedal.height/2,id:1}]})
  try{await sender.page.waitForFunction(()=>highwayReport().replay.seconds>.55&&highwayReport().metres>2)}
  finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  await sender.tap('pause')
  await sender.tap('watchoptions')
  await sender.page.locator('#filmExport').focus()
  await sender.page.keyboard.press('Space')
  assert.equal(await sender.page.locator('#filmExport').getAttribute('aria-expanded'),'true',
    'Space on the focused Export button must activate it, not start playback')
  await sender.page.evaluate(()=>{window.deferClipboard=true})
  await sender.tap('filmLink')
  await sender.page.waitForFunction(()=>typeof window.finishClipboard==='function')
  await sender.page.locator('#filmExit').focus()
  await sender.page.keyboard.press('Space')
  assert.equal(await sender.page.locator('#cinema').isVisible(),false)
  await sender.tap('watchoptions')
  assert.equal(await sender.page.locator('#filmPlay').evaluate(el=>document.activeElement===el),true)
  await sender.page.keyboard.press('Space')
  assert.equal(await sender.page.locator('#filmPlay').getAttribute('aria-label'),'Play replay')
  await sender.page.keyboard.press('Space')
  assert.equal(await sender.page.locator('#filmPlay').getAttribute('aria-label'),'Pause replay')
  await sender.tap('filmExport')
  const hint=await sender.page.locator('#filmStatus').textContent()
  await sender.page.evaluate(()=>{window.deferClipboard=false;window.finishClipboard()})
  await sender.page.waitForFunction(()=>window.routeOnClipboard)
  assert.equal(await sender.page.locator('#filmStatus').textContent(),hint,'a closed replay cannot overwrite the next export status')
  await sender.tap('filmLink')
  await sender.page.waitForFunction(()=>document.querySelector('#filmStatus').textContent.startsWith('Route link copied'))
  // Hidden controls must not prevent the next dialog from focusing Play.
  await sender.page.keyboard.press('Escape')
  await sender.page.keyboard.press('h')
  assert.equal(await sender.page.locator('#filmPlay').isVisible(),false)
  await sender.page.keyboard.press('Escape')
  await sender.tap('watchoptions')
  assert.equal(await sender.page.locator('#filmPlay').evaluate(el=>document.activeElement===el),true)
  const href=await sender.page.evaluate(()=>routeOnClipboard)
  console.log('Copied',new URL(href).hash)
  assert.equal(new URL(href).hash,'#ride/downhill/ridge9/uphill')
  await sender.ctx.close()

  const receiver=await fresh()
  await receiver.ready(href)
  const prefs=()=>receiver.page.evaluate(()=>localStorage.getItem('highway.afterglow.v1'))
  const recorded=await prefs()
  const arrive=await receiver.page.locator('#downhill span').textContent()
  assert.match(arrive,/Kestrel Shelf.*↑/)
  assert.equal(await receiver.page.evaluate(()=>highwayReport().phase),'menu')
  await receiver.tap('downhill')
  assert.equal(await receiver.uphill.getAttribute('aria-pressed'),'true')
  assert.equal(await receiver.tile.evaluate(e=>document.activeElement===e),true)
  assert.match(await receiver.tile.textContent(),/Shared/)
  assert.equal(await receiver.page.evaluate(()=>highwayReport().phase),'menu')
  assert.equal(await prefs(),recorded,'Opening a shared link must not save its route or direction')
  await receiver.tile.tap()
  await receiver.entered()
  console.log('Opened a highlighted Kestrel Shelf uphill practice without auto-launch or settings writes.')
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  await new Promise((ok,no)=>server.httpServer.close(e=>e?no(e):ok()))
}
