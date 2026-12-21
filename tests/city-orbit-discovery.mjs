// Build and run with Playwright Chromium. Drive from beyond the gate's
// range using stock touch, not a discovery flag or teleport into the gate.
// --map starts elsewhere, covers independent solo launch/exit, actual map
// teleport, and the same subsequent physical discovery on the same City.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {elevation} from '../src/city/atlas.js'
import {climbs} from '../src/city/climbs.js'
import {orbitGate} from '../src/city/orbit-gate.js'

const root=fileURLToPath(new URL('../',import.meta.url))
const mapTravel=process.argv.includes('--map'),blind=process.argv.includes('--blind')
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
let browser
try{
  browser=await chromium.launch(process.platform==='win32'?{channel:'chromium'}:
    {executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  const legacy=climbs.slice(0,8).map(g=>g.id)
  const {x,z:gateZ,id,name}=orbitGate,z=gateZ+48
  const park={x,z,azimuth:0,altitude:elevation(x,z),spot:'orbital',ridge:0,climb:0}
  const boardRequests=[]
  await context.route('**/*',route=>{
    const u=new URL(route.request().url())
    if(u.pathname.includes('/records-v1/')&&u.pathname.includes(id))boardRequests.push(u.pathname)
    return u.origin===origin?route.continue():route.abort('blockedbyclient')
  })
  await context.routeWebSocket('**/*',socket=>socket.close())
  await context.addInitScript(({park,legacy,mapTravel})=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      view:'chase',control:'touch',handling:'sport',weather:'clear',cityPark:mapTravel?undefined:park,showLeader:false}))
    if(!localStorage.getItem('highway.city.explore1'))localStorage.setItem('highway.city.explore1',legacy.join('|'))
  },{park,legacy,mapTravel})
  const page=await context.newPage()
  const errors=[]
  page.setDefaultTimeout(75000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const el=id=>page.locator('#'+id),row=el('passList').locator('[data-pass="'+id+'"]')
  const pin=el('passPins').getByRole('button',{name,includeHidden:true})
  const open=async()=>{await el('cityStop').tap();await el('passView').tap();await row.tap()}
  async function launch(){
    await page.goto(url)
    await page.waitForFunction(()=>window.highwayReport?.().draws>0)
    await el('city').tap()
    await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  }
  await launch()
  if(!blind){
    await open()
    assert.equal(await el('passList').locator('button').count(),12)
    assert.equal(await row.locator('span').textContent(),name)
    assert.equal(await el('passAside').locator('.passHeading span').textContent(),'8 / 12')
    assert.match(await el('passAside').locator('strong').textContent(),/Helios Plaza.*West road/)
    assert.match(await el('orbitEntryHint').textContent(),/blue ring.*west.*Orbital Radar/i)
    assert(await pin.isVisible())
    assert(await pin.evaluate(node=>node.classList.contains('locked')))
    assert.equal(await el('passGuide').textContent(),'Guide')
    assert(await el('passGuide').isEnabled())
    assert(await el('passSummit').isVisible()&&await el('passSummit').isEnabled())
    assert(await el('passOrbitTeleport').isVisible()&&await el('passOrbitTeleport').isEnabled())
    assert(await el('passStandings').isHidden())
    if(mapTravel){
      const before=await page.evaluate(()=>highwayReport())
      assert.notEqual(before.city.spot,'orbital','Begin at the regular default City stop')
      for(const width of [667,568]){
        await page.setViewportSize({width,height:width===568?320:375})
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
        const clipped=await page.evaluate(()=>['passGuide','passOrbitTeleport','passSummit'].filter(id=>{
          const button=document.getElementById(id),r=button.getBoundingClientRect()
          return !button.contains(document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2))
        }))
        assert.deepEqual(clipped,[],width+'px landscape: all Orbital actions independently tappable')
      }
      await page.setViewportSize({width:896,height:414})
      await el('passSummit').tap()
      await page.waitForFunction(()=>highwayReport().phase==='orbit'&&highwayReport().orbit?.status==='ready')
      assert.equal(await page.evaluate(()=>localStorage.getItem('highway.city.orbit1')),null)
      await page.getByRole('button',{name:'Return to City',exact:true}).tap()
      await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
      const restored=await page.evaluate(()=>highwayReport())
      assert.deepEqual([restored.city.spot,restored.city.x,restored.city.z,restored.warps],
        [before.city.spot,before.city.x,before.city.z,before.warps],'Direct solo launch and exit must not warp the City')
      await open()
      await el('passOrbitTeleport').tap()
      await page.waitForFunction(warps=>{
        const r=highwayReport();return r.phase==='drive'&&r.city?.spot==='orbital'&&r.warps===warps+1
      },before.warps)
      const arrived=await page.evaluate(()=>highwayReport())
      assert.deepEqual([arrived.city.x,arrived.city.z,arrived.city.pass??null],[x,z,null])
      assert.equal(await page.evaluate(()=>localStorage.getItem('highway.city.orbit1')),null,'The map teleport is not discovery')
      assert.equal(await page.evaluate(()=>localStorage.getItem('highway.city.orbitClear1')),null,'Visiting or leaving is not a clear')
      await open()
    }
    await el('passGuide').tap()
    await page.waitForFunction(()=>document.querySelector('#spotHint b').textContent.includes('Orbital Gauntlet'))
    assert.match(await el('spotHint').textContent(),/west road.*blue ring/i)
    assert.equal(await page.evaluate(()=>localStorage.getItem('highway.city.orbit1')),null,'The guide is not discovery')
  }else assert(await el('cityMap').isHidden(),'Blind entrance check without using the map')
  if(process.env.ORBIT_APPROACH_SHOT)await page.screenshot({path:process.env.ORBIT_APPROACH_SHOT})
  const {x:left,y:top,width,height}=await el('gas').boundingBox()
  const touch=await context.newCDPSession(page)
  // Take the pose on the discovery write itself, not after Playwright
  // observes storage and dispatches TouchEnd while the car can still move.
  await page.evaluate(()=>{
    const write=Storage.prototype.setItem
    Storage.prototype.setItem=function(key,value){
      if(this===localStorage&&key==='highway.city.orbit1'&&value==='1'&&!window.__orbitFoundPose)
        window.__orbitFoundPose=highwayReport()
      return write.call(this,key,value)
    }
  })
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:left+width/2,y:top+height/2,id:1}]})
  let report
  try{report=await (await page.waitForFunction(()=>localStorage.getItem('highway.city.orbit1')==='1'&&window.__orbitFoundPose)).jsonValue()}
  finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  assert.equal(report.hits,0)
  assert(Math.abs(report.city.z-gateZ)<=orbitGate.radius+.5)
  assert(Math.abs(report.city.x-x)<=orbitGate.radius+.5)
  assert.equal(report.phase,'drive','Driving by the entrance discovers it, not an automatic warp or launch')
  await launch()
  await open()
  assert.equal(await row.locator('span').textContent(),name)
  assert.equal(await el('passAside').locator('.passHeading span').textContent(),'9 / 12')
  assert(await pin.isVisible())
  assert.equal(await el('passSummit').textContent(),'Enter orbit')
  assert(await el('passSummit').isEnabled())
  assert(await el('passStandings').isHidden())
  await el('passGuide').tap()
  await page.waitForFunction(()=>document.querySelector('#spotHint b').textContent.includes('Orbital Gauntlet'))
  assert(await el('spotHint').isVisible())
  await open()
  assert.equal(await el('passGuide').textContent(),'Clear guide')
  const stored=await page.evaluate(()=>localStorage.getItem('highway.city.explore1').split('|'))
  assert(legacy.every(pass=>stored.includes(pass)))
  assert(!stored.includes(id))
  await el('passSummit').tap()
  await page.waitForFunction(()=>highwayReport().phase==='orbit')
  assert(await page.getByRole('dialog',{name}).isVisible())
  assert.deepEqual(boardRequests,[])
  assert.deepEqual(errors,[])
  console.log('Orbital Gauntlet: '+(mapTravel?'solo entry returns to the parked City, explicit teleport does not unlock':blind?'no map needed':'locked pin and guide do not unlock')+
    '; 8/12 → 9/12 by City touch, no impact or warp; legacy save and unranked Solo launch verified.')
}finally{
  await browser?.close()
  await server.close()
}
