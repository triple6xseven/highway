import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {chromium,devices} from 'playwright'
import {build,preview} from 'vite'
import {localRelay} from './local-relay.js'

// Real menu, lazy City module, local Worker relay, physics and WebGL.
// --direct-control uses the same scene with the synchronous fallback.
// --partial-cancel additionally leaves after real City GL slots have been primed.
const root=fileURLToPath(new URL('../',import.meta.url))
const out=resolve(root,'.local/city-cold-peer')
const direct=process.argv.includes('--direct-control'),partial=process.argv.includes('--partial-cancel')
assert(!(direct&&partial),'Run the partial cancellation and timing control separately')
process.env.VITE_HIGHWAY_BRIDGE='ws://127.0.0.1:45841/v1/'
await build({root,logLevel:'error',build:{outDir:out,emptyOutDir:true},plugins:[{
  name:'measure-city-foreground-entry',
  transform(code,id){
    if(id.endsWith('/src/city-scene-preparation.js')){
      const mark='const stage=stages.next()',buildMark='const token=owner={}'
      for(const anchor of [mark,buildMark])assert.equal(code.split(anchor).length,2)
      return code.replace(buildMark,buildMark+';if(globalThis.cityJoinProbe)globalThis.cityJoinProbe.builds++').replace(mark,`
        const probe=globalThis.cityJoinProbe
        if(probe?.holdPrime&&probe.handles.Buffer.created>=60){probe.heldAfterPrime++;return false}
        let stage
        if(probe)probe.inStage=true
        try{stage=stages.next()}finally{if(probe){probe.inStage=false;probe.stages++}}
      `)
    }
    if(id.endsWith('/src/main.js')){
      const mark='const city=world.requestCityVisuals(6)'
      assert.equal(code.split(mark).length,2)
      return code.replace(mark,`const probe=globalThis.cityJoinProbe,stepBefore=probe?.stages??0,
        start=probe?performance.now():0,city=world.requestCityVisuals(${direct?0:6})
        if(probe&&(city!=='ready'||probe.stages!==stepBefore))
          probe.calls.push({status:city,steps:probe.stages-stepBefore,ticks:clock.ticks,at:start,ms:performance.now()-start})`)
    }
  }
}]})
const previewServer=await preview({root,configFile:false,base:'/highway/',logLevel:'error',build:{outDir:out},
  preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=previewServer.resolvedUrls.local,origin=new URL(url).origin
const {upgrade}=await localRelay(),issues=[],requests=[]
const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
let release,held=false,browser
const gate=new Promise(resolve=>{release=resolve})
const tap=(p,id)=>p.locator('#'+id).tap()
const wait=(p,fn,data)=>p.waitForFunction(fn,data,{timeout:85000,polling:50})
const state=p=>p.evaluate(()=>highwayReport())
const summary=p=>p.evaluate(()=>({stages:cityJoinProbe.stages,builds:cityJoinProbe.builds,
  handles:cityJoinProbe.handles,calls:cityJoinProbe.calls}))
const endpoint=/^ws:\/\/127\.0\.0\.1:45841\/v1\/[a-f0-9]{32}\/[a-z0-9]+$/
const visuals=/\/assets\/view-[^/]+\.js$/
async function profile(name,guest=false){
  const c=await browser.newContext({...phone,viewport:{width:720,height:360},deviceScaleFactor:1,serviceWorkers:'block'})
  const p=await c.newPage()
  p.setDefaultTimeout(75000)
  p.on('pageerror',err=>issues.push([name,err.message]))
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))issues.push([name,m.text()])})
  await c.route('**/*',async r=>{
    const u=new URL(r.request().url())
    if(u.origin!==origin||r.request().method()!=='GET')return r.abort('blockedbyclient')
    if(guest&&visuals.test(u.pathname)){
      requests.push(u.pathname)
      held=true
      await gate
    }
    return r.continue()
  })
  await c.routeWebSocket(/^ws[s]?:\/\//,ws=>endpoint.test(ws.url())?upgrade(ws):ws.close())
  await c.addInitScript(({name,guest,partial})=>{
    if(guest){
      const probe=globalThis.cityJoinProbe={stages:0,builds:0,calls:[],holdPrime:false,heldAfterPrime:0,handles:{}}
      if(partial)for(const kind of ['Buffer','Texture','Framebuffer','Renderbuffer','VertexArray']){
        const gl=WebGL2RenderingContext.prototype,rawCreate=gl['create'+kind],rawDelete=gl['delete'+kind]
        const stats=probe.handles[kind]={created:0,deleted:0},handles=new WeakSet()
        gl['create'+kind]=function(...args){
          const handle=rawCreate.apply(this,args)
          if(handle&&probe.inStage){handles.add(handle);stats.created++}
          return handle
        }
        gl['delete'+kind]=function(handle){
          if(handles.delete(handle))stats.deleted++
          return rawDelete.call(this,handle)
        }
      }
    }
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({nick:name,muted:true,
      quality:'eco',quickMode:'global',globalGroup:'CITYCOLDPEERQA',shareVisits:false,
      cityChallenges:false,showLeader:false,graphics:{adaptiveQuality:false,target:'30'}}))
    globalThis.RTCPeerConnection=class {constructor(){throw Error('Local Global fixture must not open WebRTC')}}
  },{name,guest,partial})
  await p.goto(url)
  await wait(p,()=>window.highwayReport?.().draws>0)
  await tap(p,'online')
  await wait(p,()=>highwayReport().phase==='room')
  return p
}
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
      '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const host=await profile('City Host')
  await tap(host,'ruleToggle')
  await host.locator('#format button[data-len="-5"]').tap()
  await tap(host,'startOpen')
  await wait(host,()=>{const r=highwayReport();return r.phase==='drive'&&!!r.city&&r.openLAN&&r.drivers===1&&r.cityResident>0})
  const guest=await profile('City Guest',true)
  const room=()=>guest.locator('#nearbyRooms button').filter({hasText:'City Host'})
  assert.equal(requests.length,0,'Cold lobby must not prepare City until joining')
  console.log('Cold guest: discover host and enter the real open-ride route')
  await room().tap()
  await wait(guest,()=>highwayReport().phase==='drive'&&cityJoinProbe.calls.length>=3)
  assert(held&&requests.length===1)
  const pending=await summary(guest),first=await state(guest)
  assert.equal(pending.stages,0)
  assert.equal(first.cityResident,0)
  assert(pending.calls.every(r=>r.status==='pending'&&r.ticks===first.ticks),'Do not simulate before City visuals')
  await tap(guest,'rideSocial')
  await guest.locator('#rideLeave:visible').tap()
  await wait(guest,()=>highwayReport().phase==='room'&&!highwayReport().city)
  const stopped=await summary(guest),response=guest.waitForResponse(r=>visuals.test(new URL(r.url()).pathname))
  release()
  await (await response).finished()
  await guest.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  assert.deepEqual(await summary(guest),stopped,'Late import must not resume a canceled ride')
  assert.equal((await state(guest)).phase,'room')
  await wait(host,()=>highwayReport().drivers===1&&highwayReport().cityResident>0)
  const beforeHost=await state(host)
  let abandonedPartial
  if(partial){
    console.log('Cold guest: leave after actual CPU work and one batch of reserved City GL names')
    await guest.evaluate(()=>{cityJoinProbe.holdPrime=true})
    await tap(guest,'lanRefresh')
    await room().tap()
    await wait(guest,()=>highwayReport().phase==='drive'&&cityJoinProbe.heldAfterPrime>=3)
    const atPrime=await summary(guest)
    assert.equal(atPrime.builds,1)
    assert.equal(atPrime.handles.Buffer.created,60)
    assert(atPrime.stages>324&&atPrime.calls.some(r=>r.status==='pending'&&r.steps>0))
    assert.equal((await state(guest)).cityResident,0)
    await tap(guest,'rideSocial')
    await guest.locator('#rideLeave:visible').tap()
    await wait(guest,()=>highwayReport().phase==='room'&&!highwayReport().city)
    abandonedPartial=await summary(guest)
    await guest.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    assert.deepEqual(await summary(guest),abandonedPartial,'Abandoned partial City must stop allocating or advancing')
    assert.deepEqual(abandonedPartial.handles,atPrime.handles)
    assert.equal(abandonedPartial.stages,atPrime.stages)
    await wait(host,()=>highwayReport().drivers===1&&highwayReport().cityResident>0)
    await guest.evaluate(()=>{cityJoinProbe.holdPrime=false})
  }
  console.log('Cold guest: rejoin after late import; scene builds only on the owned attempt')
  await guest.evaluate(()=>{cityJoinProbe.calls.length=0})
  await tap(guest,'lanRefresh')
  await room().tap()
  await wait(guest,()=>{const r=highwayReport();return r.phase==='drive'&&!!r.city&&r.cityResident>0&&r.openLAN&&r.drivers===2&&r.networkPath==='bridge'})
  await wait(host,()=>highwayReport().drivers===2&&highwayReport().openLAN)
  const resumed=await summary(guest),entry=resumed.calls.filter(r=>r.steps>0)
  assert(resumed.stages>=324,'Exercise the real renderer, not a stub scene')
  assert.equal(resumed.builds,1,'Do not start a second City generator on the same renderer')
  if(abandonedPartial)assert.deepEqual(resumed.handles,abandonedPartial.handles,'Reuse the reserved buffer and VAO names instead of allocating them twice')
  assert(entry.length>0&&entry.at(-1).status==='ready')
  if(direct)assert.equal(entry.length,1,'Control must use one immediate build')
  else assert((partial||entry.length>1)&&entry.slice(0,-1).every(r=>r.status==='pending'),
    'CPU work must yield across presentation callbacks')
  assert(entry.every(r=>r.ticks===entry[0].ticks),'A replacement drive waits for the real ready scene too')
  assert.equal(requests.length,1,'Rejoin reuses the loaded import')
  const before=await state(guest)
  await guest.keyboard.down('w')
  try{await wait(guest,t=>{const r=highwayReport();return r.ticks>t&&r.speed>1&&r.drivers===2&&!r.lost},before.ticks)}
  finally{await guest.keyboard.up('w')}
  const afterHost=await state(host)
  assert(afterHost.rideTime>=beforeHost.rideTime,'Do not restart the moving host')
  assert.deepEqual(issues,[])
  console.log(JSON.stringify({mode:direct?'immediate control':partial?'sliced partial cancellation':'sliced foreground',
    cancelledBeforeStages:stopped.stages,cancelledPartial:abandonedPartial&&{stages:abandonedPartial.stages,handles:abandonedPartial.handles},
    builds:resumed.builds,steps:resumed.stages,calls:entry.length,maxSteps:Math.max(...entry.map(r=>r.steps)),
    maxCallMs:Math.round(Math.max(...entry.map(r=>r.ms))*10)/10,
    totalPrepareCallMs:Math.round(entry.reduce((sum,r)=>sum+r.ms,0)*10)/10,
    readyWallMs:Math.round((entry.at(-1).at+entry.at(-1).ms-resumed.calls[0].at)*10)/10,continuedDriving:true,
    limits:'One local Chromium/SwiftShader sample, not iPhone FPS.'}))
}finally{release();await browser?.close();await previewServer.close()}
