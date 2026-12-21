// npm run build && node tests/city-map-route-focus.mjs
// Only the controller snapshots are mocked; use real City map entry and
// native button activation in the packaged interface.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:
    {executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    globalThis.routePad={pad:null,edge:null}
    Object.defineProperty(navigator,'getGamepads',{value:()=>{
      const {pad,edge}=routePad
      if(!pad)return []
      if(edge){
        // A single sampled press, not a held direction while the test
        // process waits for a browser round trip. A slow runner can
        // otherwise hit the game's legitimate 320 ms autorepeat.
        const pressed=!edge.sampled
        Object.assign(pad.buttons[edge.i],{pressed,value:Number(pressed)})
        if(pressed)edge.sampled=true
        else routePad.edge=null
      }
      return [pad]
    }})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      control:'touch',graphics:{target:'30',adaptiveQuality:false,resolution:60,effects:'low'}}))
  })
  const page=await context.newPage()
  const errors=[]
  page.setDefaultTimeout(75000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',message=>{
    if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push(message.text())
  })
  const el=id=>page.locator('#'+id),spot=id=>page.locator('#mapSites [data-spot="'+id+'"]')
  const focus=()=>page.evaluate(()=>{const a=document.activeElement;return a.dataset.spot??(a.id||a.tagName)})
  const controller=async i=>{
    await page.evaluate(i=>{routePad.edge={i,sampled:false}},i)
    await page.waitForFunction(()=>routePad.edge===null)
  }

  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await el('city').tap()
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  await el('cityStop').focus()
  await page.keyboard.press('Enter')
  assert.equal(await el('mapView').getAttribute('aria-pressed'),'true')
  await spot('roofs').focus()
  await spot('roofs').evaluate(node=>{window.initialRoofButton=node})
  await page.keyboard.press('Enter')
  assert.equal(await spot('roofs').getAttribute('aria-pressed'),'true')
  assert.match(await el('siteTip').textContent(),/three rooftops/i)
  const keyboard={after:await focus(),sameNode:await spot('roofs').evaluate(node=>node===window.initialRoofButton)}
  await page.keyboard.press('Tab')
  keyboard.next=await focus()

  await page.evaluate(()=>{
    routePad.pad={id:'Map test standard controller',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
  })
  await page.waitForFunction(()=>document.documentElement.classList.contains('gamepad'))
  await spot('glass').focus()
  await controller(0)
  assert.equal(await spot('glass').getAttribute('aria-pressed'),'true')
  const pad={after:await focus()}
  await page.evaluate(()=>{
    routePad.moves=[]
    document.getElementById('mapSites').addEventListener('focusin',event=>{
      routePad.moves.push(event.target.dataset.spot)
    })
  })
  await controller(15)
  pad.next=await focus()
  assert.deepEqual(await page.evaluate(()=>routePad.moves),['roofs'],'One D-pad pulse visits exactly one successor')
  await controller(14)
  pad.back=await focus()
  // Check an independent press after rotation as well. Focus and
  // activation must remain separate from the chosen destination.
  await page.setViewportSize({width:414,height:896})
  await spot('glass').focus()
  await controller(15)
  pad.tall=await focus()
  await page.evaluate(()=>{routePad.pad=null})
  await page.waitForFunction(()=>!document.documentElement.classList.contains('gamepad'))

  // At the compact size, a real touch can still select the full-size row.
  await page.setViewportSize({width:568,height:320})
  await spot('roofs').tap()
  // The press animation scales the painted button momentarily, but must
  // not change its 44 CSS px layout slot after a real tap.
  const touch={selected:await spot('roofs').getAttribute('aria-pressed'),height:await spot('roofs').evaluate(b=>b.offsetHeight)}
  console.log('City route focus',JSON.stringify({keyboard,pad,touch}))
  assert.deepEqual(keyboard,{after:'roofs',sameNode:true,next:'giant'})
  assert.deepEqual(pad,{after:'glass',next:'roofs',back:'glass',tall:'roofs'})
  assert.equal(touch.selected,'true')
  assert.ok(touch.height>=43.95)
  // The chosen route can still start and closes the same map modal.
  await el('travelSpot').tap()
  await page.waitForFunction(()=>highwayReport().city?.spot==='roofs'&&!highwayReport().city.map)
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  await server.close()
}
