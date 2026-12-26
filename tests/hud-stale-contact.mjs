import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

// Use trusted touch events against the actual installed-style editor. The
// terminal loss is injected, not a claim about a browser-specific defect.
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
const origin=new URL(server.resolvedUrls.local[0]).origin
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({...devices['iPhone 11 Pro Max landscape'],deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await ctx.routeWebSocket('**/*',ws=>ws.close())
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',
      muted:true,view:'chase',control:'touch',backgroundMusic:false,handling:'sport',weather:'clear',
      graphics:{target:'30',adaptiveQuality:false}}))
    window.dropEditorTerminals=false
    for(const name of ['pointerup','pointercancel','lostpointercapture','touchend','touchcancel'])
      window.addEventListener(name,e=>{if(dropEditorTerminals)e.stopImmediatePropagation()},true)
  })
  const p=await ctx.newPage(),errors=[]
  p.setDefaultTimeout(45000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(origin+'/highway/')
  await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  const el=id=>p.locator('#'+id)
  await el('settings').tap()
  await el('viewTab').tap()
  await el('arrangeViewHud').tap()
  await el('layoutBar').waitFor({state:'visible'})
  const touch=await ctx.newCDPSession(p)
  const send=(type,...touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints})
  const center=async id=>el(id).evaluate(node=>{
    const r=node.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
    if(!node.contains(document.elementFromPoint(x,y)))throw Error(id+' not hit-testable')
    return {x,y,id:11}
  })
  const pause=await center('pause')
  await send('touchStart',pause)
  await p.waitForFunction(()=>document.querySelector('#pause').classList.contains('moving'))
  await p.evaluate(()=>{window.dropEditorTerminals=true})
  await send('touchEnd')
  await p.evaluate(()=>{window.dropEditorTerminals=false})
  assert(await el('pause').evaluate(n=>n.classList.contains('moving')),'injected missing terminal leaves the editor in drag state')
  const save=el('layoutBar').getByRole('button',{name:'Save',exact:true})
  const box=await save.boundingBox()
  await send('touchStart',{x:box.x+box.width/2,y:box.y+box.height/2,id:22})
  await send('touchEnd')
  // Native primary click or documented editor fallback may perform Save.
  await p.waitForFunction(()=>document.getElementById('layoutBar').hidden,undefined,{timeout:3500})
  assert(await el('hud').isHidden())
  assert.equal(await p.locator('#hud.editing,#hud .moving,.snapGuide:not([hidden])').count(),0)
  assert.deepEqual(errors,[])
  console.log('Fresh sole touch saved the editor after an abandoned real drag without requiring focus or rotation.')
}finally{await browser?.close();await server.close()}
