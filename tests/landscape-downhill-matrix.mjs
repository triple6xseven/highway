import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {fileURLToPath} from 'node:url'
import {climbs,climbByIndex,crest} from '../src/city/climbs.js'
import {mountainRoutes} from '../src/mountain-contract.js'

// Build first; no live relay or player data. JSON lines are structural
// receipts through the native menus, not phone FPS. Full viewport wet City:
// --modes=city --routes=4,10 --width=896 --height=414 --dpr=2 --weather=rain --effects=full --metres=32
const flag=name=>process.argv.find(v=>v.startsWith('--'+name+'='))?.slice(name.length+3)
const root=fileURLToPath(new URL('../',import.meta.url)),expected=flag('build')
const modes=(flag('modes')??'city,standalone').split(',')
assert(new Set(modes).size===modes.length&&modes.every(mode=>mode==='city'||mode==='standalone'),'unknown/duplicate mode')
const routes={city:climbs,standalone:mountainRoutes}
const routeAt=(mode,index)=>mode==='city'?climbByIndex(index):mountainRoutes[index]
const selection=flag('routes')?.split(',').map(Number)
const expectedRoutes=flag('expected-routes')
if(expectedRoutes!==undefined)assert.equal(modes.length,1,'expected route count applies to one entry mode')
const indices=Object.fromEntries(modes.map(mode=>{
 const catalog=routes[mode],list=selection??catalog.map(route=>route.index)
 assert(new Set(list).size===list.length&&list.every(i=>Number.isSafeInteger(i)&&routeAt(mode,i)),'unknown/duplicate '+mode+' route index')
 if(expectedRoutes!==undefined){
  assert.equal(catalog.length,Number(expectedRoutes),'unexpected landscape route catalog size')
  assert.equal(list.length,catalog.length,'release matrix must cover every route')
 }
 return [mode,list]
}))
const usePlatformShm=process.env.CHROMIUM_USE_SHM==='1'
// The wide wet City gate verifies rendering, touch and physics rather than
// CI software-renderer throughput. Leave ordinary and standalone
// runs on native frame time; the deliberate slow-phone gate is separate.
function installHealthyFrameClock(){
 const realFrame=requestAnimationFrame.bind(window)
 let stamp,now=performance.now()
 window.requestAnimationFrame=callback=>realFrame(t=>{
  if(stamp!==t){
   // Preserve the actual cadence until the runner drops below 10 Hz.
   now+=stamp===undefined?1000/60:Math.min(100,t-stamp)
   stamp=t
  }
  callback(now)
 })
}
const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
const width=Number(flag('width')??544),height=Number(flag('height')??252),dpr=Number(flag('dpr')??1)
const quality=flag('quality')??'eco',target=flag('fps')??'60',minDistance=Number(flag('metres')??12)
const weather=flag('weather')??'clear',effects=flag('effects')??'auto',pc=flag('pc')==='true'
assert(Number.isInteger(width)&&Number.isInteger(height)&&width>height&&height>=240&&width<=1920)
assert(Number.isFinite(dpr)&&dpr>=1&&dpr<=3&&Number.isFinite(minDistance)&&minDistance>=12&&minDistance<=120)
assert(['eco','high','ultra'].includes(quality)&&['30','60','120'].includes(target))
assert(['clear','rain'].includes(weather)&&['auto','low','full'].includes(effects))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const errors=[],writes=[],sockets=[],faults=[],rows=[],responses=[],rivalWorkers=[]
let browser,ctx,p,touch,stage='load'
const summary=r=>r?{phase:r.phase,resolution:r.resolution,quality:r.quality,graphicsPreset:r.graphicsPreset,pcEffects:r.pcEffects,target:r.targetFps,load:r.loadLevel,
  view:r.view,forecast:r.weather?.mode,rain:r.weather?.rain??0,dusk:r.weather?.dusk??0,rainFx:r.weather?.fx,
  city:r.city?.pass,course:r.course?.name,direction:r.course?.direction??r.descent?.direction,
  climb:r.city?.climb,metres:r.metres,speed:r.speed,throttle:r.physics?.throttle,ticks:r.ticks,hits:r.hits,warps:r.warps,lost:r.lost,
  draws:r.draws,triangles:r.triangles,geometries:r.geometries,shaders:r.shaders,
  sections:r.passStream?.resident,built:r.passStream?.built,cityTiles:r.cityResident,frameSamples:r.timingSamples}:null
