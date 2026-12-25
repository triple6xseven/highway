// Build and run with Playwright Chromium. Drive from beyond the gate's
// range using stock touch, not a discovery flag or teleport into the gate.
// --map starts elsewhere, covers a real standalone descent, Pause → Menu
// → City parking, optional teleport, and subsequent physical discovery.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {elevation} from '../src/city/atlas.js'
import {climbs} from '../src/city/climbs.js'
import {orbitArrival,orbitGate,orbitalDescentIndex} from '../src/city/orbit-gate.js'
import {mountainRoute} from '../src/mountain-contract.js'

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
  const {x,z:gateZ,id,name}=orbitGate,z=orbitArrival.z
  const courseId=mountainRoute(orbitalDescentIndex).id
  const park={x,z,azimuth:0,altitude:elevation(x,z),spot:'orbital',ridge:0,climb:0}
  const boardRequests=[]
  await context.route('**/*',route=>{
    const u=new URL(route.request().url())
    if(u.pathname.includes('/records-v1/')&&(u.pathname.includes(id)||u.pathname.includes(courseId)||
      u.pathname.split('/').includes(String(orbitalDescentIndex))))boardRequests.push(u.pathname)
    return u.origin===origin?route.continue():route.abort('blockedbyclient')
  })
  await context.routeWebSocket('**/*',socket=>socket.close())
  await context.addInitScript(({park,legacy,mapTravel})=>{
    // Measure real route motion, discovery and manual Pause/Menu with a
    // healthy delivered-frame clock. Software WebGL throughput and the
    // separate auto-pause policy are deliberately tested elsewhere.
    const realFrame=requestAnimationFrame.bind(window)
    let stamp,now=performance.now()
    window.requestAnimationFrame=callback=>realFrame(t=>{
      if(stamp!==t){stamp=t;now+=1000/60}
      callback(now)
    })
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    if(!localStorage.getItem('highway.afterglow.v1'))localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      view:'chase',control:'touch',handling:'sport',weather:'clear',cityPark:mapTravel?undefined:park,showLeader:false,
      passDirection:-1,mountainPass:8,graphics:{adaptiveQuality:false,target:'30'}}))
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
  const report=()=>page.evaluate(()=>highwayReport())
  const storedPrefs=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')))
  const discovery=()=>page.evaluate(()=>[localStorage.getItem('highway.city.orbit1'),localStorage.getItem('highway.city.orbitClear1')])
  async function city(){
    await el('city').tap()
    await page.waitForFunction(()=>{const r=highwayReport();return r.phase==='drive'&&!!r.city&&r.cityResident>0&&!r.lost})
  }
  async function launch(){
    await page.goto(url)
    await page.waitForFunction(()=>window.highwayReport?.().draws>0)
    await city()
  }
  async function startOrbital(){
    await el('passSummit').tap()
    await page.waitForFunction(({index,name})=>{
      const r=highwayReport()
      return r.phase==='drive'&&r.course?.id==='touge'&&r.course.name===name&&!r.city&&r.descent?.index===index&&
        r.course.direction===1&&r.course.event==='practice'&&r.passStream?.resident>0&&!r.lost
    },{index:orbitalDescentIndex,name})
    const r=await report()
    assert(!r.openLAN&&!r.duel&&r.drivers===1,'The City launch is ordinary standalone Solo practice')
    assert(await el('cityMap').isHidden())
    return r
  }
  const parking=r=>[r.city.spot,r.city.x,r.city.z,r.city.pass??null]
  let mapReceipt

  await launch()
  if(!blind){
    await open()
    assert.equal(await el('passList').locator('button').count(),13)
    assert.equal(await row.locator('span').textContent(),name)
    assert.equal(await el('passAside').locator('.passHeading span').textContent(),'8 / 13')
    assert.match(await el('passAside').locator('strong').textContent(),/Helios Plaza.*West road/)
    assert.match(await el('orbitEntryHint').textContent(),/Solo practice.*No discovery required/i)
    assert(await pin.isVisible())
    assert(!(await pin.evaluate(node=>node.classList.contains('locked'))),'Optional landmark discovery does not lock the course')
    assert.equal(await el('passGuide').textContent(),'Guide')
    assert(await el('passGuide').isEnabled())
    assert(await el('passSummit').isVisible()&&await el('passSummit').isEnabled())
    assert(await el('passOrbitTeleport').isVisible()&&await el('passOrbitTeleport').isEnabled())
    assert(await el('passStandings').isHidden())
    if(mapTravel){
      console.error('Orbital City acceptance: direct map descent')
      assert.deepEqual(await discovery(),[null,null])
      for(const width of [667,568]){
        await page.setViewportSize({width,height:width===568?320:375})
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
        const clipped=await page.evaluate(()=>['passGuide','passOrbitTeleport','passSummit'].filter(id=>{
          const button=document.getElementById(id),r=button.getBoundingClientRect()
          return !button.contains(document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2))
        }))
        assert.deepEqual(clipped,[],width+'px landscape: all Orbital actions independently tappable')
      }
      // Tap the small-screen action itself. The saved pose is distant from
      // Helios Plaza so a mistaken teleport cannot masquerade as a return.
      const before=await report()
      assert.notEqual(before.city.spot,'orbital','Begin at the regular default City stop')
      const start=await startOrbital()
      assert.deepEqual(await discovery(),[null,null])
      const prefs=await storedPrefs()
      assert.deepEqual([prefs.cityPark.spot,prefs.cityPark.x,prefs.cityPark.z],parking(before).slice(0,3))
      assert.deepEqual([prefs.quickMode,prefs.passDirection,prefs.mountainPass],['solo',-1,8],
        'A City map launch must not replace the standalone menu selection')
      await page.keyboard.down('ArrowUp')
      try{await page.waitForFunction(m=>highwayReport().metres>m+12,start.metres)}
      finally{await page.keyboard.up('ArrowUp')}
      const driven=await report()
      assert(driven.physics.speed>1&&driven.hits===0,'Drive the real descent before leaving')
      console.error('Orbital City acceptance: resume City parking through Menu')
      await el('pause').tap()
      await page.waitForFunction(()=>highwayReport().phase==='pause')
      assert.equal(await el('home').textContent(),'Menu')
      await el('home').tap()
      await page.waitForFunction(()=>highwayReport().phase==='menu')
      await city()
      const restored=await report()
      assert.deepEqual(parking(restored),parking(before),'Normal Menu → City re-entry must resume the stored City pose')
      assert.deepEqual(await discovery(),[null,null],'A direct descent ride does not discover the City landmark')
      await page.setViewportSize({width:896,height:414})
      await open()
      console.error('Orbital City acceptance: optional blue ring teleport')
      await el('passOrbitTeleport').tap()
      await page.waitForFunction(warps=>{
        const r=highwayReport();return r.phase==='drive'&&r.city?.spot==='orbital'&&!r.city.map&&r.warps===warps+1
      },restored.warps)
      const arrived=await report()
      assert.deepEqual([arrived.city.x,arrived.city.z,arrived.city.pass??null],[x,z,null])
      assert(arrived.physics.speed<.08&&!arrived.city.reverse)
      assert.deepEqual(await discovery(),[null,null],'The map teleport is not discovery or a clear')
      mapReceipt={course:start.course,advanced:driven.metres-start.metres,park:parking(before),returned:parking(restored),teleport:parking(arrived)}
      await open()
    }
    await el('passGuide').tap()
    await page.waitForFunction(()=>document.querySelector('#spotHint b').textContent.includes('Orbital Descent'))
    assert.match(await el('spotHint').textContent(),/west road.*blue ring/i)
    assert.equal(await page.evaluate(()=>localStorage.getItem('highway.city.orbit1')),null,'The guide is not discovery')
  }else assert(await el('cityMap').isHidden(),'Blind entrance check without using the map')
  console.error('Orbital City acceptance: physical blue ring discovery')
  const beforePhysical=await report()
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
  let found
  try{found=await (await page.waitForFunction(()=>localStorage.getItem('highway.city.orbit1')==='1'&&window.__orbitFoundPose)).jsonValue()}
  finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  assert.equal(found.hits,beforePhysical.hits)
  assert.equal(found.warps,beforePhysical.warps,'Physical landmark discovery does not warp the City')
  assert(Math.abs(found.city.z-gateZ)<=orbitGate.radius+.5)
  assert(Math.abs(found.city.x-x)<=orbitGate.radius+.5)
  assert.equal(found.phase,'drive','Driving by the entrance discovers it, not an automatic warp or launch')
  console.error('Orbital City acceptance: physical discovery verified; reloading the saved City')
  await launch()
  await open()
  assert.equal(await row.locator('span').textContent(),name)
  assert.equal(await el('passAside').locator('.passHeading span').textContent(),'9 / 13')
  assert(await pin.isVisible())
  assert.equal(await el('passSummit').textContent(),'Start descent')
  assert(await el('passSummit').isEnabled())
  assert(await el('passStandings').isHidden())
  await el('passGuide').tap()
  await page.waitForFunction(()=>document.querySelector('#spotHint b').textContent.includes('Orbital Descent'))
  assert(await el('spotHint').isVisible())
  await open()
  assert.equal(await el('passGuide').textContent(),'Clear guide')
  const stored=await page.evaluate(()=>localStorage.getItem('highway.city.explore1').split('|'))
  assert(legacy.every(pass=>stored.includes(pass)))
  assert(!stored.includes(id))
  console.error('Orbital City acceptance: persisted map state verified; launching the descent again')
  await startOrbital()
  assert.deepEqual(await discovery(),['1',null])
  assert.deepEqual(boardRequests,[])
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({name,courseId,physical:[found.city.x,found.city.z],oldDiscoveriesPreserved:true,
    discoveryCount:'8/12 → 9/12',launchAfterDiscovery:true,map:mapReceipt}))
}finally{
  await browser?.close()
  await server.close()
}
