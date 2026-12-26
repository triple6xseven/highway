import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {build,preview} from 'vite'
import {execFileSync} from 'node:child_process'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {climbs,climbByIndex,crest} from '../src/city/climbs.js'
import {tougeCourse} from '../src/touge-track.js'
import {authoredStart,sectorTargets} from './landscape-sector-fixtures.js'

// localhost only; a test-only bundle seeds an authored stationary pose.
// Real buttons enter each route. Only a trusted touch on the stock Gas
// button advances each measured window; the intervening road is not driven.
// Opt-in: node tests/landscape-sector-matrix.mjs --sustained-stream
// One continuous trusted Gas hold, City Violet Fang 1500 -> 1720 m.
// Per-submit WebGL counters are scene-wide (not just terrain, not GPU time).
import {streamProbePlugin,streamSummary} from './descent-stream-probe.js'
const sustained=process.argv.includes('--sustained-stream')
const defaults=sustained?{routes:'4',modes:'city',sectors:'middle',station:'1500',metres:'220',fps:'30',resolution:'60'}:{}
const flag=name=>process.argv.find(v=>v.startsWith('--'+name+'='))?.slice(name.length+3)??defaults[name]
const root=fileURLToPath(new URL('../',import.meta.url)),expected=flag('build')
const indices=(flag('routes')??climbs.map(route=>route.index).join(',')).split(',').map(Number)
const modes=(flag('modes')??'city,standalone').split(',')
assert(new Set(indices).size===indices.length&&indices.every(i=>Number.isSafeInteger(i)&&climbByIndex(i)),'unknown/duplicate native route index')
assert(new Set(modes).size===modes.length&&modes.every(mode=>mode==='city'||mode==='standalone'),'unknown/duplicate mode')
const sectors=(flag('sectors')??'early,middle,late').split(',')
assert(new Set(sectors).size===sectors.length&&sectors.every(s=>Object.hasOwn(sectorTargets,s)),'unknown/duplicate sector')
const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
const width=Number(flag('width')??544),height=Number(flag('height')??252),dpr=Number(flag('dpr')??1)
const quality=flag('quality')??'eco',target=flag('fps')??'60',minDistance=Number(flag('metres')??12)
const resolution=Number(flag('resolution')??100),effects=flag('effects')??'auto',aa=flag('aa')??'auto'
const forecasts=(flag('weather')??'clear').split(','),pulls=Number(flag('pulls')??1)
const fixed=flag('station')===undefined?null:Number(flag('station'))
const expectedBuffer=flag('buffer')?.split('x').map(Number)
if(sustained)assert(indices.join()==='4'&&modes.join()==='city'&&sectors.length===1&&fixed===1500&&minDistance===220&&pulls===1&&forecasts.join()==='clear','Sustained gate uses the fixed clean 220 m Violet Fang segment')
assert(Number.isInteger(width)&&Number.isInteger(height)&&width>height&&height>=240&&width<=1920)
assert(Number.isFinite(dpr)&&dpr>=1&&dpr<=3&&Number.isFinite(minDistance)&&minDistance>=12&&minDistance<=(sustained?220:120))
assert(['eco','high','ultra'].includes(quality)&&['30','60','120'].includes(target))
assert(Number.isInteger(resolution)&&resolution>=60&&resolution<=110&&resolution%5===0)
assert(['auto','low','full'].includes(effects)&&['auto','none','fxaa','msaa'].includes(aa))
assert(forecasts.every(x=>['clear','rain'].includes(x))&&new Set(forecasts).size===forecasts.length)
assert(Number.isSafeInteger(pulls)&&pulls>=1&&pulls<=3)
assert(fixed===null||(Number.isSafeInteger(fixed)&&fixed>200&&fixed+minDistance<2300&&
  modes.length===1&&indices.length===1&&sectors.length===1),'A fixed station needs one route, mode and sector')
