// Build first; run with installed Chromium: node tests/orbit-city-live.mjs
// Optional positional arguments: checkout root, expected build prefix, screenshot directory.
// --smoke uses the real production service worker and a short offline trip; no screenshots.
// --stale-launch gates the first Orbit import while the real City ride pauses and resumes.
// --stale-travel gates it while a new City Map destination replaces the original intent.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const home=fileURLToPath(new URL('../',import.meta.url))
const args=process.argv.slice(2),smoke=args.includes('--smoke'),staleLaunch=args.includes('--stale-launch')
const staleTravel=args.includes('--stale-travel'),stale=staleLaunch||staleTravel
const brief=smoke||stale,positions=args.filter(a=>!a.startsWith('--'))
const root=resolve(positions[0]??home),expected=positions[1]??(process.env.GITHUB_ACTIONS==='true'?process.env.GITHUB_SHA?.slice(0,10):undefined)
const output=resolve(positions[2]??'.local/orbit-qa'),started=performance.now()
const {elevation}=await import(pathToFileURL(resolve(root,'src/city/atlas.js')))
const {orbitArrival,orbitGate}=await import(pathToFileURL(resolve(root,'src/city/orbit-gate.js')))
const {cityRecordKey}=await import(pathToFileURL(resolve(root,'src/city/records.js')))
const recordKey=cityRecordKey+'.combined',oldRecord=JSON.stringify({lists:{radar:[{name:'Orbit QA baseline',value:1000}]},flight:0,found:[]})
if(!brief)await mkdir(output,{recursive:true})
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-webgl','--enable-unsafe-swiftshader',
  '--use-angle=swiftshader','--disable-dev-shm-usage','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
const ctx=await browser.newContext({...phone,viewport:brief?{width:544,height:252}:{width:896,height:414},
  deviceScaleFactor:1,serviceWorkers:smoke?'allow':'block'})
