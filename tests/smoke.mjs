import { chromium, webkit } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const url=process.argv[2]||'http://127.0.0.1:5183/'
const engine=process.argv[3]||'chromium'
const chrome=engine==='chromium'
const browser=chrome ? await chromium.launch(process.platform==='win32'?
  {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:{args:['--enable-unsafe-swiftshader']})
  :await webkit.launch()
const issues=[]
await mkdir('.local',{recursive:true})
const ctx=await browser.newContext({hasTouch:true,viewport:{width:414,height:896},deviceScaleFactor:2})
const page=await ctx.newPage()
page.setDefaultTimeout(16000)
page.on('pageerror',e=>{issues.push(e.message);console.log(e.message)})
page.on('console',m=>{if(m.type()==='error'){issues.push(m.text());console.log(m.text().slice(-800))}})
page.on('response',r=>{if(r.status()>=400)issues.push([r.status(),r.url()])})
const report=()=>page.evaluate(()=>highwayReport())
async function shot(name){
  const img=await page.screenshot({path:'.local/'+engine+'-'+name+'.png',scale:'css'})
  assert((await sharp(img).stats()).channels[0].stdev>12)
}
async function ready(){
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await page.evaluate(()=>document.fonts.ready)
}
const tap=id=>page.locator('#'+id).tap()
const waitState=s=>page.waitForFunction(state=>highwayReport().phase===state,s)
try{
  await page.goto(url)
  await ready()
  await shot('portrait')
  await page.setViewportSize({width:896,height:414})
  await page.waitForTimeout(330)
  await shot('landscape')
  await tap('settings')
  await shot('settings')
  await tap('close')
  await tap('start')
  await waitState('drive')
  await page.waitForFunction(()=>highwayReport().metres>40)
  await shot('chase')
  await tap('switchView')
  await page.waitForSelector('#dash:visible')
  await page.waitForFunction(()=>highwayReport().metres>102)
  await shot('cockpit')
  await tap('pause')
  await waitState('pause')
  const s=await report()
  await page.evaluate(()=>{
    for(let i=0;i<120;i++)document.querySelectorAll('#quality button')[i%3].click()
  })
  await page.waitForFunction(()=>highwayReport().resolution[0]===1792)
  await shot('paused')
  const before=await report()
  for(let i=0;i<4;i++){
    for(const [quality,pixels] of [['eco',896],['auto',1272],['high',1792]]){
      await page.locator('#quality [data-value='+quality+']').tap()
      await page.waitForFunction(px=>highwayReport().resolution[0]===px,pixels)
    }
  }
  const after=await report()
  assert.equal(after.metres,s.metres)
  for(const key of ['geometries','textures','shaders'])assert.equal(before[key],after[key],key)
  console.log('132 switches',engine,before,after)
  await page.locator('#quality [data-value=auto]').tap()
  await tap('resume')
  await waitState('drive')
  const arrow=await page.locator('#left').boundingBox()
  await page.mouse.move(arrow.x+arrow.width/2,arrow.y+arrow.height/2)
  await page.mouse.down()
  await page.waitForFunction(()=>highwayReport().steer<-.5)
  await shot('turn')
  await waitState('results')
  await page.mouse.up()
  assert.equal(await page.locator('#standings div').count(),4)
  await shot('results')
  await tap('retry')
  await waitState('drive')
  await tap('pause')
  await tap('home')
  await waitState('menu')
  await page.evaluate(()=>{
    class MockSensor { static requestPermission(){return Promise.resolve('denied')} }
    Object.defineProperty(window,'DeviceOrientationEvent',{value:MockSensor,configurable:true})
  })
  await tap('steering')
  assert.equal((await report()).motion,false)
  await page.evaluate(()=>{window.DeviceOrientationEvent.requestPermission=()=>Promise.resolve('granted')})
  await tap('steering')
  assert.equal((await report()).motion,true)
  await tap('start')
  await waitState('drive')
  await page.evaluate(()=>{
    const send=(b,g)=>window.dispatchEvent(Object.assign(new Event('deviceorientation'),{beta:b,gamma:g}))
    send(0,0)
    const a=screen.orientation?.angle??window.orientation??0
    send(Math.sin(a*Math.PI/180)*18,Math.cos(a*Math.PI/180)*18)
  })
  await page.waitForFunction(()=>highwayReport().steer>.15)
  await tap('pause')
  await tap('home')
  await page.setViewportSize({width:1440,height:810})
  await page.waitForTimeout(440)
  await shot('desktop')
  await page.keyboard.press('Enter')
  await waitState('drive')
  await page.keyboard.down('w')
  await page.waitForFunction(()=>highwayReport().flow>.06)
  await page.keyboard.up('w')
  await page.keyboard.press('c')
  await page.waitForFunction(()=>highwayReport().view==='chase')
  await shot('flow')
  await page.keyboard.press('Escape')
  await waitState('pause')
  await tap('home')
  if(chrome){
    const support=await page.evaluate(()=>{
      const gl=document.querySelector('#canvas').getContext('webgl2')
      const ext=gl.getExtension('WEBGL_lose_context')
      if(!ext)return false
      ext.loseContext()
      setTimeout(()=>ext.restoreContext(),500)
      return true
    })
    if(support){
      await page.waitForFunction(()=>highwayReport().lost)
      await page.waitForFunction(()=>!highwayReport().lost&&highwayReport().draws>0)
      await page.waitForTimeout(400)
      await shot('restored')
    }
  }
  if(await page.evaluate(()=>'serviceWorker' in navigator)){
    await page.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.active)
    await ctx.setOffline(true)
    await page.reload({waitUntil:'domcontentloaded'})
    await ready()
    assert(!/^0 m/.test(await page.locator('#best').innerText()))
    await tap('start')
    await page.waitForFunction(()=>highwayReport().metres>2)
    console.log('Offline restart OK')
  }
  assert.deepEqual(issues,[])
  console.log(engine,'passed',url)
} finally { await browser.close() }