assert(!expectedBuffer||expectedBuffer.length===2&&expectedBuffer.every(n=>Number.isSafeInteger(n)&&n>0))
const dist=await mkdtemp(join(tmpdir(),'highway-landscape-sectors-'))
let server
try{
 process.env.GITHUB_SHA??=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim()
 await build({root,logLevel:'warn',plugins:[sectorFixture(),...(sustained?[streamProbePlugin()]:[])],build:{outDir:dist,emptyOutDir:true}})
 server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',build:{outDir:dist},
  preview:{host:'127.0.0.1',port:0}})
}catch(error){await rm(dist,{recursive:true,force:true});throw error}
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const errors=[],writes=[],sockets=[],faults=[],rows=[],assetFailures=[]
let browser,ctx,p,touch,weather,stage='load'
const summary=r=>r?{phase:r.phase,resolution:r.resolution,quality:r.quality,target:r.targetFps,load:r.loadLevel,
  view:r.view,city:r.city?.pass,course:r.course?.name,direction:r.course?.direction??r.descent?.direction,
  climb:r.city?.climb,metres:r.metres,speed:r.speed,ticks:r.ticks,hits:r.hits,warps:r.warps,lost:r.lost,
  draws:r.draws,triangles:r.triangles,geometries:r.geometries,shaders:r.shaders,throttle:r.physics?.throttle,
  sections:r.passStream?.resident,built:r.passStream?.built,cityTiles:r.cityResident,frameSamples:r.timingSamples,
  forecast:r.weather?.mode,rain:r.weather?.rain??0,dusk:r.weather?.dusk??0}:null
