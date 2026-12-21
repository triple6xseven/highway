import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {orbitTrack} from '../src/orbit-pass/track.js'

// npm run build && node tests/orbit-downhill-live.mjs
const root=process.argv.find(s=>s.startsWith('--root='))?.slice(7)??fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const hash='#ride/downhill/orbital-gauntlet'
const sessionChunk=/\/assets\/session-[\w-]+\.js$/
const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
let browser,serverClosed=false
async function closeServer(){
  if(serverClosed)return
  serverClosed=true
  await new Promise((ok,no)=>{
    server.httpServer.close(e=>e?no(e):ok())
    server.httpServer.closeAllConnections?.()
  })
}
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-webgl','--enable-unsafe-swiftshader',
    '--use-angle=swiftshader','--disable-dev-shm-usage','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const errors=[]
  async function setup(){
    const ctx=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
    await ctx.addInitScript(()=>{
      if(!localStorage.getItem('highway.afterglow.v1'))localStorage.setItem('highway.afterglow.v1',JSON.stringify({
        quickMode:'global',variant:0,quality:'eco',muted:true,control:'touch',passDirection:1,mountainPass:8,
        graphics:{adaptiveQuality:false,target:'30'}
      }))
    })
    const page=await ctx.newPage()
    page.setDefaultTimeout(45000)
    page.on('pageerror',err=>errors.push(err.message))
    const el=id=>page.locator('#'+id),tile=el('summits').locator('[data-course="orbit"]')
    const uphill=el('summits').locator('nav [data-side="-1"]'),overlay=page.getByRole('dialog',{name:'Orbital Gauntlet'})
    const ready=async link=>{await page.goto(link);await page.waitForFunction(()=>window.highwayReport?.().draws>0)}
    const phase=expected=>page.waitForFunction(wanted=>window.highwayReport?.().phase===wanted,expected)
    const stored=()=>page.evaluate(()=>{
      const {quickMode,passDirection,mountainPass,cityPark}=JSON.parse(localStorage.getItem('highway.afterglow.v1'))
      const city=Object.entries(localStorage).filter(([key])=>key.startsWith('highway.city.'))
      return {quickMode,passDirection,mountainPass,cityPark,city}
    })
    return {ctx,page,el,tile,uphill,overlay,ready,phase,stored}
  }
  await verifyStandalone()
  assert.deepEqual(errors,[])

  async function verifyStandalone(){
    const cold=await setup()
    let release
    const held=new Promise(resolve=>{release=resolve})
    let orbitRequests=0
    await cold.ctx.route('**/*',async r=>{
      const target=new URL(r.request().url())
      if(target.origin!==origin)return r.abort()
      if(sessionChunk.test(target.pathname)){
        orbitRequests++
        await held
      }
      return r.continue()
    })
    await cold.ctx.routeWebSocket('**/*',s=>s.close())
    await cold.ready(url+hash)
    const recorded=await cold.stored()
    await cold.phase('menu')
    assert.equal(orbitRequests,0,'The standalone route stays lazy at boot')
    assert.equal(await cold.el('downhill').locator('span').textContent(),'Orbital Gauntlet')
    await cold.el('downhill').tap()
    assert.match(await cold.tile.textContent(),/Platforming.*Solo.*Fixed route.*Shared/)
    assert(await cold.tile.evaluate(e=>document.activeElement===e),'The link focuses the Orbit card, without going straight to the course')
    await cold.phase('menu')
    assert.deepEqual(await cold.stored(),recorded,'Following the public link does not save rules or preferences')

    const requested=cold.page.waitForRequest(r=>sessionChunk.test(new URL(r.url()).pathname))
    await cold.tile.tap()
    await requested
    await cold.el('settings').tap()
    await cold.phase('settings')
    const loaded=cold.page.waitForResponse(r=>sessionChunk.test(new URL(r.url()).pathname)&&r.ok())
    release()
    await loaded
    await cold.phase('settings')
    assert.equal(await cold.overlay.count(),0,'The late import must not replace Settings')
    console.log('Late Orbit import ignored after switching to Settings.')
    await cold.el('close').tap()
    await cold.el('downhill').tap()
    await cold.uphill.tap()
    await cold.tile.tap()
    await cold.phase('orbit')
    const start=cold.overlay.getByRole('button',{name:'Start run',exact:true})
    assert(await start.isVisible())
    assert.equal(await cold.page.evaluate(()=>highwayReport().orbit.length),orbitTrack.finish)
    await start.tap()
    const pedal=cold.overlay.locator('[data-orbit-control="throttle"]')
    await pedal.waitFor({state:'visible'})
    const box=await pedal.boundingBox()
    assert(box)
    const touch=await cold.ctx.newCDPSession(cold.page)
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2,id:1}]})
    try{await cold.page.waitForFunction(()=>highwayReport().orbit?.s>6)}
    finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
    await cold.page.keyboard.press('Escape')
    await cold.phase('menu')
    assert.equal(await cold.uphill.getAttribute('aria-pressed'),'true','Returning restores the last selected picker direction')
    assert(await cold.tile.evaluate(e=>document.activeElement===e),'Escape restores focus to the Orbit card')
    assert.equal(await cold.overlay.count(),0,'The Orbit overlay cleans up on exit')
    await cold.tile.tap()
    await cold.phase('orbit')
    await cold.overlay.getByRole('button',{name:'Return to Downhill',exact:true}).tap()
    await cold.phase('menu')
    assert.equal(await cold.uphill.getAttribute('aria-pressed'),'true')
    assert.deepEqual(await cold.stored(),recorded,'Standalone play leaves the saved mountain, direction, network and City records unchanged')
    console.log('Touch drove the shared course; Escape and button returned to the untouched Uphill picker.')
    await cold.ctx.close()
  }

}finally{
  await browser?.close()
  await closeServer()
}
