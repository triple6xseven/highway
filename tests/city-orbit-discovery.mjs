// Browser acceptance for the native Orbital route and separate Solo
// practice. The old --map invocation remains the same CI entrypoint;
// this is the actual production action and stock touch path, not a warp
// into the summit. Serve a full integrated build with npm run build first.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {elevation} from '../src/city/atlas.js'
import {orbitalDescentIndex} from '../src/city/descent-entry.js'
import {climbByIndex,entryGate,crest} from '../src/city/climbs.js'
const orbitalGate=climbByIndex(orbitalDescentIndex),gateX=orbitalGate.x-entryGate.side*orbitalGate.dir,gateZ=orbitalGate.z-3*orbitalGate.dir

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,
    args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  const packets=[]
  await context.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.pathname.includes('/records-v1/'))packets.push(url.pathname)
    return url.origin===origin?route.continue():route.abort()
  })
  await context.routeWebSocket('**/*',socket=>socket.close())
  await context.addInitScript(park=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    const raf=requestAnimationFrame.bind(window)
    let stamp,now=performance.now()
    window.requestAnimationFrame=callback=>raf(t=>{if(stamp!==t){stamp=t;now+=1000/60}callback(now)})
    if(!localStorage.getItem('highway.afterglow.v1'))localStorage.setItem('highway.afterglow.v1',JSON.stringify({
      quickMode:'solo',quality:'eco',muted:true,control:'touch',handling:'sport',weather:'clear',view:'chase',cityChallenges:false,
      cityPark:park,graphics:{adaptiveQuality:false,target:'30',resolution:60,effects:'low',shadows:'off'},
      mountainPass:8,passDirection:-1,showLeader:false}))
  },{x:gateX,z:gateZ,altitude:elevation(gateX,gateZ),azimuth:orbitalGate.dir>0?Math.PI:0,spot:'glass',ridge:0})
  const p=await context.newPage(),errors=[]
  p.setDefaultTimeout(150000)
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const el=id=>p.locator('#'+id),tap=id=>el(id).tap()
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{polling:100})
  const report=()=>p.evaluate(()=>highwayReport())
  const parking=()=>p.evaluate(()=>{const {x,z,spot,pass}=highwayReport().city;return {x,z,spot,pass}})
  const found=()=>p.evaluate(()=>localStorage.getItem('highway.city.orbit1'))
  const row=el('passList').locator('[data-pass="'+orbitalGate.id+'"]')
  const open=async()=>{await tap('cityStop');await tap('passView');await row.tap()}
  async function course(){
    await wait(({index,name})=>{
      const r=highwayReport()
      return r.phase==='drive'&&!r.city&&!r.openLAN&&r.course?.id==='touge'&&r.course?.name===name&&r.descent?.index===index&&
        r.course.direction===1&&r.course.event==='practice'&&r.passStream?.resident>0&&!r.lost
    },{index:orbitalDescentIndex,name:orbitalGate.name})
    return report()
  }
  async function back(expected){
    await tap('pause')
    await wait(()=>highwayReport().phase==='pause')
    assert.equal(await el('home').textContent(),'Return to City')
    await tap('home')
    await wait(()=>{const r=highwayReport();return r.phase==='drive'&&!!r.city&&!r.openLAN})
    assert.deepEqual(await parking(),expected)
  }
  await p.goto(addr,{waitUntil:'domcontentloaded'})
  await wait(()=>window.highwayReport?.().draws>0)
  // Home Downhill selector genuinely contains index 14, with a designed
  // elevation/bearing card. No inherited menu-course alias.
  await tap('downhill')
  const card=p.locator('#summits [data-route-id=ridge14]')
  assert.match(await card.textContent(),/Orbital Descent.*Mag-clamp/)
  assert.equal(await card.getAttribute('data-course'),'orbital-descent')
  await p.locator('#summits nav button[data-side="1"]').tap()
  await card.tap()
  const menuStart=await course()
  // The actual menu action creates the intended road and normal steering
  // simulation. Advance a short section with the shipping touch Gas.
  const touch=await context.newCDPSession(p)
  async function gasUntil(fn,arg){
    const rect=await el('gas').boundingBox()
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x+rect.width/2,y:rect.y+rect.height/2,id:1}]})
    try{await wait(fn,arg)}
    finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  }
  await gasUntil(m=>highwayReport().metres>m+15,menuStart.metres)
  const menuDriven=await report()
  assert(menuDriven.physics.speed>1&&menuDriven.hits===0)
  await tap('pause')
  await wait(()=>highwayReport().phase==='pause')
  assert.equal(await el('home').textContent(),'Menu')
  await tap('home')
  await wait(()=>highwayReport().phase==='menu')
  console.log('Home Downhill launch and touch motion',menuStart.course.name,menuDriven.metres-menuStart.metres)
  await tap('city')
  await wait(()=>{const r=highwayReport();return r.phase==='drive'&&!!r.city})
  const initial=await parking()
  await open()
  assert.equal(await row.locator('span').textContent(),'Hidden pass')
  assert.match(await el('passAside').locator('strong').textContent(),/Helios Plaza.*blue ring/)
  assert(await el('passPins').getByRole('button',{name:orbitalGate.name,exact:true,includeHidden:true}).isHidden())
  assert(await el('passSummit').isHidden()&&await el('passOrbitTeleport').isHidden()&&await el('passStandings').isHidden())
  // The separate, optional Solo practice still preserves parking exactly.
  await tap('soloDescentScope')
  await el('soloDescentList').locator('[data-pass=ridge14]').tap()
  await tap('passSummit');const direct=await course()
  assert.equal(await found(),null)
  await back(initial)
  console.log('Optional standalone and exact Return to City',direct.course.name,initial)
  const before=await report()
  await gasUntil(({name,station})=>{
    const r=highwayReport()
    return r.city?.pass===name&&r.city.climb>station&&r.passStream?.resident>0&&!r.lost
  },{name:orbitalGate.name,station:crest-20})
  const approached=await report()
  assert.equal(approached.warps,before.warps+1,'Only the original left-lens handoff launches at the summit')
  assert.equal(approached.hits,0)
  assert.equal(await found(),'1')
  assert(await p.evaluate(()=>localStorage.getItem('highway.city.explore1')?.split('|').includes('ridge14')))
  await open()
  assert.equal(await row.locator('span').textContent(),orbitalGate.name)
  assert(await el('passPins').getByRole('button',{name:orbitalGate.name,exact:true}).isVisible())
  assert.equal(await el('passSummit').textContent(),'Summit ↓')
  assert(await el('passStandings').isVisible())
  assert(await el('passOrbitTeleport').isHidden())
  assert.deepEqual(errors,[])
  assert.deepEqual(packets,[],'no Global scores or historical tape downloads in Solo')
  console.log('Physical City lens, connected pass and restored native menu identity',approached.city.pass,approached.city.climb)
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve))}
