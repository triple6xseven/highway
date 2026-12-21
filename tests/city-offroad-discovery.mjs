// npm run build && node tests/city-offroad-discovery.mjs
// A real saved-park City entry. Play through the published map and touch HUD;
// site progress comes from ordinary movement, never a set-position hook.
import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {fieldSites} from '../src/city/offroad-discovery.js'

const key='highway.city.field-note1.dawn-dial'
const dial=fieldSites.find(site=>site.id==='dawn-dial')
const server=await preview({base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  browser=await chromium.launch(process.env.CHROMIUM_EXECUTABLE?
    {executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']}:
    process.platform==='win32'?{channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:
    {args:['--enable-unsafe-swiftshader']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},
    deviceScaleFactor:1,serviceWorkers:'block'})
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    const roadside=new URLSearchParams(location.search).has('roadside')
    const cityPark={...(roadside?{x:-480,z:48,azimuth:Math.PI}:{x:-493.5,z:79.6,azimuth:-Math.PI/2}),
      altitude:0,spot:'drift',ridge:0,climb:0}
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',
      muted:true,view:'chase',control:'thumb',controlSize:120,handling:'sport',weather:'clear',variant:0,cityPark,
      thumbDefaultsRevision:1,analog:{layout:2,anywherePad:true,fixedPad:false,pushNitro:false},
      cityChallenges:false,graphics:{target:'30',adaptiveQuality:false,resolution:60,effects:'low',shadows:'off'}}))
  })
  const page=await context.newPage(),errors=[]
  page.setDefaultTimeout(75000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',message=>{
    if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push(message.text())
  })
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{polling:100})
  const tap=selector=>page.locator(selector).tap()
  async function launch(query=''){
    await page.goto(addr+query,{waitUntil:'domcontentloaded'})
    await wait(()=>window.highwayReport?.().draws>0)
    await tap('#city')
    await wait(()=>highwayReport().phase==='drive'&&!!highwayReport().city&&highwayReport().triangles>1000)
  }
  async function map(open=true){
    if(open)await tap('#cityStop')
    await tap('#mapSites [data-spot=dawn-dial]')
    assert.equal(await page.locator('#travelSpot').isVisible(),false)
    assert.equal(await page.locator('#markSpot').isVisible(),true)
    assert.equal(await page.locator('#mapTarget').isVisible(),true)
  }
  // The guidance ends on the public street; only an actual pull-in can
  // award the discovery. This fixture starts on the avenue, not in the lot.
  await launch('?roadside=1')
  const roadStart=await page.evaluate(()=>highwayReport())
  assert(Math.hypot(roadStart.city.x+480,roadStart.city.z-48)<.2)
  await page.setViewportSize({width:568,height:320})
  await map()
  assert.equal(await page.locator('#markSpot').textContent(),'Show roadside route')
  assert((await page.locator('#markSpot').evaluate(b=>b.offsetHeight))>=44)
  await tap('#markSpot')
  await wait(()=>!document.getElementById('spotHint').hidden&&document.getElementById('spotHint').textContent.includes('Dawn Dial'))
  await tap('#cityStop')
  assert.equal(await page.locator('#markSpot').textContent(),'Clear route')
  const line=await page.locator('#scenicStreetRoute path').first().getAttribute('d')
  assert(line?.endsWith('L596.75 1159.6'),'Road route ends before the off-road discovery')
  assert(!line.includes('580 1159.6'),'Do not navigate to the note coordinate itself')
  await tap('#leaveMap')
  await page.keyboard.down('ArrowUp')
  try{await wait(()=>document.getElementById('notice').textContent.startsWith('Roadside approach'))}
  finally{await page.keyboard.up('ArrowUp')}
  const roadEnd=await page.evaluate(()=>highwayReport())
  assert.equal(roadEnd.warps,roadStart.warps)
  assert.equal(roadEnd.hits,roadStart.hits)
  assert.equal(roadEnd.city.breaks,roadStart.city.breaks)
  assert.equal(roadEnd.city.target,'')
  assert(Math.abs(roadEnd.city.x+480)<1,'Arrival stays on the avenue')
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null)
  await page.setViewportSize({width:896,height:414})

  await launch()
  const before=await page.evaluate(()=>highwayReport())
  assert(Math.abs(before.city.x+493.5)<.2,'Use actual saved-park City entry')
  await map()
  assert.match(await page.locator('#siteTip').textContent(),/turn west.*20 km\/h/i)
  assert.match(await page.locator('#mapHint').textContent(),/0 \/ 3 field notes/)
  await tap('#pinView')
  assert.equal(await page.locator('#mapSites [data-spot=dawn-dial]').isVisible(),false)
  await tap('#mapView')
  await map(false)
  const afterMap=await page.evaluate(()=>highwayReport())
  assert.equal(afterMap.warps,before.warps)
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null)
  await tap('#leaveMap')
  // Use one real thumb gesture. Dragging a Gas button across the HUD can
  // become a different button on another layout, and switching fingers can
  // overshoot on a fast renderer. This keeps the same captured road contact.
  const touch=await context.newCDPSession(page),x=448,y=245
  assert(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)===document.querySelector('#hud'),{x,y}))
  const point=(type,dy)=>touch.send('Input.dispatchTouchEvent',{
    type,touchPoints:[{x,y:y+dy,id:1}]})
  const up=()=>touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  // The target is the lot, not a timed button hold. Approach at walking
  // speed, reading the live position and speed on animation frames. A
  // fast host must not build enough momentum between 100 ms polls to
  // cross the entire discovery area before the service brake stops it.
  const approachX=dial.x+3.0
  async function approach(dy,accelerating){
    await point('touchMove',dy)
    const result=await page.waitForFunction(({x,accelerating})=>{
      const r=highwayReport()
      if(r.phase!=='drive'||!r.city||r.lost)throw Error('Dawn Dial approach left the live ride')
      return r.city.x<=x||(accelerating?r.speed>=1.85:r.speed<=1.10)
        ?{x:r.city.x,speed:r.speed,throttle:r.physics.throttle,brake:r.physics.brake}:false
    },{x:approachX,accelerating},{polling:'raf',timeout:12000})
    const sample=await result.jsonValue()
    await result.dispose()
    return sample
  }
  let stopped,leg
  try{
    await point('touchStart',0)
    await point('touchMove',-12)
    await page.waitForFunction(()=>highwayReport().physics?.throttle>.06&&highwayReport().physics.throttle<.28,
      undefined,{polling:'raf',timeout:12000})
    for(let i=0;i<10;i++){
      leg=await approach(-12,true)
      if(leg.x<=approachX)break
      leg=await approach(18,false)
      if(leg.x<=approachX)break
    }
    assert(leg.x<=approachX&&leg.speed<3.7,'Approach the dial at walking speed, not in a coast-through: '+JSON.stringify(leg))
    // At 120% thumb size this is about 25% service brake. Keep the
    // real braking contact through the dwell, safely below the .32
    // hold-to-reverse threshold even if the CI host is late to release it.
    await point('touchMove',17)
    const report=await page.waitForFunction(()=>{
      const r=highwayReport()
      return r.physics?.brake>.17&&r.physics.brake<.30&&r.physics.speed<.10&&!r.city.reverse?
        {x:r.city.x,z:r.city.z,speed:r.physics.speed,brake:r.physics.brake}:false
    },undefined,{polling:'raf',timeout:12000})
    stopped=await report.jsonValue()
    await report.dispose()
    assert(Math.hypot(stopped.x-dial.x,stopped.z-dial.z)<3.8,
      'Native brake must stop well inside the lot: '+JSON.stringify(stopped))
    try{await page.waitForFunction(k=>localStorage.getItem(k)==='1',key,{polling:100,timeout:14000})}
    catch(error){
      const pose=await page.evaluate(()=>({city:highwayReport().city,speed:highwayReport().speed}))
      throw new Error('Dawn Dial note not recorded at stopped pose '+JSON.stringify(pose),{cause:error})
    }
  }finally{await up()}
  // Observe released pedals, not the last tick of the braked pose.
  await page.waitForFunction(()=>{
    const r=highwayReport()
    return r.phase==='drive'&&!!r.city&&!r.city.reverse&&r.physics?.brake<.08&&r.physics.speed<.16
  },undefined,{polling:'raf',timeout:12000})
  const after=await page.evaluate(()=>highwayReport())
  assert.equal(after.hits,before.hits)
  assert.equal(after.city.breaks,before.city.breaks,'Pull-in does not require clipping a roadside prop')
  assert.equal(after.warps,before.warps)
  assert(Math.hypot(after.city.x-stopped.x,after.city.z-stopped.z)<.35&&
    Math.hypot(after.city.x-dial.x,after.city.z-dial.z)<3.8,
    'Released touch must leave the car stopped beside the dial: '+JSON.stringify({stopped,after:after.city}))
  assert.match(await page.locator('#notice').textContent(),/Field note found · Dawn Dial/)
  await map()
  assert.match(await page.locator('#siteTip').textContent(),/lamplighters/)
  assert.match(await page.locator('#mapHint').textContent(),/Discovered · 1 \/ 3/)
  await launch()
  await map()
  assert.match(await page.locator('#mapHint').textContent(),/Discovered · 1 \/ 3/)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({roadside:{start:[roadStart.city.x,roadStart.city.z],arrival:[roadEnd.city.x,roadEnd.city.z],noteAwarded:false},before:before.city,approach:leg,stopped,after:after.city,warps:after.warps-before.warps,errors}))
}finally{
  await browser?.close()
  await server.close()
}