const logstage=s=>{stage=s;console.error(s)}
const load=async()=>{await p.goto(url,{waitUntil:'domcontentloaded'});await wait(()=>window.highwayReport?.().draws>0)}
const el=id=>p.locator('#'+id)
const tap=id=>el(id).tap()
const wait=(f,a,timeout=90000)=>p.waitForFunction(f,a,{polling:70,timeout})
const capture=()=>p.evaluate(()=>highwayReport())
async function home(){
  const state=await capture()
  if(state.phase==='menu')return
  if(state.phase==='drive')await p.keyboard.press('Escape')
  if((await capture()).phase==='pause'){
    await tap('home')
  }
  await wait(()=>highwayReport().phase==='menu',null,5000).catch(load)
}
async function city(){
  const r=await capture()
  if(r.phase==='drive'&&r.city)return
  await home()
  await tap('city')
  await wait(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
}
async function route(mode,index){
 const name=climbByIndex(index).name
 logstage(mode+' #'+(index+1)+' '+name+' entry')
 if(mode==='city'){
  await city()
  if(sustained)logstage('Violet Fang: City active; opening the pass chooser')
  await tap('cityStop')
  await tap('passView')
  const id=climbByIndex(index).id
  const listing=p.locator('#passList button[data-pass="'+id+'"]')
  await listing.tap()
  await tap('passSummit')
  if(sustained)logstage('Violet Fang: Summit requested')
 } else{
  await home()
  await tap('downhill')
  await p.locator('#summits nav button[data-side="1"]').tap()
  await p.locator('#summits div button').filter({hasText:name}).tap()
 }
 await wait(({mode,name})=>{
  const r=highwayReport()
  return r.phase==='drive'&&r.draws>0&&(mode==='city'?r.city?.pass===name&&!r.city.map:r.course?.name===name&&r.course.direction===1)
 },{mode,name})
 for(const sector of sectors){
  const sample=fixed===null?authoredStart(index,sector):{station:fixed,section:tougeCourse(1,index).section(fixed).name}
  for(let pull=0;pull<pulls;pull++){
   if(sustained)logstage('Violet Fang: seeding the fixed mid-route pose')
   const frame=await p.evaluate(station=>window.__landscapeFixture.place(station),sample.station)
   await wait(old=>window.__landscapeFixture.frame()>old,frame)
   await motion(mode,index,name,{...sample,sector,frame},pull===0?'first-sector-visit':'same-tab-repeat',pull+1)
  }
 }
}
async function motion(mode,index,name,fixture,residency,pull){
 const before=await capture()
 const beforeTouch=await p.evaluate(()=>window.__landscapeGasPresses)
 const start=mode==='city'?crest-before.city.climb:before.metres
 let prev,held
 logstage([weather,mode,'#'+(index+1),name,fixture.sector,residency,pull,'motion'].join(' '))
 const gas=await el('gas').boundingBox()
 assert(gas,'Gas must be visible in the landscape ride')
 const x=gas.x+gas.width/2,y=gas.y+gas.height/2
 assert(await el('gas').evaluate((node,[x,y])=>node.contains(document.elementFromPoint(x,y)),[x,y]),'Gas target is covered')
 if(sustained)await p.evaluate(()=>window.__streamProbe.arm())
 let stream
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
 try{
  const progress=({mode,name,start,crest,distance})=>{
   const r=highwayReport()
   if(r.phase!=='drive'||(mode==='city'?r.city?.pass:r.course?.name)!==name)return false
   return r.speed>1&&(r.physics?.throttle??0)>.05&&
    (mode==='city'?crest-r.city.climb:r.metres)>=start+distance
  }
  await wait(progress,{mode,name,start,crest,distance:5})
  prev=await capture()
  await wait(progress,{mode,name,start,crest,distance:minDistance})
  held=await capture()
  if(sustained){
   const {frames,callbacks,overflow}=await p.evaluate(()=>window.__streamProbe.stop())
   assert(!overflow&&frames.length>=8,'Incomplete streaming frame sample')
   stream=streamSummary(frames,callbacks)
   assert(callbacks.length>=frames.length&&stream.wallClock.longestDrawGaps.length===3,'Missing callback observations')
   for(const g of stream.wallClock.longestDrawGaps){
    const measured=g.previousDrawMs+g.simMs+g.hudMs+g.otherCallbackMs+g.outsideObservedCallbackMs
    assert(Math.abs(measured-g.gapMs)<.01,'Callback wall-time partition does not match the draw gap')
   }
   assert(stream.crossed120mBoundaries>=2&&stream.advance>=minDistance-5&&stream.backtrack<.02,'Not a continuous mid-descent sample')
   // A single route has twenty 120 m terrain sections. Each City section
   // has terrain, lamps and a road deck; leave room for overlay/ride buffers.
   assert(stream.minResident>0&&stream.maxResident<=20,'Unbounded single-view terrain residency')
   assert(stream.maxGeometry-stream.minGeometry<=3*20+16,'Unbounded geometry growth during one descent')
   assert(stream.buildFrames.length&&Object.values(stream.groups).some(g=>g.uploadBytes>0),'No live build or geometry upload measured')
  }
 }finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
 const after=await capture()
 const afterTouch=await p.evaluate(()=>window.__landscapeGasPresses)
 assert.equal(afterTouch,beforeTouch+1,'Expected one trusted touch on the native Gas button')
 const advance=(mode==='city'?crest-after.city.climb:after.metres)-start
 assert.equal(after.phase,'drive')
 assert.equal(after.view,'chase')
 assert.equal(after.lost,false)
 assert(after.ticks>before.ticks&&advance>=minDistance&&after.draws>0&&after.triangles>0)
 assert.equal(after.hits,before.hits)
 assert.equal(after.warps,before.warps)
 assert.equal(after.quality,quality)
 assert.equal(after.targetFps,Number(target))
 assert.equal(after.loadLevel,0)
 assert(Math.abs(start-fixture.station)<.35,'Fixture drifted from its seed before Gas')
 assert(before.speed<.5,'Fixture must start near rest')
 for(const sample of [before,prev,held,after]){
  assert.equal(sample.phase,'drive')
  assert.equal(mode==='city'?sample.city?.pass:sample.course?.name,name)
  assert.equal((mode==='city'?sample.descent:sample.course)?.direction,1)
  assert.equal(sample.warps,before.warps)
  assert.equal(sample.weather?.mode,weather)
  assert.equal(sample.weather?.rain??0,weather==='rain'?1:0)
 }
 for(const sample of [prev,held])assert(sample.physics?.throttle>.05,'Gas not held in the measured window')
 assert(await p.evaluate(f=>window.__landscapeFixture.frame()>f,fixture.frame),'No browser render after seed')
 assert.deepEqual(after.resolution,before.resolution)
 const buffer=await p.evaluate(()=>{
  const canvas=document.getElementById('canvas'),gl=canvas.getContext('webgl2')
  return {css:[innerWidth,innerHeight],dpr:devicePixelRatio,physical:[gl.drawingBufferWidth,gl.drawingBufferHeight],
    landscape:matchMedia('(orientation: landscape)').matches}
 })
 assert.deepEqual(buffer.physical,after.resolution)
 if(expectedBuffer)assert.deepEqual(buffer.physical,expectedBuffer)
 assert.deepEqual(buffer.css,[width,height])
 assert.equal(buffer.dpr,dpr)
 assert(buffer.landscape)
 const row={build:after.build,index,name,mode,start,advance,buffer,weather,residency,pull,trustedGas:true,...(stream?{stream}:{}),
  fixture:{kind:'seeded-sector',sector:fixture.sector,station:fixture.station,section:fixture.section},
  before:summary(before),motion1:summary(prev),motion2:summary(held),after:summary(after)}
 rows.push(row)
 console.log(JSON.stringify(row))
}
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
  ignoreDefaultArgs:process.argv.includes('--enable-platform-shm')?['--disable-dev-shm-usage']:undefined,
  args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
 for(const forecast of forecasts){
  weather=forecast
  ctx=await browser.newContext({...phone,viewport:{width,height},deviceScaleFactor:dpr,serviceWorkers:'block'})
  await ctx.route('**/*',r=>{
   const req=r.request(),allowed=['GET','HEAD'].includes(req.method())
   if(!allowed)writes.push(req.method())
   return allowed&&new URL(req.url()).origin===origin?r.continue():r.abort('blockedbyclient')
  })
  await ctx.routeWebSocket('**/*',s=>{sockets.push(s.url());s.close()})
  await ctx.addInitScript(({found,quality,target,weather,resolution,effects,aa})=>{
   Object.defineProperty(navigator,'onLine',{value:false})
   Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
   Object.defineProperty(navigator,'standalone',{value:true})
   window.__landscapeGasPresses=0
   document.addEventListener('pointerdown',e=>{
    if(e.isTrusted&&e.pointerType==='touch'&&e.target.closest?.('#gas'))window.__landscapeGasPresses++
   },{capture:true})
   const key='highway.afterglow.v1'
   if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',quality,weather,rainFX:true,
    muted:true,smooth:false,showLeader:false,variant:29,view:'chase',handling:'sport',control:'touch',
    cityChallenges:false,passCamera:false,graphics:{adaptiveQuality:false,telemetry:false,target,resolution,effects,aa}}))
   localStorage.setItem('highway.city.explore1',found)
  },{found:climbs.map(g=>g.id).join('|'),quality,target,weather,resolution,effects,aa})
  p=await ctx.newPage()
  touch=await ctx.newCDPSession(p)
  p.setDefaultTimeout(60000)
  p.on('crash',()=>errors.push('Chromium renderer crashed'))
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400&&new URL(r.url()).origin===origin)assetFailures.push(r.url())})
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await load()
  if(sustained)assert.deepEqual(errors,[],'Check test instrumentation before entering the City')
  const report=await capture()
  if(expected)assert(report.build.startsWith(expected),'unexpected release revision')
  assert.equal(report.loadLevel,0)
  console.error('Loaded',report.build,report.resolution,'landscape',width,height,dpr,quality,target,weather)
  for(const mode of modes)for(const index of indices){
    try{await route(mode,index)}
    catch(error){
      const note=await el('notice').textContent().catch(()=>null)
      const x={stage,error:error.message,report:summary(await capture().catch(()=>null)),note}
      console.error(x);faults.push(x)
      await home().catch(load)
    }
  }
  await ctx.close()
  ctx=null
 }
 assert.deepEqual([errors,writes,sockets,assetFailures],[[],[],[],[]])
 assert.deepEqual(faults,[])
 assert.equal(rows.length,modes.length*indices.length*sectors.length*forecasts.length*pulls)
 console.error('PASS',rows.length,'seeded local landscape sectors, trusted Gas, no writes/sockets/errors')
}finally{
 await ctx?.close()
 await browser?.close()
 await server.close()
 await rm(dist,{recursive:true,force:true})
}