const logstage=s=>{stage=s;console.error(s)}
const load=async()=>{await p.goto(url,{waitUntil:'domcontentloaded'});await wait(()=>window.highwayReport?.().draws>0)}
const el=id=>p.locator('#'+id)
const tap=id=>el(id).tap()
const wait=(f,a,timeout=32000)=>p.waitForFunction(f,a,{polling:70,timeout})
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
  await wait(()=>highwayReport().phase==='drive'&&!!highwayReport().city,undefined,75000)
}
async function route(mode,index){
 const name=routeAt(mode,index).name
 logstage(mode+' #'+(index+1)+' '+name+' entry')
 if(mode==='city'){
  await city()
  await tap('cityStop')
  await tap('passView')
  const id=climbByIndex(index).id
  const listing=p.locator('#passList button[data-pass="'+id+'"]')
  await listing.tap()
  await tap('passSummit')
 } else{
  await home()
  await tap('downhill')
  await p.locator('#summits nav button[data-side="1"]').tap()
  await p.locator('#summits div button').filter({hasText:name}).tap()
 }
 await wait(({mode,name})=>{
  const r=highwayReport()
  return r.phase==='drive'&&r.draws>0&&(mode==='city'?r.city?.pass===name&&!r.city.map:r.course?.name===name&&r.course.direction===1)
 },{mode,name},55000)
 const before=await capture()
 if(pc){assert.equal(before.graphicsPreset,'pc');assert.equal(before.pcEffects,effects!=='low')}
 const start=mode==='city'?crest-before.city.climb:before.metres
 const targetStation=Math.max(start,mode==='city'?0:start)+minDistance
 let prev=before,after
 const motion=({mode,name,crest,station})=>{
  const r=highwayReport(),city=mode==='city'
  return r.phase==='drive'&&r.speed>1&&r.physics.throttle>.05&&
   (city?r.city?.pass===name&&!r.city.map&&!r.city.reverse:r.course?.name===name&&r.course.direction===1)&&
   (city?crest-r.city.climb:r.metres)>=station
 }
 logstage(mode+' #'+(index+1)+' '+name+' motion')
 const gas=await el('gas').boundingBox()
 assert(gas,'Gas must be visible in the landscape ride')
 const x=gas.x+gas.width/2,y=gas.y+gas.height/2
 assert(await el('gas').evaluate((node,[x,y])=>node.contains(document.elementFromPoint(x,y)),[x,y]),'Gas target is covered')
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
 try{
  await wait(motion,{mode,name,crest,station:start+Math.min(5,minDistance*.5)})
  prev=await capture()
  await wait(motion,{mode,name,crest,station:targetStation})
  after=await capture()
 }finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
 const advance=(mode==='city'?crest-after.city.climb:after.metres)-start
 assert.equal(after.phase,'drive')
 assert.equal(after.view,'chase')
 assert.equal(after.lost,false)
 assert(after.ticks>before.ticks&&after.timingSamples>0&&after.draws>0&&after.triangles>0)
 for(const r of [prev,after]){
  assert(r.physics.throttle>.05,'Touch throttle must reach physics while held')
  if(mode==='city'){
   assert.equal(r.city?.pass,name)
   assert(!r.city.reverse)
   assert.equal(r.weather?.mode,weather)
   assert.equal(r.weather?.rain??0,weather==='rain'?1:0)
   if(weather==='rain')assert(r.weather.fx&&r.weather.dusk>=.8,'Full rain preset must include its darker lighting and FX')
  }else{
   assert.equal(r.course?.name,name)
   assert.equal(r.course.direction,1)
  }
 }
 assert((mode==='city'?crest-after.city.climb:after.metres)>=targetStation)
 assert.equal(after.hits,before.hits)
 assert.equal(after.warps,before.warps)
 assert.equal(after.quality,quality)
 assert.equal(after.loadLevel,0)
 assert.equal(after.targetFps,Number(target))
 assert.deepEqual(after.resolution,before.resolution)
 const buffer=await p.evaluate(()=>{
  const canvas=document.getElementById('canvas'),gl=canvas.getContext('webgl2')
  return {css:[innerWidth,innerHeight],dpr:devicePixelRatio,physical:[gl.drawingBufferWidth,gl.drawingBufferHeight],
    landscape:matchMedia('(orientation: landscape)').matches}
 })
 assert.deepEqual(buffer.physical,after.resolution)
 assert.deepEqual(buffer.css,[width,height])
 assert.equal(buffer.dpr,dpr)
 assert(buffer.landscape)
 const row={build:after.build,index,name,mode,start,advance,buffer,before:summary(before),motion1:summary(prev),motion2:summary(after)}
 rows.push(row)
 console.log(JSON.stringify(row))
}
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
  ignoreDefaultArgs:usePlatformShm?['--disable-dev-shm-usage']:undefined,args:['--enable-webgl',
  '--enable-unsafe-swiftshader','--use-angle=swiftshader',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
 ctx=await browser.newContext({...phone,viewport:{width,height},deviceScaleFactor:dpr,serviceWorkers:'block'})
 await ctx.route('**/*',r=>{
  const req=r.request(),allowed=['GET','HEAD'].includes(req.method())
  if(!allowed)writes.push(req.method())
  return allowed&&new URL(req.url()).origin===origin?r.continue():r.abort('blockedbyclient')
 })
 await ctx.routeWebSocket('**/*',s=>{sockets.push(s.url());s.close()})
 if(modes.length===1&&modes[0]==='city'&&weather==='rain')await ctx.addInitScript(installHealthyFrameClock)
 await ctx.addInitScript(({found,quality,target,weather,effects,pc})=>{
  Object.defineProperty(navigator,'onLine',{value:false})
  Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
  Object.defineProperty(navigator,'standalone',{value:true})
  const key='highway.afterglow.v1'
  if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',quality,weather,rainFX:true,
   // Even a saved opt-in from the previous release must not bring back a live rival.
   muted:true,smooth:false,showLeader:false,raceReflex:true,variant:29,view:'chase',handling:'sport',control:'touch',
   cityChallenges:false,passCamera:false,graphics:{adaptiveQuality:false,telemetry:false,target,effects,pc}}))
  localStorage.setItem('highway.city.explore1',found)
 },{found:climbs.map(g=>g.id).join('|'),quality,target,weather,effects,pc})
 p=await ctx.newPage()
 touch=await ctx.newCDPSession(p)
 p.setDefaultTimeout(30000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('worker',worker=>{
   if(/\/reflex-rival-worker(?:[-.]|$)/.test(new URL(worker.url()).pathname))rivalWorkers.push(worker.url())
 })
 p.on('response',r=>{if(new URL(r.url()).origin===origin&&r.status()>=400)responses.push([r.status(),new URL(r.url()).pathname])})
 p.on('crash',()=>errors.push('Chromium renderer crashed'))
 p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
 await load()
 const report=await capture()
 if(expected)assert(report.build.startsWith(expected),'unexpected release revision')
 assert.equal(report.loadLevel,0)
 if(pc){assert.equal(report.graphicsPreset,'pc');assert.equal(report.pcEffects,effects!=='low')}
 console.error('Loaded',report.build,report.resolution,'landscape',width,height,dpr,quality,target,weather,effects)
 for(const mode of modes)for(const index of indices[mode]){
   try{await route(mode,index)}
   catch(error){
     const x={stage,error:error.message,report:summary(await capture().catch(()=>null))}
     console.error(x);faults.push(x)
     await home().catch(load)
   }
 }
 assert.deepEqual([errors,writes,sockets,responses],[[],[],[],[]])
 assert.deepEqual(faults,[])
 assert.deepEqual(rivalWorkers,[],'No live rival worker in a normal timed pass')
 assert.equal(rows.length,modes.reduce((n,mode)=>n+indices[mode].length,0))
 console.error('PASS',rows.length,'local landscape routes, no writes/sockets/errors')
}finally{
 await ctx?.close()
 await browser?.close()
 await server.close()
}
