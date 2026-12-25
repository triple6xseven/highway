import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {fileURLToPath} from 'node:url'

// npm run build && node tests/unlimited-fps-live.mjs
// Verify the packaged controls, selected rate, saves and live telemetry without
// imposing synthetic display timing or promising hardware FPS. No external traffic.
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio']})
  for(const mobile of [false,true]){
    const context=await browser.newContext(mobile?{...devices['iPhone 11 Pro Max landscape'],deviceScaleFactor:1,serviceWorkers:'block'}:
      {viewport:{width:1280,height:720},serviceWorkers:'block'})
    const errors=[]
    try{
      await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
      await context.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,ws=>ws.close())
      await context.addInitScript(()=>{
        Object.defineProperty(navigator,'onLine',{value:false})
        Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
        const key='highway.afterglow.v1'
        if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',muted:true,
          music:false,effects:false,quality:'eco',view:'chase',smooth:true,graphics:{target:'120',adaptiveQuality:false}}))
      })
      const p=await context.newPage();p.setDefaultTimeout(75000)
      p.on('pageerror',e=>errors.push(e.message))
      const el=id=>p.locator('#'+id),click=id=>el(id).click(),cap=t=>p.locator('#renderControls [data-option="target"] button[data-value="'+t+'"]')
      async function view(fromDrive=false){
        await click(fromDrive?'pause':'settings');await click('viewTab')
        if(await el('renderOptions').getAttribute('open')===null)await p.locator('#renderOptions summary').click()
      }
      await p.goto(url);await p.waitForFunction(()=>window.highwayReport?.().draws>0)
      await view();assert.equal(await cap('120').getAttribute('aria-pressed'),'true')
      await cap('unlimited').click();assert.equal(await cap('unlimited').getAttribute('aria-pressed'),'true')
      assert.equal(await p.locator('#renderOptions summary b').textContent(),'Unlimited')
      for(const [w,h] of mobile?[[896,414],[568,320],[320,568]]:[[1280,720]]){
        await p.setViewportSize({width:w,height:h})
        await cap('unlimited').scrollIntoViewIfNeeded()
        const buttons=await cap('unlimited').evaluate(b=>[...b.parentElement.children].map(c=>{
          const box=c.getBoundingClientRect();return {text:c.textContent,width:box.width,overflow:c.scrollWidth>c.clientWidth+1}
        }))
        assert(buttons.every(b=>b.width>=28&&!b.overflow),JSON.stringify({w,h,buttons}))
      }
      if(mobile)await p.setViewportSize({width:896,height:414})
      await click('telemetry');await click('close')
      await click('downhill');await p.locator('#summits div button').filter({hasText:'Foxfire Steps'}).click()
      await p.waitForFunction(()=>{const r=highwayReport();return r.phase==='drive'&&r.targetFps==='display'&&r.callbackFps>0&&r.timingSamples>=12})
      const live=await p.evaluate(()=>{const r=highwayReport();return {fps:r.fps,callbacks:r.callbackFps,target:r.targetFps,requested:r.requestedFps,cap:r.adaptive30}})
      assert.equal(live.requested,'display');assert.equal(live.cap,false);assert(Math.abs(live.fps-live.callbacks)<.5,JSON.stringify(live))
      await p.waitForFunction(()=>document.querySelector('#perfStats').textContent.includes('callbacks'))
      await view(true);await cap('60').click();await click('resume');await p.waitForFunction(()=>highwayReport().targetFps===60)
      await view(true);await cap('unlimited').click();await click('resume');await p.waitForFunction(()=>highwayReport().targetFps==='display')
      await p.reload();await p.waitForFunction(()=>window.highwayReport?.().draws>0);await view()
      assert.equal(await cap('unlimited').getAttribute('aria-pressed'),'true')
      assert.deepEqual(errors,[])
      console.log(mobile?'mobile':'desktop',live,'saved and restored, real UI checked')
    }finally{await context.close()}
  }
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r))}
