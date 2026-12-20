// npm run build, then node tests/city-pass-journey.mjs [--dist=/path/to/dist] [--expect=<short id>]
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const flag=name=>process.argv.slice(2).find(a=>a.startsWith(name+'='))?.slice(name.length+1)
const dist=resolve(root,flag('--dist')??'dist')
const expected=flag('--expect')
const server=await preview({root,base:'/highway/',logLevel:'error',build:{outDir:dist},
  preview:{host:'127.0.0.1',port:0,open:false}})
let browser,page,releasePack
const visits=[]
try{
  const [url]=server.resolvedUrls.local
  // No origin outside loopback, including the radio's declarative preconnect.
  const args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:[...args,'--enable-gpu','--use-angle=d3d11']}:
    {args:[...args,'--enable-unsafe-swiftshader']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1})
  const origin=new URL(url).origin,pack=new URL('paces.hwg',url).href
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',socket=>socket.close())
  await context.addInitScript(()=>{
    // Browse as Solo with discovery disconnected. The first navigation
    // still lets the real worker populate its loopback cache.
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      quickMode:'solo',quality:'eco',muted:true,view:'chase',control:'touch',handling:'sport',weather:'clear',
      showLeader:true,leaderFocus:'both'
    }))
    // Fixture is a player who has explored these routes. The map, summit
    // selection, traffic, physics and pose changes are always real.
    if(!localStorage.getItem('highway.city.explore1'))localStorage.setItem('highway.city.explore1','ridge1|ridge2')
  })
  page=await context.newPage()
  const touch=await context.newCDPSession(page)
  const errors=[],packResponses=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('response',response=>{if(response.url()===pack)packResponses.push(response.fromServiceWorker())})
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const el=id=>page.locator('#'+id)
  const tap=id=>el(id).tap()
  const report=()=>page.evaluate(()=>highwayReport())
  const frames=n=>page.evaluate(n=>new Promise(resolve=>{
    const tick=()=>n--?requestAnimationFrame(tick):resolve()
    requestAnimationFrame(tick)
  }),n)
  const ready=()=>page.waitForFunction(()=>window.highwayReport?.().draws>0)
  async function city(){
    await tap('city')
    await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city&&!highwayReport().city.pass)
    assert.equal((await report()).course,null)
  }
  async function choose(name){
    await tap('cityStop')
    await tap('passView')
    await page.locator('#passList button').filter({hasText:name}).tap()
  }
  async function summit(name,index){
    await tap('passSummit')
    await page.waitForFunction(({name,index})=>{
      const r=highwayReport()
      return r.phase==='drive'&&r.city?.pass===name&&!r.city.map&&r.descent?.index===index&&r.descent?.direction===1
    },{name,index})
    await page.waitForFunction(()=> {
      const r=highwayReport()
      return r.passStream?.resident>0&&r.draws>0&&r.triangles>0&&!r.lost
    })
    const v=await report()
    assert.equal(v.course,null,'Summit must stay in the connected city pass, not standalone Downhill')
    assert(v.passStream.resident<=20,'Route retained too many mountain sections')
    assert(v.passStream.built>=v.passStream.resident)
    assert(v.city.climb>2460&&v.city.climb<2570,'Summit did not place the player near the expected start')
    assert.equal(v.view,'chase')
    assert(!v.openLAN)
    return v
  }
  async function pressGas(){
    const gas=el('gas')
    await gas.waitFor({state:'visible'})
    const {x,y,width,height}=await gas.boundingBox()
    const before=await report()
    const point={x:x+width/2,y:y+height/2}
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
    try{
      await page.waitForFunction(({climb,speed})=>{
        const r=highwayReport()
        return r.phase==='drive'&&r.city?.climb<climb-6&&r.speed>speed+.35
      },{climb:before.city.climb,speed:before.speed})
    }finally{
      await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    }
  }
  async function town(){
    await tap('cityStop')
    await tap('mapView')
    await tap('travelSpot')
    await page.waitForFunction(()=>{
      const r=highwayReport()
      return r.phase==='drive'&&!!r.city&&!r.city.pass&&!r.city.map
    })
    await el('descentChip').waitFor({state:'hidden'})
  }
  async function practice(){
    await page.waitForFunction(()=>/Time|Drift/.test(document.querySelector('#passGhost small')?.textContent??''))
  }

  await page.goto(url)
  await ready()
  if(expected)assert.equal(await page.evaluate(()=>highwayReport().build),expected)
  await page.waitForFunction(async()=>(await navigator.serviceWorker.getRegistration())?.active?.state==='activated')
  assert.equal(await page.evaluate(()=>navigator.serviceWorker.controller),null,'First load should be an uncontrolled client')
  // Only delay the page's actual practice-pack fetch. The worker has
  // already cached the production release. The stage must open and start
  // simulating before this optional work completes, even on a cold fetch.
  let packRequested=0
  const packGate=new Promise(resolve=>{releasePack=resolve})
  await page.route(pack,async r=>{packRequested++;await packGate;return r.continue()})
  await city()
  await choose('Foxfire Steps')
  const cold=await summit('Foxfire Steps',2)
  await pressGas()
  const live=await report()
  assert(live.ticks>cold.ticks,'Drive clock did not advance while the practice pack was held')
  assert.equal(packRequested,1,'Expected one deferred practice-pack fetch')
  assert.match(await el('passGhost small').textContent(),/Off/,'The pack must still be held when driving')
  visits.push({mode:'immediate pack deferred',name:cold.city.pass,stream:cold.passStream})

  releasePack()
  await practice()
  // Same summit in the same City instance should not reconstruct already
  // resident starting chunks. This is a work-count invariant, not a duration.
  await frames(24)
  const settled=await report()
  await tap('restartClimb')
  await page.waitForFunction(climb=>highwayReport().city.climb>climb+3,settled.city.climb)
  await frames(8)
  const retried=await report()
  assert.equal(retried.city.pass,'Foxfire Steps')
  assert.equal(retried.passStream.built,settled.passStream.built,'A warm Summit retry rebuilt its staging sections')
  assert.equal(retried.passStream.resident,settled.passStream.resident,'A warm Summit retry discarded its route')
  visits.push({mode:'warm retry',name:retried.city.pass,stream:retried.passStream})
  await town()
  packResponses.length=0
  await context.setOffline(true)
  const cached=await page.reload({waitUntil:'domcontentloaded'})
  assert(cached?.ok()&&cached.fromServiceWorker(),'Offline City must boot a cached release')
  await ready()
  assert(await page.evaluate(()=>!!navigator.serviceWorker.controller))
  if(expected)assert.equal(await page.evaluate(()=>highwayReport().build),expected)
  await city()
  await choose('Saffron Ridge')
  // Explicit idle lane: wait until the cached pack was read while still on
  // the chooser, then let idle work run. No FPS or millisecond CI threshold.
  await page.waitForFunction(url=>performance.getEntriesByName(url,'resource').length>0,pack)
  assert(packResponses.includes(true),'Offline practice pack was not served by the PWA')
  await page.evaluate(()=>new Promise(resolve=>requestIdleCallback(resolve,{timeout:1000})))
  await frames(6)
  assert((await report()).city.map,'Idle warm-up exited the chooser')
  const idle=await summit('Saffron Ridge',1)
  await pressGas()
  await practice()
  visits.push({mode:'offline cached and idle',name:idle.city.pass,stream:idle.passStream})
  await town()
  await choose('Saffron Ridge')
  const reentry=await summit('Saffron Ridge',1)
  assert(reentry.passStream.built>=idle.passStream.built)
  assert(reentry.passStream.resident<=20)
  await pressGas()
  visits.push({mode:'offline reentry',name:reentry.city.pass,stream:reentry.passStream})
  assert.deepEqual(errors,[])
  console.log('City Pass tap/drive, cold pack hold, warm retry and offline reentry passed',JSON.stringify(visits))
}catch(e){
  console.error('Completed City Pass checkpoints:',JSON.stringify(visits))
  if(page)console.error('At failure:',await page.evaluate(()=>{
    const r=window.highwayReport?.()
    return {phase:r?.phase,speed:r?.speed,pass:r?.city?.pass,climb:r?.city?.climb,
      timer:r?.descent,stream:r?.passStream,map:r?.city?.map,control:r?.control,
      ghost:document.querySelector('#passGhost small')?.textContent}
  }).catch(()=>null))
  throw e
}finally{
  releasePack?.()
  await browser?.close()
  await server.close()
}