const requests=[],errors=[],cached=[]
let stage='menu'
const mark=next=>{stage=next;console.error('Orbit acceptance:',stage)}
const oldRelics='10'.repeat(25),oldExplore='canyon|ridge2|Night Basilica'
await ctx.route('**/*',r=>{
  const u=new URL(r.request().url())
  requests.push([u.hostname,u.pathname,r.request().method()])
  return u.origin===origin?r.continue():r.abort('blockedbyclient')
})
await ctx.routeWebSocket('**/*',s=>s.close())
const importGate=stale?Promise.withResolvers():null
const importStarted=stale?Promise.withResolvers():null
if(stale)await ctx.route(/\/assets\/session-[^/]+\.js$/,async r=>{
  importStarted.resolve(r.request().url())
  await importGate.promise
  return r.continue()
})
await ctx.addInitScript(({oldRelics,oldExplore,cityPark,recordKey,oldRecord})=>{
  Object.defineProperty(navigator,'onLine',{value:false})
  Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
  const key='highway.afterglow.v1'
  if(!localStorage.getItem(key)){
    localStorage.setItem(key,JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      variant:0,view:'chase',control:'touch',handling:'sport',weather:'clear',cityPark,cityChallenges:false,showLeader:false,
      graphics:{adaptiveQuality:false,target:'30'}}))
    localStorage.setItem('highway.reflex.r1',oldRelics)
    localStorage.setItem('highway.city.explore1',oldExplore)
    localStorage.setItem(recordKey,oldRecord)
  }
},{oldRelics,oldExplore,recordKey,oldRecord,cityPark:{x:-120,z:147,altitude:elevation(-120,147),azimuth:Math.PI,spot:'orbital',ridge:0,climb:0}})
const p=await ctx.newPage(),mouse=brief?null:await ctx.newCDPSession(p)
p.setDefaultTimeout(75000)
p.on('pageerror',err=>errors.push(err.stack??err.message))
p.on('response',response=>{
  if(response.ok()&&response.fromServiceWorker())cached.push(new URL(response.url()).pathname)
})
p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost|Orbit graphics|Orbital Gauntlet.*Error/i.test(m.text()))errors.push(m.text())})
const el=id=>p.locator('#'+id),tap=id=>el(id).tap()
const wait=(fn,arg)=>p.waitForFunction(fn,arg,{polling:70,timeout:65000})
const report=()=>p.evaluate(()=>highwayReport())
const route=p.locator('#passList [data-pass="orbital-gauntlet"]')
const overlay=p.getByRole('dialog',{name:'Orbital Gauntlet'})
const heart=overlay.locator('.orbitHearts')
const save=()=>p.evaluate(recordKey=>({
  orbit:localStorage.getItem('highway.city.orbit1'),relic:localStorage.getItem('highway.reflex.r1'),
  places:localStorage.getItem('highway.city.explore1').split('|'),
  record:localStorage.getItem(recordKey),
  publicScopes:Object.entries(localStorage).filter(([k])=>k.startsWith('highway.')&&!['highway.afterglow.v1'].includes(k)).sort(([a],[b])=>a.localeCompare(b))
}),recordKey)
async function choose12(){
  await tap('cityStop');await tap('passView')
  assert.equal(await el('passList').locator('button').count(),12)
  await route.tap()
  assert.equal(await route.locator('b').textContent(),'12')
}
async function heldTouch(locator,run,id=2){
  const b=await locator.boundingBox(); assert(b&&b.width>0&&b.height>0)
  await mouse.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2,id}]})
  try{return await run()}
  finally{await mouse.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
}
const shot=(name)=>p.screenshot({path:resolve(output,name+'.jpg'),type:'jpeg',quality:94,scale:'css',animations:'disabled',timeout:45000})
try{
  await p.goto(url)
  if(smoke){
    mark('Install release and reopen offline')
    await wait(async()=>(await navigator.serviceWorker.getRegistration())?.active?.state==='activated')
    // Installing doesn't claim the initial client. Require a proven controlled
    // navigation before cutting the network, so cold activation can't race it.
    let controlled
    for(let i=0;i<4&&!controlled?.fromServiceWorker();i++)controlled=await p.goto(url+'?control='+i,{waitUntil:'domcontentloaded'})
    assert(controlled?.fromServiceWorker(),'The release worker must control navigation before testing offline')
    await ctx.setOffline(true)
    cached.length=0
    const offline=await p.reload({waitUntil:'domcontentloaded'})
    assert(offline?.ok()&&offline.fromServiceWorker(),'Offline menu must be served by the release Worker')
    assert(await p.evaluate(()=>!!navigator.serviceWorker.controller))
  }
  await wait(()=>window.highwayReport?.().draws>0)
  const title=await report()
  if(expected)assert(title.build.startsWith(expected))
  mark('City loading');await tap('city')
  await wait(()=>{const r=highwayReport();return r.phase==='drive'&&!!r.city&&r.cityResident>0})
  assert.equal((await save()).orbit,null)
  const start=await report()
  await p.evaluate(()=>{
    // Capture the real gate write itself, even when the headless renderer
    // advances several simulation ticks before Playwright can release gas.
    const write=Storage.prototype.setItem
    Storage.prototype.setItem=function(key,value){
      if(this===localStorage&&key==='highway.city.orbit1'&&value==='1'&&!window.orbitFoundPose){
        const {phase,city,speed,warps,hits}=highwayReport()
        window.orbitFoundPose={phase,city,speed,warps,hits}
      }
      return write.call(this,key,value)
    }
    const notice=document.getElementById('notice')
    window.orbitDiscoveryReceipts=[]
    new MutationObserver(()=>{
      if(notice.textContent.startsWith('Orbital Gauntlet · Pass found'))
        window.orbitDiscoveryReceipts.push(notice.textContent)
    }).observe(notice,{childList:true})
  })
  mark('Locked Passes row');await choose12()
  assert.match(await route.textContent(),/Orbital Gauntlet/)
  assert.equal((await save()).orbit,null,'Map access does not mark the ring as discovered')
  assert(await el('passSummit').isVisible()&&await el('passSummit').isEnabled())
  assert(await el('passOrbitTeleport').isVisible()&&await el('passOrbitTeleport').isEnabled())
  assert(await el('passStandings').isHidden())
  mark('Drive toward Helios gate');await tap('leaveMap')
  await p.keyboard.down('ArrowUp')
  try{await wait(()=>localStorage.getItem('highway.city.orbit1')==='1')}
  finally{await p.keyboard.up('ArrowUp')}
  const found=await p.evaluate(()=>window.orbitFoundPose)
  assert(found?.phase==='drive'&&found.city.pass==null&&found.city.spot==='orbital')
  assert(Math.abs(found.city.x-orbitGate.x)<=orbitGate.radius&&Math.abs(found.city.z-orbitGate.z)<=orbitGate.radius)
  assert(found.speed>.4&&!found.city.reverse)
  assert.equal(found.warps,start.warps,'The physical discovery is not a map warp')
  assert.equal(found.hits,start.hits,'Discover the ring without an impact')
  await wait(()=>window.orbitDiscoveryReceipts.length===1)
  mark('Unlocked Passes row');await choose12()
  assert.match(await route.textContent(),/Orbital Gauntlet/)
  assert.equal(await el('passSummit').textContent(),'Enter orbit')
  assert(await el('passSummit').isEnabled())
  assert(await el('passStandings').isHidden())
  // Use the real solo Map teleport to give all arms a repeatable, parked
  // return pose. A held key is not a parking brake: it engages reverse
  // while a slow CI renderer may skip observing the brief zero crossing.
  mark('Park at the entrance via the City Map');await tap('passOrbitTeleport')
  await wait(warps=>{
    const r=highwayReport()
    return r.phase==='drive'&&r.city?.spot==='orbital'&&!r.city.map&&r.warps===warps+1
  },found.warps)
  const entrance=await report()
  assert.deepEqual([entrance.city.x,entrance.city.z,entrance.city.pass??null],[orbitArrival.x,orbitArrival.z,null])
  assert(entrance.physics.speed<.08&&!entrance.city.reverse)
  assert.equal((await save()).orbit,'1','Parking cannot replace the physical discovery')
  assert.equal(await p.evaluate(()=>window.orbitDiscoveryReceipts.length),1)
  await choose12()
  if(stale){
    mark(staleTravel?'Choose another City stop while Orbit module is downloading':'Pause and resume while Orbit module is downloading')
    await tap('passSummit')
    const moduleUrl=await Promise.race([importStarted.promise,
      p.waitForTimeout(10000).then(()=>{throw Error('Orbit import did not start')})])
    if(staleTravel){
      const beforeTravel=await report()
      await tap('cityStop')
      await tap('mapView')
      await p.locator('#districtGrid [data-zone="7"]').tap()
      await p.locator('#mapSites [data-spot="long"]').tap()
      await tap('travelSpot')
      await wait(warps=>{const r=highwayReport();return r.phase==='drive'&&r.city?.spot==='long'&&r.warps>warps},beforeTravel.warps)
    }else{
      await p.keyboard.press('Escape')
      await wait(()=>highwayReport().phase==='pause')
      await tap('resume')
      await wait(()=>highwayReport().phase==='drive')
    }
    importGate.resolve()
    // Import the same URL to wait for evaluation, then allow the original
    // click continuation (if any) to run before observing the live screen.
    await p.evaluate(async url=>{
      await import(url)
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    },moduleUrl)
    const current=await report()
    assert.equal(current.phase,'drive','Cancelled Orbit import must not reopen over the current City drive')
    if(staleTravel)assert.equal(current.city.spot,'long','The newer Tape Beach destination owns the City')
    else assert.deepEqual([current.city.x,current.city.z,current.warps],
      [entrance.city.x,entrance.city.z,entrance.warps],'Pausing while the import resolves must preserve the parked City')
    assert(!(await overlay.isVisible()))
    await choose12()
  }
  const parked=await report(),before=await save()
  assert(parked.physics.speed<.08&&!parked.city.reverse,'Enter Orbit from a settled City pose')
  assert.equal(before.relic,oldRelics)
  assert.equal(before.record,oldRecord)
  assert(oldExplore.split('|').every(x=>before.places.includes(x)))
  assert(!before.places.includes('orbital-gauntlet'),'Old mountain discovery key must not mix in new Orbit tag')
  mark('Enter orbit');await tap('passSummit')
  await wait(()=>highwayReport().phase==='orbit'&&highwayReport().orbit?.status==='ready')
  const ready=(await report())
  assert.equal(ready.orbit.hearts,3)
  assert(!('replay' in ready)&&!('city' in ready)&&!('course' in ready))
  assert.equal(await heart.getAttribute('aria-label'),'3 of 3 lives remaining')
  assert(await el('hud').isHidden(),'City action and recording controls must not remain active behind Orbit')
  mark('Start with three lives');await overlay.getByRole('button',{name:'Start run',exact:true}).tap()
  await wait(()=>highwayReport().orbit?.status==='drive')
  let touchDrove,fell,airborne,landed,orbitMetres
  if(brief){
    await p.keyboard.down('ArrowUp')
    try{await wait(()=>highwayReport().orbit?.s>=8)}
    finally{await p.keyboard.up('ArrowUp')}
    const short=(await report()).orbit
    assert(short.hearts===3&&short.hits===0&&short.vs>1)
    orbitMetres=short.s
  }else{
    mark('Touch accelerate');await heldTouch(overlay.getByRole('button',{name:'Accelerate',exact:true}),()=>wait(()=>highwayReport().orbit.s>=84))
    touchDrove=(await report()).orbit
    assert(touchDrove.s>=84&&touchDrove.vs>8&&touchDrove.hearts===3)
    mark('Drive off side of first ramp using keyboard');await p.keyboard.down('ArrowRight')
    try{
      await wait(()=>{const o=highwayReport().orbit;return o?.airborne&&Math.abs(o.x)>7})
      await wait(()=>highwayReport().orbit?.hearts===2)
    }finally{await p.keyboard.up('ArrowRight')}
    fell=(await report()).orbit
    assert.equal(fell.checkpoint,0)
    assert(fell.s<1&&fell.hits===1)
    await wait(()=>document.querySelector('.orbitHearts')?.getAttribute('aria-label')==='2 of 3 lives remaining')
    const visibleHearts=await heart.locator('svg').evaluateAll(nodes=>nodes.map(svg=>getComputedStyle(svg).fill))
    assert.equal(visibleHearts.length,3)
    assert(visibleHearts[0]!=='none'&&visibleHearts[0]===visibleHearts[1]&&visibleHearts[2]==='none',
      'Two lives must display as two filled hearts plus one empty: '+JSON.stringify(visibleHearts))
    // On the second try hold a real keyboard key along the centre to carry
    // enough speed from the same pad through the first physical ramp and gap.
    mark('Recover and make the first ramp');await p.keyboard.down('ArrowUp')
    try{
     await wait(()=>{const o=highwayReport().orbit;return o?.airborne&&o.s>114&&o.hearts===2})
     airborne=(await report()).orbit
     await wait(()=>{const o=highwayReport().orbit;return o&&!o.airborne&&o.s>=126&&o.hearts===2})
     landed=(await report()).orbit
    }finally{await p.keyboard.up('ArrowUp')}
    assert(airborne.y>0&&landed.s>126&&landed.checkpoint===0)
    mark('Capture real Orbit render and return to City');await shot('orbit-earth-real-run')
  }
  await overlay.locator('.orbitExit').tap()
  await wait(()=>{const r=highwayReport();return r.phase==='drive'&&!!r.city&&!r.city.map&&r.draws>0})
  const after=await report(),restored=await save()
  assert.equal(after.city.spot,parked.city.spot)
  assert.equal(after.city.pass,parked.city.pass)
  assert.equal(after.warps,parked.warps,'Returning from Orbit must not warp the City')
  assert(Math.hypot(after.city.x-parked.city.x,after.city.z-parked.city.z)<1,
    'Orbit did not return to same City pose: '+JSON.stringify([parked.city,after.city]))
  assert(Math.abs(after.metres-parked.metres)<1,'City progressed while Orbit was open')
  assert.deepEqual(restored,before)
  // City ticks can be recorded between the tap and lazy module entry,
  // and again between resume and this read. Orbit itself has no recorder.
  const replaySampleDelta=after.replay.samples-parked.replay.samples
  // Cold offline activation can spend another animation slice between UI
  // and test callbacks. The original full replay qualification stays tight.
  assert(replaySampleDelta>=0&&replaySampleDelta<=(brief?36:24),'Expected only a few City transition samples')
  let fresh,downhill
  if(smoke){
    mark('Enter a City downhill without reloading')
    await tap('cityStop');await tap('passView')
    await el('passList').locator('button').filter({hasText:'Foxfire Steps'}).tap()
    await tap('passSummit')
    await wait(()=>{
      const r=highwayReport()
      return r.phase==='drive'&&r.city?.pass==='Foxfire Steps'&&r.course===null&&
        r.descent?.index===2&&r.descent.direction===1&&r.passStream?.resident>0&&!r.lost
    })
    const top=await report()
    await p.keyboard.down('ArrowUp')
    try{await wait(climb=>highwayReport().city?.climb<=climb-6,top.city.climb)}
    finally{await p.keyboard.up('ArrowUp')}
    const run=await report()
    downhill={name:run.city.pass,direction:run.descent.direction,advanced:top.city.climb-run.city.climb}
    assert.deepEqual((await save()).record,oldRecord)
    assert.equal((await save()).relic,oldRelics)
    assert(cached.some(path=>/\/assets\/view-[^/]+\.js$/.test(path)),'The first City scene must load from the offline release')
    assert(cached.some(path=>/\/assets\/session-[^/]+\.js$/.test(path)),'The first Orbit scene must load from the offline release')
  }else{
    mark('Open a fresh run and Escape');await choose12();await tap('passSummit')
    await wait(()=>highwayReport().phase==='orbit'&&highwayReport().orbit?.status==='ready')
    fresh=(await report()).orbit
    assert.deepEqual([fresh.s,fresh.hearts,fresh.checkpoint,fresh.hits],[0,3,0,0])
    await p.keyboard.press('Escape')
    await wait(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
    assert(!(await overlay.isVisible()))
  }
  const discoveryReceipts=await p.evaluate(()=>window.orbitDiscoveryReceipts)
  assert.deepEqual(discoveryReceipts,['Orbital Gauntlet · Pass found  3/12'])
  assert(!requests.some(([host,path,m])=>m==='POST'||path.includes('/records-v1/')||path.includes('/v1/ride')))
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({build:title.build,discoveredFrom:{x:-120,z:147},discoveredAt:[found.city.x,found.city.z],discoveryReceipts,
    entrancePark:[entrance.city.x,entrance.city.z,entrance.physics.speed],fall:fell,touchDrove,airborne,landed,parked:[parked.city.x,parked.city.z,parked.metres],returned:[after.city.x,after.city.z,after.metres],
    fresh,recordsPreserved:true,replaySampleDelta,archiveAbsent:true,shaderErrors:errors,
    ...(brief?{offline:smoke,staleLaunch,staleTravel,orbitMetres,downhill,elapsedSeconds:Math.round((performance.now()-started)/1000)}:
      {visual:resolve(output,'orbit-earth-real-run.jpg')})}))
}catch(e){
 console.error('Highway state at failure ('+stage+'): ',await p.evaluate(()=>window.highwayReport?.()).catch(()=>null))
 throw e
}finally{importGate?.resolve();await ctx.close();await browser.close();await server.close()}
