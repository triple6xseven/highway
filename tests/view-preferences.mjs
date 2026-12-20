import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

// Use real Views, buttons and draws. Synthetic pressure goes only into the
// budget sampler so test results don't depend on the host's actual FPS.
const root=fileURLToPath(new URL('../',import.meta.url))
const modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const cacheDir=fileURLToPath(new URL('../.local/view-preferences-vite/',import.meta.url))
const server=await createServer({root,cacheDir,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,fs:{allow:[root,modules]}}})
let browser
try{
  await server.listen()
  const [url]=server.resolvedUrls.local
  const origin=new URL(url).origin
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:{args:['--enable-unsafe-swiftshader',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,ws=>ws.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    Object.defineProperty(navigator,'standalone',{value:true})
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',muted:true,
      quality:'eco',view:'chase',smooth:true}))
  })
  const page=await context.newPage()
  page.setDefaultTimeout(45000)
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  const el=id=>page.locator('#'+id)
  const tap=id=>el(id).tap()
  const pressed=id=>el(id).getAttribute('aria-pressed')
  const ready=()=>page.waitForFunction(()=>window.highwayReport?.().draws>0)
  async function view(fromDrive=false){
    await tap(fromDrive?'pause':'settings')
    await tap('viewTab')
  }
  async function advanced(){
    if(await el('renderOptions').getAttribute('open')===null)await page.locator('#renderOptions summary').tap()
  }
  const cap=target=>page.locator('#renderControls [data-option="target"] button[data-value="'+target+'"]')
  const snap=()=>page.evaluate(()=>{
    const r=highwayReport()
    return {adaptive:r.adaptiveQuality,level:r.loadLevel,relief:r.relief,
      resolution:r.resolution,samples:r.samples,lightFx:r.lightFx,shadows:r.shadows,
      reflections:r.reflections,drawDistance:r.drawDistance,
      requested:r.requestedFps,active:r.targetFps}
  })
  const surface=({level,relief,resolution,samples,lightFx,shadows,reflections,drawDistance})=>
    ({level,relief,resolution,samples,lightFx,shadows,reflections,drawDistance})
  async function instrument(){
    await page.evaluate(async()=>{
      const {FrameBudget}=await import('/src/frame-budget.js')
      const {Pacer}=await import('/src/graphics.js')
      const sample=FrameBudget.prototype.sample,due=Pacer.prototype.due
      window.qualityFixture={pressure:false,draws:0,targets:new Set()}
      FrameBudget.prototype.sample=function(seconds,...args){
        return sample.call(this,qualityFixture.pressure ? .09 : 1/60,...args)
      }
      Pacer.prototype.due=function(now,hz){
        const allowed=due.call(this,now,hz)
        if(allowed)qualityFixture.draws++
        if(qualityFixture.pressure)qualityFixture.targets.add(hz)
        return allowed
      }
    })
  }
  async function drive(){
    await tap('downhill')
    await page.locator('#summits div button').filter({hasText:'Foxfire Steps'}).tap()
    await page.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().course?.name==='Foxfire Steps')
  }
  async function meter(mode){
    const meterChoice={off:'meterOff',number:'meter',detail:'meterCap'}
    for(const [name,id] of Object.entries(meterChoice))assert.equal(await pressed(id),String(name===mode))
  }
  const measured=()=>page.waitForFunction(()=>/^(?:<1|\d+) FPS$/.test(document.querySelector('#fps b').textContent))
  async function numeric(){
    await measured()
    assert(await el('fps').isVisible())
    assert.equal(await el('fps').getAttribute('data-mode'),'number')
    assert.equal(await el('fps').getAttribute('aria-live'),'off')
    assert(await page.locator('#fps small').isHidden())
    assert.equal(await page.locator('#fps small').textContent(),'')
    assert(await el('perfStats').isHidden())
  }
  async function pressureForDraws(n){
    // Count rendered callbacks independently of whether a lock causes the
    // budget sampler to be bypassed. The test does not assert wall-clock FPS.
    const expected=await page.evaluate(n=>{
      qualityFixture.pressure=true
      return qualityFixture.draws+n
    },n)
    await page.waitForFunction(t=>highwayReport().phase==='drive'&&qualityFixture.draws>=t,expected)
  }
  await page.goto(url)
  await ready()
  await instrument()
  assert(await el('fps').isHidden())
  assert(await el('perfStats').isHidden())
  await view()
  await meter('off')
  await advanced()
  assert.equal(await pressed('adaptiveQuality'),'true')
  assert.equal(await cap('auto').getAttribute('aria-pressed'),'true')
  assert.equal((await snap()).requested,'display')
  await tap('meter')
  await meter('number')
  assert.equal(await pressed('adaptiveQuality'),'true','The FPS HUD does not change automatic quality')
  await tap('adaptiveQuality')
  assert.equal(await pressed('adaptiveQuality'),'false')
  await meter('number')
  assert(await el('fps').isHidden(),'No FPS readout inside settings')
  await tap('close')

  await drive()
  await numeric()
  await page.waitForFunction(()=>highwayReport().adaptiveQuality===false)
  const defaultLocked=await snap()
  assert.deepEqual([defaultLocked.level,defaultLocked.relief,defaultLocked.requested,defaultLocked.active],[0,0,'display','display'])
  await view(true)
  await advanced()
  await cap('30').tap()
  await tap('meterCap')
  await meter('detail')
  assert.equal(await pressed('adaptiveQuality'),'false')
  await tap('resume')
  await measured()
  await page.waitForFunction(()=>highwayReport().targetFps===30)
  await page.waitForFunction(()=>!document.querySelector('#fps small').hidden&&document.querySelector('#fps small').textContent.includes('30 cap'))
  assert.equal(await el('fps').getAttribute('data-mode'),'detail')
  assert(await el('perfStats').isHidden())

  await view(true)
  await tap('telemetry')
  await tap('resume')
  await page.waitForFunction(()=>!document.querySelector('#perfStats').hidden&&document.querySelector('#perfStats').textContent.includes('CPU draw'))
  assert(await el('fps').isHidden(),'Detailed telemetry takes priority over an enabled FPS widget')
  await view(true)
  await meter('detail')
  await tap('telemetry')
  await tap('meter')
  await advanced()
  await cap('60').tap()
  await tap('resume')
  await numeric()
  await page.waitForFunction(()=>highwayReport().targetFps===60)
  assert.equal((await snap()).adaptive,false)
  await page.reload()
  await ready()
  await instrument()
  assert(await el('fps').isHidden())
  await page.setViewportSize({width:414,height:896})
  await view()
  await meter('number')
  await advanced()
  assert.equal(await pressed('adaptiveQuality'),'false','Lock survived a page reload')
  assert.equal(await cap('60').getAttribute('aria-pressed'),'true','Manual cap survived a page reload')
  assert.equal(await pressed('telemetry'),'false')
  await tap('close')
  await page.setViewportSize({width:896,height:414})
  await drive()
  await numeric()
  await page.waitForFunction(()=>highwayReport().targetFps===60)
  const before=await snap()
  assert.deepEqual([before.adaptive,before.level,before.relief,before.requested,before.active],[false,0,0,60,60])
  // A 90 ms synthetic budget sample would trigger emergency load shedding
  // with adaptation on. Give the lock substantially more than that exposure.
  await pressureForDraws(54)
  const locked=await snap()
  assert.deepEqual(locked,before,'Manual frame cap and render surface stay fixed under pressure')
  assert.deepEqual(await page.evaluate(()=>[...qualityFixture.targets]),[60],'Severe pressure must not replace the manual 60 FPS cap')
  await view(true)
  await advanced()
  await tap('adaptiveQuality')
  await meter('number')
  await tap('resume')
  await page.waitForFunction(()=>highwayReport().adaptiveQuality===true&&highwayReport().loadLevel>0)
  const adapting=await snap()
  assert(adapting.resolution[0]<locked.resolution[0],'The same synthetic pressure really does lower render resolution when unlocked')
  assert.equal(adapting.requested,60)
  assert([30,60].includes(adapting.active))
  await numeric()

  // Turning the meter off must not affect the graphics preference. Turning
  // the lock back on must restore the manual surface, not freeze the reduced one.
  await view(true)
  await tap('meterOff')
  await meter('off')
  await advanced()
  assert.equal(await pressed('adaptiveQuality'),'true')
  await tap('adaptiveQuality')
  await tap('resume')
  await page.waitForFunction(()=>highwayReport().adaptiveQuality===false&&highwayReport().loadLevel===0)
  assert.deepEqual(surface(await snap()),surface(before))
  assert(await el('fps').isHidden())
  assert(await el('perfStats').isHidden())
  assert.deepEqual(errors,[])
  console.log('View settings: full detailed telemetry, dedicated FPS number, persistence, manual 30/60 caps and graphics lock under matched synthetic pressure passed')
}finally{
  await browser?.close()
  await server.close()
}
