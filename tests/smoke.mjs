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
const ctx=await browser.newContext({hasTouch:true,viewport:{width:414,height:896},deviceScaleFactor:3})
// Count explicit releases as well as Three's high-level scene statistics.
// WeakSets prevent our instrumentation from keeping graphics resources alive.
await ctx.addInitScript(()=>{
  const gl=WebGL2RenderingContext.prototype
  const counts=window.glCounts={}
  for(const kind of ['Framebuffer','Renderbuffer','Texture','Buffer']){
    const objects=new WeakSet()
    const create=gl['create'+kind], release=gl['delete'+kind]
    counts[kind]=0
    gl['create'+kind]=function(...args){
      const o=create.call(this,...args)
      if(o){objects.add(o);counts[kind]++}
      return o
    }
    gl['delete'+kind]=function(o){
      if(objects.delete(o))counts[kind]--
      return release.call(this,o)
    }
  }
})
const page=await ctx.newPage()
page.setDefaultTimeout(30000)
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
  assert.equal((await report()).control,'touch')
  await tap('rideType [data-net="solo"]')
  await tap('settings')
  await tap('handlingMode [data-value=classic]')
  await tap('controls [data-value=thumb]')
  assert.equal((await report()).control,'thumb')
  await tap('close')
  await tap('openGarage')
  await tap('next')
  await page.locator('#paints button').nth(3).tap()
  await page.locator('#wheels button').nth(1).tap()
  await tap('stripes')
  await tap('next')
  assert.equal((await report()).variant,2)
  await tap('prev')
  const tune={paint:3,rim:1,stripe:true}
  assert.deepEqual((await report()).tune,tune)
  await shot('garage')
  await tap('select')
  await tap('settings')
  await tap('route')
  await tap('close')
  assert.equal((await report()).wet,1)
  await page.setViewportSize({width:896,height:414})
  await page.waitForTimeout(330)
  await shot('deep')
  await tap('events')
  await tap('start')
  await waitState('drive')
  const boostButton=await page.locator('#nitro').boundingBox()
  const boostX=boostButton.x+boostButton.width/2,boostY=boostButton.y+boostButton.height/2
  await page.mouse.move(boostX,boostY)
  await page.mouse.down()
  await page.mouse.move(boostX,boostY-72)
  await page.waitForFunction(()=>highwayReport().nitro>.5 && highwayReport().metres>60)
  await page.waitForFunction(()=>highwayReport().air>1)
  await shot('jump')
  await page.mouse.move(boostX+45,boostY-72)
  await page.waitForFunction(()=>highwayReport().x>.3 && highwayReport().jumps>0)
  await page.mouse.up()
  await tap('pause')
  await tap('home')
  await waitState('menu')
  await tap('settings')
  await tap('route')
  await tap('close')
  assert.equal((await report()).world,'Moonfall')
  await page.waitForTimeout(320)
  await shot('moon')
  await tap('settings')
  await tap('route')
  await tap('close')
  assert.equal((await report()).wet,0)
  await shot('landscape')
  await tap('events')
  await tap('drift')
  await waitState('drive')
  assert((await report()).drift)
  await page.waitForFunction(()=>highwayReport().metres>51)
  await page.mouse.move(655,260)
  await page.mouse.down()
  await page.mouse.move(710,311)
  await page.waitForFunction(()=>highwayReport().slip>.25)
  await page.mouse.move(710,224)
  await page.waitForFunction(()=>highwayReport().score>0)
  await shot('slide')
  await page.waitForFunction(()=>highwayReport().hits>0)
  await page.mouse.up()
  assert.equal((await report()).phase,'drive')
  await tap('pause')
  await tap('restart')
  await waitState('drive')
  assert.equal((await report()).hits,0)
  await tap('pause')
  await tap('home')
  await waitState('menu')
  await tap('online')
  await waitState('room')
  await shot('room')
  await tap('quitOnline')
  await waitState('menu')
  await tap('settings')
  await shot('settings')
  await tap('close')
  await tap('events')
  await tap('start')
  await waitState('drive')
  await page.waitForFunction(()=>highwayReport().metres>40)
  await shot('chase')
  await tap('switchView')
  await page.waitForSelector('#dash:visible')
  await page.waitForFunction(()=>highwayReport().metres>150)
  await shot('cockpit')
  await tap('pause')
  await waitState('pause')
  const s=await report()
  await tap('viewTab')
  await page.evaluate(()=>{
    for(let i=0;i<120;i++)document.querySelectorAll('#quality button')[i%4].click()
  })
  await page.waitForFunction(()=>highwayReport().resolution[0]===2688)
  await shot('paused')
  const before=await report()
  const resources=await page.evaluate(()=>glCounts)
  assert.ok(resources.Framebuffer>0 && resources.Texture>0)
  assert.equal(before.resolution[1],1242)
  for(let i=0;i<3;i++){
    for(const [quality,pixels] of [['eco',986],['auto',1882],['high',2079],['ultra',2688]]){
      await page.locator('#quality [data-value='+quality+']').tap()
      await page.waitForFunction(px=>highwayReport().resolution[0]===px,pixels)
    }
  }
  const after=await report()
  assert.equal(after.metres,s.metres)
  for(const key of ['geometries','textures','shaders'])assert.equal(before[key],after[key],key)
  assert.deepEqual(await page.evaluate(()=>glCounts),resources)
  console.log('132 switches',engine,before.resolution,before.samples,'samples, stable GL resources',resources)
  await page.locator('#quality [data-value=auto]').tap()
  await tap('driveTab')
  await page.locator('#controls [data-value=touch]').tap()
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
  await page.locator('#controls [data-value=thumb]').tap()
  await tap('home')
  await waitState('menu')
  await page.evaluate(()=>{
    class MockSensor { static requestPermission(){return Promise.resolve('denied')} }
    Object.defineProperty(window,'DeviceOrientationEvent',{value:MockSensor,configurable:true})
  })
  await tap('settings')
  await tap('controls [data-value=motion]')
  await tap('close')
  assert.equal((await report()).motion,false)
  await page.evaluate(()=>{window.DeviceOrientationEvent.requestPermission=()=>Promise.resolve('granted')})
  await tap('settings')
  await tap('controls [data-value=motion]')
  await tap('close')
  assert.equal((await report()).motion,true)
  await tap('events')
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
    assert.equal((await report()).variant,1)
    assert.deepEqual((await report()).tune,tune)
    assert(!/^0 m/.test(await page.locator('#best').innerText()))
    await tap('events')
    await tap('start')
    await page.waitForFunction(()=>highwayReport().metres>2)
    console.log('Offline restart OK')
  }
  assert.deepEqual(issues,[])
  console.log(engine,'passed',url)
} finally { await browser.close() }
