// Packaged game, real WebGL. No external stations/network.
import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
const server=await preview({base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({...devices['iPhone 11 Pro Max landscape'],deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await ctx.routeWebSocket(/^wss?:\/\//,r=>r.close())
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    if(localStorage.getItem('highway.afterglow.v1')===null)localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      graphics:{resolution:65,aa:'none',effects:'low',shadows:'off',adaptiveQuality:false,target:'30',experimental:{fisheyeOG:true,fisheyeStrength:16}}}))
  })
  const p=await ctx.newPage(),errors=[]
  p.setDefaultTimeout(50000)
  p.on('pageerror',e=>errors.push(String(e)))
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  const click=id=>p.locator('#'+id).click()
  const state=(phase,fish,tape)=>p.waitForFunction(([phase,fish,tape])=>{
    const q=window.highwayReport?.()
    return q?.phase===phase&&q.draws>0&&q.fisheyeActive===fish&&q.titleTapeActive===tape
  },[phase,fish,tape])
  await p.goto(url);await state('menu',0,false)
  const demo=p.locator('#menuVhs')
  assert.equal(await demo.getAttribute('aria-pressed'),'false')
  for(const [width,height] of [[896,414],[667,375],[568,320],[390,844],[320,568],[1280,720]]){
    await p.setViewportSize({width,height})
    const clear=await demo.evaluate(n=>{
      const r=n.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
      return r.left>=0&&r.top>=0&&r.right<=innerWidth+.01&&r.bottom<=innerHeight+.01&&n.contains(hit)
    })
    assert(clear,'VHS button reachable '+width+'×'+height)
  }
  await p.setViewportSize({width:896,height:414})
  await demo.click();await state('menu',0,true)
  await click('settings');await state('settings',0,true)
  await click('viewTab')
  const slider=p.locator('#fisheyeStrength')
  assert.equal(await slider.inputValue(),'1600')
  await slider.fill('-1600')
  assert.equal(await slider.inputValue(),'-1600')
  await p.keyboard.press('Escape');await state('menu',0,true)
  await click('arcade');await state('drive',-16,false)
  await click('pause');await click('viewTab');await click('fisheyeReset')
  assert.equal(await slider.inputValue(),'50')
  await click('resume');await state('drive',.5,false)
  await click('pause');await click('viewTab')
  await p.locator('[data-experimental=fisheye]').click()
  assert.equal(await p.locator('[data-experimental=fisheyeOG]').getAttribute('aria-pressed'),'false')
  assert.equal(await slider.isHidden(),true)
  const wide=p.locator('#fisheyeWideStrength')
  await wide.fill('100')
  await click('resume');await state('drive',1,false)
  assert.equal(await p.evaluate(()=>window.highwayReport().fisheyeMode),'wide')
  const wideFov=await p.evaluate(()=>window.highwayReport().cameraFov)
  if(process.env.OPTICS_SCREENSHOTS)await p.screenshot({path:process.env.OPTICS_SCREENSHOTS+'/wide-drive.png'})
  await click('pause');await click('viewTab');await p.locator('[data-experimental=fisheye]').click()
  await click('resume');await state('drive',0,false)
  const stockFov=await p.evaluate(()=>window.highwayReport().cameraFov)
  assert(wideFov>stockFov+20,JSON.stringify({wideFov,stockFov}))
  if(process.env.OPTICS_SCREENSHOTS)await p.screenshot({path:process.env.OPTICS_SCREENSHOTS+'/stock-drive.png'})
  console.log({wideFov,stockFov})
  await click('pause');await click('home')
  // Exit may require confirmation depending on current run.
  const exit=p.getByRole('button',{name:'Exit run',exact:true})
  const confirm=p.locator('dialog[open] button').filter({hasText:/exit|leave|confirm/i})
  if(await confirm.count()&&await confirm.first().isVisible())await confirm.first().click()
  await state('menu',0,true)
  await demo.click();await state('menu',0,false)
  await p.reload();await state('menu',0,false)
  assert.deepEqual(errors,[])
  console.log('Title VHS independent on/off, six viewport hit tests, title-backed settings and driving isolated, signed OG and wide strength, no GL/page errors.')
}finally{await browser?.close();await server.close()}
