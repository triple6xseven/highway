// npm run build, then node tests/thumb-anywhere.mjs
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [url]=server.resolvedUrls.local
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:{args:['--enable-unsafe-swiftshader']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  const origin=new URL(url).origin
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',socket=>socket.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',quality:'eco',muted:true,view:'chase',handling:'sport'}))
  })
  const page=await context.newPage()
  const touch=await context.newCDPSession(page),errors=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const tap=selector=>page.locator(selector).tap()
  const ready=()=>page.waitForFunction(()=>window.highwayReport?.().draws>0)
  async function settings(){
    await tap('#settings')
    await tap('#controlsTab')
    await tap('#controlDevices [aria-controls="touchControls"]')
    if(!await page.locator('#analogSettings').evaluate(e=>e.open))await tap('#analogSettings summary')
  }
  await page.goto(url)
  await ready()
  await settings()
  await tap('#controls [data-value="thumb"]')
  await tap('#anywherePad')
  assert.equal(await page.locator('#anywherePad').getAttribute('aria-pressed'),'true')
  assert.equal(await page.locator('#anyPad').getAttribute('aria-pressed'),'false')
  await tap('#close')
  await page.reload()
  await ready()
  await settings()
  assert.equal(await page.locator('#anywherePad').getAttribute('aria-pressed'),'true')
  assert.equal(await page.locator('#controls [data-value="thumb"]').getAttribute('aria-pressed'),'true')
  await tap('#close')
  await tap('#downhill')
  await page.locator('#summits div button').filter({hasText:'Foxfire Steps'}).tap()
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().course&&document.querySelector('#restartClimb')&&!document.querySelector('#restartClimb').hidden)
  const stick=page.locator('#stick'),guide=page.locator('#thumbGuide')
  assert(await stick.isHidden()&&await guide.isHidden(),'No pad is drawn before touching')
  const event=(type,points)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:points})
  async function centerAt(x,y){
    await stick.waitFor({state:'visible'})
    const b=await stick.boundingBox()
    assert(Math.abs(b.x+b.width/2-x)<1.5&&Math.abs(b.y+b.height/2-y)<1.5,'Pad stays anchored at the first contact')
  }
  const first={x:422,y:126,id:1}
  await page.waitForFunction(({x,y})=>document.elementFromPoint(x,y)?.id==='hud',first)
  await event('touchStart',[first])
  try{
    await centerAt(first.x,first.y)
    await event('touchMove',[{...first,x:first.x+35,y:first.y-43}])
    await centerAt(first.x,first.y)
    await page.waitForFunction(()=>Math.abs(highwayReport().steer)>.05)
    await event('touchStart',[{...first,x:first.x+35,y:first.y-43},{x:592,y:114,id:2}])
    await event('touchMove',[{...first,x:first.x+35,y:first.y-43},{x:653,y:114,id:2}])
    await centerAt(first.x,first.y)
    await page.waitForFunction(()=>Math.abs(highwayReport().lookYaw)>.02)
  }finally{await event('touchEnd',[])}
  await stick.waitFor({state:'hidden'})
  const second={x:670,y:280,id:3}
  await page.waitForFunction(({x,y})=>document.elementFromPoint(x,y)?.id==='hud',second)
  await event('touchStart',[second])
  try{
    await centerAt(second.x,second.y)
    await event('touchMove',[{...second,x:585,y:208}])
    await centerAt(second.x,second.y)
  }finally{await event('touchCancel',[])}
  await stick.waitFor({state:'hidden'})
  await tap('#pause')
  assert(await stick.isHidden())
  assert.deepEqual(errors,[])
  console.log('Verified Anywhere setting, persistence and anchored touch/second-finger look through a real Downhill entry')
}finally{
  await browser?.close()
  await server.close()
}
