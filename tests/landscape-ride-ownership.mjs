import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {dirname,resolve} from 'node:path'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

// Opt-in, local-only check of a packaged game (no new browser workflow).
// HIGHWAY_LIFECYCLE_DIST=dist HIGHWAY_LIFECYCLE_BUILD=<git SHA, 10+ chars> node tests/landscape-ride-ownership.mjs
// Controlled visibility/BFCache event ordering + real Chromium freeze/thaw, not an iPhone thermal or FPS test.
const out=resolve(process.env.HIGHWAY_LIFECYCLE_DIST??'dist'),build=process.env.HIGHWAY_LIFECYCLE_BUILD??''
assert.match(build,/^[a-f0-9]{10,40}$/, 'Supply the expected packaged build')
const sw=await readFile(resolve(out,'sw.js'),'utf8'),assets=JSON.parse(/^const ASSETS = (\[.*\])$/m.exec(sw)[1])
for(const [path,digest] of assets)
  assert.equal('sha256-'+createHash('sha256').update(await readFile(resolve(out,path))).digest('base64'),digest,path)
const server=await preview({root:dirname(out),configFile:false,base:'/highway/',logLevel:'error',
  build:{outDir:out},preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({...phone,viewport:{width:667,height:375},deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort())
  await ctx.routeWebSocket('**/*',s=>s.close())
  await ctx.addInitScript(()=>{
    let hidden=false
    const f=window.rideOwner={draws:0,uploads:0,losses:0,
      visible(value){hidden=!value;document.dispatchEvent(new Event('visibilitychange'))},
      edge(type,persisted=true){window.dispatchEvent(new PageTransitionEvent(type,{persisted}))}}
    Object.defineProperty(document,'hidden',{get:()=>hidden})
    Object.defineProperty(document,'visibilityState',{get:()=>hidden?'hidden':'visible'})
    const gl=WebGL2RenderingContext.prototype
    for(const [count,ops] of [
      ['draws',['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']],
      ['uploads',['bufferData','bufferSubData','texImage2D','texSubImage2D']]])
      for(const op of ops){const original=gl[op];gl[op]=function(...args){f[count]++;return original.apply(this,args)}}
    addEventListener('webglcontextlost',()=>f.losses++,true)
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'high',view:'chase',control:'touch',
      analog:{control:'arrows'},muted:true,weather:'clear',cityChallenges:false,graphics:{adaptiveQuality:false,target:'30'}}))
  })
  const p=await ctx.newPage(),cdp=await ctx.newCDPSession(p),errors=[],rows=[]
  let loads=0,terminal=false
  p.on('domcontentloaded',()=>loads++);p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(/OUT_OF_MEMORY|INVALID_(?:OPERATION|VALUE|ENUM)|Shader Error/i.test(m.text())||
    !terminal&&/Context Lost/i.test(m.text()))errors.push(m.text())})
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{polling:150,timeout:30000}),tap=s=>p.locator(s).tap()
  const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  await p.goto(addr);await wait(()=>window.highwayReport?.().draws>0)
  assert.equal(await p.evaluate(()=>highwayReport().build),build.slice(0,10))
  for(const [i,name] of ['Highway','City','Midnight Touge','Highway','City','Midnight Touge'].entries()){
    await tap(name==='Highway'?'#arcade':name==='City'?'#city':'#downhill')
    if(name==='Midnight Touge'){
      await tap('#summits nav button[data-side="1"]')
      await p.locator('#summits div button').filter({hasText:name}).tap()
    }
    await wait(name=>{const r=highwayReport();return r.phase==='drive'&&r.draws>0&&
      (name==='Highway'?!r.city&&!r.course:name==='City'?r.cityResident>0:r.course?.name===name&&r.passStream?.resident>0)},name)
    const begin=await p.evaluate(()=>{const r=highwayReport();return {ticks:r.ticks,m:r.metres,cx:r.city?.x,cz:r.city?.z,res:r.resolution}})
    const pedal=await p.locator('#gas').evaluate(el=>{
      const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
      if(!r.width||!el.contains(document.elementFromPoint(x,y)))throw Error('Gas is covered')
      return {id:1,x,y}
    })
    await touch('touchStart',[pedal])
    try{await wait(b=>{const r=highwayReport();return r.physics.throttle>.05&&r.ticks>=b.ticks+120&&
      (r.city?Math.hypot(r.city.x-b.cx,r.city.z-b.cz):Math.abs(r.metres-b.m))>2},begin)}
    finally{await touch('touchEnd',[])}
    const ride=await p.evaluate(()=>{const r=highwayReport();return {ticks:r.ticks,tiles:r.cityResident,bytes:r.cityStream?.liveBytes??0,
      res:r.resolution,quality:r.quality,adaptive:r.adaptiveQuality}})
    if(name!=='City'){assert.equal(ride.tiles,0);assert.equal(ride.bytes,0)}
    assert.deepEqual(ride.res,begin.res);assert.equal(ride.quality,'high');assert.equal(ride.adaptive,false)
    const parked=await p.evaluate(async(i)=>{
      const f=rideOwner
      // A visible document still held by BFCache, OR a thawed but hidden one.
      if(i%2===0){f.visible(false);f.edge('pagehide');f.visible(true)}
      else{f.edge('pagehide');f.visible(false);f.edge('pageshow')}
      const t=highwayReport().ticks,d=f.draws,u=f.uploads
      await new Promise(r=>setTimeout(r,450))
      return [highwayReport().ticks-t,f.draws-d,f.uploads-u,...highwayReport().resolution]
    },i)
    assert.deepEqual(parked,[0,0,0,1,1])
    await cdp.send('Page.setWebLifecycleState',{state:'frozen'})
    await new Promise(r=>setTimeout(r,200))
    await cdp.send('Page.setWebLifecycleState',{state:'active'})
    await p.evaluate(i=>{if(i%2===0)rideOwner.edge('pageshow');else rideOwner.visible(true)},i)
    await wait(()=>highwayReport().phase==='pause')
    const before=await p.evaluate(()=>[highwayReport().ticks,rideOwner.draws]);await tap('#resume')
    await wait(([t,d])=>{const r=highwayReport();return r.phase==='drive'&&r.ticks>t&&rideOwner.draws>d},before)
    const restored=await p.evaluate(()=>{const r=highwayReport();return [r.course?.name??(r.city?'City':'Highway'),r.resolution]})
    assert.deepEqual(restored,[name,begin.res]);rows.push({name,heldTicks:ride.ticks-begin.ticks,cityBytes:ride.bytes,parked})
    await tap('#pause');await tap('#home');await wait(()=>highwayReport().phase==='menu')
  }
  assert.equal(await p.evaluate(()=>rideOwner.losses),0);terminal=true
  const exit=await p.evaluate(async()=>{
    const f=rideOwner;f.edge('pagehide',false)
    const t=highwayReport().ticks,d=f.draws,u=f.uploads
    window.dispatchEvent(new Event('focus'));f.visible(true);f.edge('pageshow')
    await new Promise(r=>setTimeout(r,600))
    return [highwayReport().ticks-t,f.draws-d,f.uploads-u,f.losses]
  })
  assert.deepEqual(exit,[0,0,0,1]);assert.equal(loads,1);assert.deepEqual(errors,[])
  console.log(JSON.stringify({build,assets:assets.length,loads,rows,exit,errors}))
}finally{await browser?.close();await server.close()}
