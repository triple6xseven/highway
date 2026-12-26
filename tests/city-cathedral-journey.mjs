// Browser acceptance for the real production actions, not a synthetic
// course switch. Serve a full integrated build with npm run build first.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {elevation} from '../src/city/atlas.js'
import {cathedralGate,cathedralDescentIndex} from '../src/city/cathedral-gate.js'
import {climbByIndex,entryGate,crest} from '../src/city/climbs.js'
const gate=climbByIndex(cathedralDescentIndex),parkX=gate.x-entryGate.side*gate.dir,parkZ=gate.z-3*gate.dir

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
  },{x:parkX,z:parkZ,altitude:elevation(parkX,parkZ),azimuth:gate.dir>0?Math.PI:0,spot:'glass',ridge:0})
  const p=await context.newPage(),errors=[]
  p.setDefaultTimeout(75000)
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const el=id=>p.locator('#'+id),tap=id=>el(id).tap()
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{polling:100})
  const report=()=>p.evaluate(()=>highwayReport())
  const parking=()=>p.evaluate(()=>{const {x,z,spot,pass}=highwayReport().city;return {x,z,spot,pass}})
  const found=()=>p.evaluate(()=>localStorage.getItem('highway.city.cathedral1'))
  const row=el('passList').locator('[data-pass="'+gate.id+'"]')
  const open=async()=>{
    await tap('cityStop');await tap('passView')
    if(await el('soloDescentScope').getAttribute('aria-pressed')==='true')await tap('soloDescentScope')
    await row.tap()
  }
  async function course(){
    await wait(({index,name})=>{
      const r=highwayReport()
      return r.phase==='drive'&&!r.city&&!r.openLAN&&r.course?.id==='touge'&&r.course?.name===name&&r.descent?.index===index&&
        r.course.direction===1&&r.course.event==='practice'&&r.passStream?.resident>0&&!r.lost
    },{index:cathedralDescentIndex,name:cathedralGate.name})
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
  // Home Downhill selector genuinely contains index 15, with a designed
  // elevation/bearing card. No inherited menu-course alias.
  await tap('downhill')
  const card=p.locator('#summits [data-route-id=ridge15]')
  assert.match(await card.textContent(),/Eclipse Cathedral.*3 paths/)
  assert.equal(await card.getAttribute('data-course'),'eclipse-cathedral')
  await p.locator('#summits header button').tap()
  await tap('city')
  await wait(()=>{const r=highwayReport();return r.phase==='drive'&&!!r.city})
  const initial=await parking()
  await open()
  assert.equal(await row.locator('span').textContent(),'Hidden pass')
  assert.equal(await el('passAside').locator('strong').textContent(),gate.clue)
  assert(await el('passSummit').isHidden()&&await el('passOrbitTeleport').isHidden()&&await el('passStandings').isHidden())
  // The separate, deliberately accessible Solo practice launcher must not
  // count as physical native discovery or move the parked City car.
  await tap('soloDescentScope')
  await el('soloDescentList').getByRole('button',{name:cathedralGate.name,exact:true}).tap()
  await tap('passSummit');const direct=await course()
  assert.equal(await found(),null)
  await back(initial)
  console.log('Direct Solo and exact Return to City',direct.course.name,initial)
  // Initial City parking is an ordinary street pose just before the actual
  // native mouth. Hold the real pedal from the street, cross the entry rail
  // and drive through the physical left lens. No map/Summit/teleport action.
  const touch=await context.newCDPSession(p),rect=await el('gas').boundingBox()
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x+rect.width/2,y:rect.y+rect.height/2,id:1}]})
  try{await wait(top=>{const r=highwayReport();return localStorage.getItem('highway.city.cathedral1')==='1'&&r.phase==='drive'&&r.city?.pass==='Eclipse Cathedral'&&r.city.climb>top&&r.draws>0},crest)}
  finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  const approached=await report()
  assert.equal(approached.hits,0)
  assert.equal(approached.city.pass,cathedralGate.name)
  assert.equal(approached.city.spot,gate.id)
  await open()
  assert.equal(await row.locator('span').textContent(),cathedralGate.name)
  assert(await el('passPins').getByRole('button',{name:cathedralGate.name,exact:true}).isVisible())
  assert(await el('passSummit').isEnabled()&&await el('passStandings').isEnabled()&&await el('passOrbitTeleport').isHidden())
  for(const [width,height] of [[568,320],[667,375]]){
    await p.setViewportSize({width,height})
    const clipped=await p.evaluate(()=>['passSummit','passStandings','passGuide'].filter(id=>{
      const b=document.getElementById(id),r=b.getBoundingClientRect()
      return !b.contains(document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2))
    }))
    assert.deepEqual(clipped,[],width+'px landscape tap targets')
  }
  assert.equal(await found(),'1')
  assert.deepEqual(errors,[])
  assert.deepEqual(packets,[],'no Global scores or historical tape downloads in Solo')
  console.log('Physical native left-lens ingress and unlocked controls',approached.city)
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve))}
