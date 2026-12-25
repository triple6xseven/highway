// Build first. Real mobile map controls and a solo Downhill round trip.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {elevation} from '../src/city/atlas.js'
import {cityStandaloneDescents} from '../src/city/descent-entry.js'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const context=await browser.newContext({...phone,viewport:{width:667,height:375},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(altitude=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    Object.defineProperty(navigator,'standalone',{value:true})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      control:'touch',weather:'clear',view:'chase',cityChallenges:false,
      cityPark:{x:360,z:0,altitude,azimuth:Math.PI,spot:'glass',ridge:0},
      graphics:{target:'30',adaptiveQuality:false,resolution:60,effects:'low',shadows:'off',reflections:'simple'}}))
  },elevation(360,0))
  const p=await context.newPage(),errors=[]
  p.setDefaultTimeout(75000)
  const el=id=>p.locator('#'+id),tap=id=>el(id).tap()
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{polling:100})
  const parking=()=>p.evaluate(()=>{const {x,z,spot,pass}=highwayReport().city;return {x,z,spot,pass}})
  const notes=()=>p.evaluate(()=>['highway.city.explore1','highway.city.orbit1'].map(key=>localStorage.getItem(key)))
  p.on('pageerror',err=>errors.push(err.message))
  console.log('City solo routes: boot')
  await p.goto(addr,{waitUntil:'domcontentloaded'})
  await wait(()=>window.highwayReport?.().draws>0)
  await tap('city')
  await wait(()=>{const r=highwayReport();return r.phase==='drive'&&!!r.city})
  const left=await parking(),discovered=await notes()
  assert.deepEqual([left.x,left.z],[360,0])
  await tap('cityStop')
  await tap('passView')
  assert.equal(await el('passList').locator('button').count(),13,'The City list retains original rows and includes the new landmark')
  await tap('soloDescentScope')
  assert.equal(await el('passPins').isHidden(),true,'Solo-only tracks have no synthetic City pins')
  assert.deepEqual(await el('soloDescentList').locator('button').allTextContents(),cityStandaloneDescents.map(route=>route.name))
  for(const [width,height] of [[568,320],[390,844],[667,375]]){
    await p.setViewportSize({width,height})
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    const start=await el('passSummit').evaluate(button=>{
      const r=button.getBoundingClientRect()
      return [r.width,r.height,button.contains(document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2))]
    })
    assert(start[0]>=44&&start[1]>=44&&start[2],width+'×'+height+' solo choice must be tappable')
  }
  assert(await el('passGuide').isHidden()&&await el('passOrbitTeleport').isHidden())
  assert(await el('passStandings').isHidden(),'Only the standalone descent owns its records')
  const route=cityStandaloneDescents[1]
  await el('soloDescentList').locator('[data-pass="'+route.id+'"]').tap()
  await tap('passSummit')
  await wait(name=>{
    const r=highwayReport()
    return r.phase==='drive'&&!r.city&&!r.openLAN&&r.course?.name===name&&r.course.event==='practice'
  },route.name)
  await tap('pause')
  assert.equal(await el('home').textContent(),'Return to City')
  await tap('home')
  await wait(()=>{const r=highwayReport();return r.phase==='drive'&&!!r.city&&!r.openLAN})
  assert.deepEqual(await parking(),left)
  assert.deepEqual(await notes(),discovered,'Opening a local course does not award City discovery')
  assert.deepEqual(errors,[])
  console.log('City solo routes: four real entries, compact touch targets, Lantern Rest round trip and exact parking')
}finally{
  await browser?.close()
  await new Promise(resolve=>server.httpServer.close(resolve))
}