function sectorFixture(){
 return {name:'landscape-sectors-fixture',enforce:'pre',transform(code,id){
  if(!id.split('?')[0].endsWith('/src/main.js'))return
  return `import {ridgePoint as sectorRidgePoint} from './city/ridge-road.js'
`+code+`
window.__landscapeFixture={
 frame:()=>world.renderer.info.render.frame,
 place(station){
  // The HTML release and its normal entry acceptance never install this.
  // Limit substitutions to an offline, stationary practice starting pose.
  if(!(station>200&&station<2300)||phase!=='drive'||saved.quickMode!=='solo'||race.match||race.openLAN)
   throw Error('Sector fixture requires a local mountain drive')
  const gate=race.city?ridgeOf(race.player):null
  if(gate){
   const lane=sectorRidgePoint(gate,crest-station,0)
   lane.azimuth+=Math.PI
   if(!race.travel(gate.id,0,lane))throw Error('Invalid authored City sector')
  }else if(race.course?.direction===1&&race.pass?.event==='practice'){
   resetPassCar(race,true,0)
   race.player.s=station
   race.curvature=race.course.curvature(station)
  }else throw Error('Sector fixture requires native Downhill practice')
  input.clear()
  clock.reset()
  stats.reset()
  standings.tick(race)
  if(race.player.v!==0)throw Error('Sector fixture must be seeded at rest')
  dirtyFrame=true
  return world.renderer.info.render.frame
 }
}
`
 }}
}
