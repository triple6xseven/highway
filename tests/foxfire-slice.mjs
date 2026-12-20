import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import sharp from 'sharp'
import {createServer} from 'vite'

// Exercise the menu, actual fixed-step physics, render loop, downhill result and
// local PB on one offline mobile Chromium page. The input-only pilot does not
// set car pose, velocity, timer, standings or the finish; the accelerated clock
// makes this a functional test, not an FPS benchmark or a physical-phone test.
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await createServer({root,base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,open:false,hmr:false,watch:null}})
const shots=process.env.FOXFIRE_SHOTS
if(shots)await mkdir(shots,{recursive:true})
let browser,page
try{
  await server.listen()
  const [url]=server.resolvedUrls.local
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:{args:['--enable-unsafe-swiftshader']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  const errors=[],badLocal=[]
  await context.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',ws=>ws.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',view:'chase',quality:'eco',muted:true,
      handling:'sport',control:'thumb',keepThumb:false,variant:0,nick:'Slice Driver'}))
    const raf=requestAnimationFrame.bind(window)
    let last=-1,clock=0
    // Keep callbacks on the same display frame on the same timestamp.
    window.requestAnimationFrame=fn=>raf(stamp=>{
      if(stamp!==last){
        const fast=window.sliceTarget>0&&window.sliceMetres<window.sliceTarget
        clock+=fast?350:(last<0?stamp:Math.min(50,stamp-last))
        last=stamp
      }
      fn(clock)
    })
  })
  page=await context.newPage()
  page.setDefaultTimeout(45000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  page.on('response',r=>{if(r.url().startsWith(url)&&r.status()>=400)badLocal.push([r.status(),new URL(r.url()).pathname])})
  const state=()=>page.evaluate(()=>{
    const r=highwayReport()
    return {phase:r.phase,view:r.view,metres:Math.round(r.metres),section:r.course?.section,
      ticks:r.ticks,hits:r.hits,draws:r.draws,triangles:r.triangles,resolution:r.resolution,
      course:r.course?.name,direction:r.course?.direction,result:r.descent?.result}
  })
  const capture=async name=>{
    const report=await state()
    assert.equal(report.phase,'drive')
    assert(report.draws>0&&report.triangles>0&&report.resolution.every(n=>n>0),'Empty renderer counters')
    // A brightly coloured HUD must not let a blank WebGL canvas pass.
    const png=await page.locator('#canvas').screenshot({style:'#hud{display:none!important}'})
    const sampled=await sharp(png).resize(64,64,{fit:'fill'}).removeAlpha().png().toBuffer()
    const {channels}=await sharp(sampled).stats()
    assert(channels.some(ch=>ch.stdev>8),'Canvas at '+name+' lacks visible contrast')
    if(shots)await page.screenshot({path:join(shots,name+'.png')})
    console.log(name,JSON.stringify(report))
    return report
  }
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await page.locator('#downhill').tap()
  await page.locator('#summits nav button[data-side="1"]').tap()
  await page.locator('#summits div button').filter({hasText:'Foxfire Steps'}).tap()
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().course?.name==='Foxfire Steps')
  const gate=await capture('01-gate')
  assert.equal(gate.direction,1)
  assert.equal(gate.view,'chase')
  const stage=page.locator('#descentChip .stageTag')
  assert(await stage.isVisible())
  assert.match(await stage.innerText(),/Foxfire Steps/i)
  await page.keyboard.down('w')
  await page.waitForFunction(()=>highwayReport().metres>2&&highwayReport().speed>1)
  await page.keyboard.up('w')
  // Only steer and operate the pedals from here. Tick counting, physics,
  // pass gates, scoring and local persistence are unmodified.
  await page.evaluate(async()=>{
    const [{Drift},{followRoad}]=await Promise.all([import('/src/drift.js'),import('/tests/pilot.js')])
    const original=Drift.prototype.step
    Drift.prototype.step=function(dt,input){
      if(this.course&&this.pass?.started){
        input={...input,...followRoad(this,this.course.curvature,16)}
        window.sliceMetres=this.player.s
      }
      return original.call(this,dt,input)
    }
  })
  const until=async metres=>{
    await page.evaluate(m=>window.sliceTarget=m,metres)
    await page.waitForFunction(m=>highwayReport().metres>=m,metres,{timeout:120000})
  }
  await until(640)
  assert.equal((await capture('02-firefly-bridge')).section,'Firefly Bridge')
  assert.match(await stage.innerText(),/timed/i)
  await page.locator('#pause').tap()
  await page.locator('#cameraTab').tap()
  await page.locator('#camera [data-value=driver]').tap()
  await page.waitForFunction(()=>highwayReport().view==='driver')
  await page.locator('#resume').tap()
  await until(990)
  assert.equal((await capture('03-lantern-hollow-driver')).view,'driver')
  await page.setViewportSize({width:414,height:896})
  await page.waitForFunction(()=>innerHeight>innerWidth&&highwayReport().wheel?.rx>0)
  await until(1494)
  const portrait=await capture('04-portrait-driver')
  assert.equal(portrait.view,'driver')
  assert(portrait.resolution[1]>portrait.resolution[0],'Canvas did not rotate')
  await page.setViewportSize({width:896,height:414})
  await page.locator('#pause').tap()
  await page.locator('#cameraTab').tap()
  await page.locator('#camera [data-value=chase]').tap()
  await page.locator('#resume').tap()
  await until(2322)
  assert.equal((await capture('05-lower-shrine')).section,'Lower Shrine')
  await until(2400)
  await page.waitForFunction(()=>highwayReport().descent?.result?.valid)
  await page.waitForFunction(()=>document.querySelector('#descentChip')?.textContent.includes('First time'))
  assert.match(await stage.innerText(),/finish/i)
  const finish=await capture('06-finish')
  assert.equal(finish.result.index,2)
  assert.equal(finish.result.direction,1)
  assert.equal(finish.hits,0)
  assert(await page.evaluate(t=>Object.keys(localStorage).some(k=>k.startsWith('highway.descent2/')&&
    k.endsWith('/2')&&JSON.parse(localStorage[k]).time?.some(card=>card.time===t&&card.name==='Slice Driver')),finish.result.time),
    'The finish must write a Foxfire PB in this fresh offline session')
  assert.deepEqual(errors,[])
  assert.deepEqual(badLocal,[])
  console.log('PASS: offline Foxfire 2.4 km; valid local finish; chase + Driver; landscape + portrait; zero runtime/render or local asset errors.')
}catch(error){
  if(page)console.error('At failure:',await page.evaluate(()=>{const r=window.highwayReport?.();return [r?.phase,r?.metres,r?.view,r?.descent]}).catch(()=>null))
  throw error
}finally{
  await browser?.close()
  await server.close()
}
