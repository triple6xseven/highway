// Build first; no live relay or player data. Run with --offline for a real
// service-worker-controlled restart, --portrait or --wide for phone QA, and
// --shots=<local dir> for menu/start/moving images. Real Chromium touch.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {mountainRoutes,passStorageKey} from '../src/mountain-contract.js'
import {carAt} from '../src/city/record-identity.js'
import {passTable} from '../src/pass-standings.js'

const flag=name=>process.argv.find(s=>s.startsWith('--'+name+'='))?.slice(name.length+3)
const offline=process.argv.includes('--offline'),portrait=process.argv.includes('--portrait'),wide=process.argv.includes('--wide')
const expected=flag('build'),shots=flag('shots')
assert(!(portrait&&wide))
assert.equal(mountainRoutes.length,17)
assert.equal(mountainRoutes[15].id,'ridge15')
const target=mountainRoutes[14], routeName='Orbital Descent'
assert.deepEqual([target.index,target.id,target.name,target.shared,target.pose,target.replay],[14,'ridge14',routeName,false,16,19])
const viewport=portrait?{width:414,height:896}:wide?{width:896,height:414}:{width:667,height:375}
const scale=(portrait||wide)?2:1, quality=(wide||portrait)?'ultra':'eco'
const division='standard'
const layouts=[false,true].map(previous=>{
  const row={name:previous?'Archive Probe':'Current Probe',time:previous?112550:145950,drift:0,car:carAt(0),handling:'sport'}
  return [passStorageKey(passTable(1), 'all', division, target.index, previous),
    JSON.stringify({time:[row],drift:[]})]
})
assert.notEqual(layouts[0][0],layouts[1][0],'Revised Orbital records must not overwrite v1')
const {defaultBrowserType,screen,...phone}=devices[portrait?'iPhone 11 Pro Max':'iPhone 11 Pro Max landscape']
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const legacyHash='#ride/downhill/orbital-gauntlet'
let browser,ctx,p,stage='load',controlled=false,networkRejected=false,onLine=null
const errors=[],writes=[],stagesVerified=[],seen=[]
const note=x=>{stage=x;console.error('Orbital Descent: '+x)}
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  ctx=await browser.newContext({...phone,viewport,screen:viewport,deviceScaleFactor:scale,serviceWorkers:offline?'allow':'block'})
  await ctx.addInitScript(({quality,layouts})=>{
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key))for(const [archive,value] of layouts)localStorage.setItem(archive,value)
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',variant:0,quality,muted:true,
      view:'chase',control:'touch',handling:'sport',weather:'clear',passDirection:-1,mountainPass:8,
      graphics:{adaptiveQuality:false,target:'30',resolution:100}}))
  },{quality,layouts})
  p=await ctx.newPage()
  p.setDefaultTimeout(40000)
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  p.on('request',req=>{
    if(!['GET','HEAD','OPTIONS'].includes(req.method()))writes.push([req.method(),new URL(req.url()).origin!==origin?'external':'local'])
  })
  p.on('response',resp=>{
    if(offline&&new URL(resp.url()).origin===origin&&resp.fromServiceWorker())seen.push(new URL(resp.url()).pathname)
  })
  const el=id=>p.locator('#'+id), tap=id=>el(id).tap()
  const wait=(fn,arg,timeout=40000)=>p.waitForFunction(fn,arg,{polling:70,timeout})
  const waitPhase=phase=>wait(next=>highwayReport().phase===next,phase)
  const report=()=>p.evaluate(()=>highwayReport())
  const select=el('summits').locator('div button').filter({hasText:routeName})
  const down=el('summits').locator('nav [data-side="1"]')
  const snapshot=()=>p.evaluate(()=>{
    const {quickMode,passDirection,mountainPass,cityPark}=JSON.parse(localStorage.getItem('highway.afterglow.v1'))
    const city=Object.entries(localStorage).filter(([key])=>key.startsWith('highway.city.'))
    return {quickMode,passDirection,mountainPass,cityPark,city}
  })
  if(shots)await mkdir(shots,{recursive:true})
  async function shot(s){
    if(shots)await p.screenshot({path:resolve(shots,`orbital-${portrait?'portrait':wide?'wide':'compact'}-${s}.jpg`),
      type:'jpeg',quality:90,scale:'css',animations:'disabled',timeout:45000})
  }
  async function checkNoPlatform(){
    const state=await report();stagesVerified.push(state.phase)
    assert.notEqual(state.phase,'orbit','The retired Orbit phase must never launch')
    assert.equal(state.orbit,undefined,'The retired session must not exist')
    assert.equal(await p.locator('[data-course="orbit"], [data-orbit-control], .orbit-overlay').count(),0,'No platform-only button or overlay')
    assert.equal(await p.getByRole('dialog',{name:'Orbital Gauntlet',includeHidden:true}).count(),0,'No platform dialog')
  }
  await p.goto(url+legacyHash,{waitUntil:'domcontentloaded'})
  if(offline){
    note('wait for release cache, then prove a controlled navigation and offline startup')
    await wait(async()=>(await navigator.serviceWorker.getRegistration())?.active?.state==='activated')
    let loaded
    for(let i=0;i<5&&!loaded?.fromServiceWorker();i++)loaded=await p.goto(url+'?control='+i+legacyHash,{waitUntil:'domcontentloaded'})
    assert(loaded?.fromServiceWorker(),'The release service worker must control the page')
    seen.length=0
    await ctx.setOffline(true)
    const reloaded=await p.reload({waitUntil:'domcontentloaded'})
    controlled=Boolean(reloaded?.ok()&&reloaded.fromServiceWorker()&&await p.evaluate(()=>!!navigator.serviceWorker.controller))
    ;({networkRejected,onLine}=await p.evaluate(async()=>{
      try{
        await fetch('./__orbital_uncached_'+performance.timeOrigin,{cache:'no-store',signal:AbortSignal.timeout(6000)})
        return {networkRejected:false,onLine:navigator.onLine}
      }catch(error){return {networkRejected:error.name==='TypeError',onLine:navigator.onLine}}
    }))
    assert(controlled&&networkRejected,'A genuine offline restart must serve cached HTML and reject an uncached request')
  }
  await wait(()=>window.highwayReport?.().draws>0)
  await waitPhase('menu')
  const initial=await snapshot()
  const menu=await report()
  if(expected)assert(menu.build.startsWith(expected),'Unexpected release SHA')
  assert.deepEqual([initial.passDirection,initial.mountainPass],[-1,8],'A legacy link cannot save a new route or direction by itself')
  await checkNoPlatform()
  note('legacy link selects normal Downhill card, not a new game mode')
  await tap('downhill')
  await select.waitFor({state:'visible'})
  assert.equal(await el('summits').locator('div button').count(),mountainRoutes.length,'The picker contains every ordinary road exactly once')
  assert.equal(await down.getAttribute('aria-pressed'),'true','Legacy link preselects ordinary Downhill instead of stored Uphill')
  assert(await select.evaluate(node=>document.activeElement===node),'Legacy link focuses its remapped normal road card')
  assert.equal((await snapshot()).passDirection,-1,'Viewing the hint does not save settings')
  await checkNoPlatform()
  await shot('menu')
  await el('summits').getByRole('button',{name:'Close',exact:true}).tap()
  await tap('settings')
  await waitPhase('settings')
  await checkNoPlatform()
  await tap('close')
  await waitPhase('menu')
  assert.deepEqual(await snapshot(),initial,'Dismissed legacy route must not save or launch anything')
  note('ordinary Downhill touch start')
  await tap('downhill'); await down.tap()
  const [atlas]=await Promise.all([
    p.waitForResponse(resp=>new URL(resp.url()).pathname.endsWith('/orbital-earth.webp')&&resp.request().resourceType()==='image'),
    select.tap()
  ])
  assert(atlas.ok()&&(!offline||atlas.fromServiceWorker()),'Orbital Earth atlas must be usable in the real offline build')
  await wait(name=>{const r=highwayReport();return r.phase==='drive'&&r.draws>0&&r.course?.name===name&&r.course.direction===1},routeName)
  await checkNoPlatform()
  const start=await report()
  assert.equal(start.course.event,'practice')
  assert.equal(start.descent?.index,14,'Ordinary standings own ridge14 identity')
  assert.equal(start.view,'chase')
  assert.equal(start.quality,quality)
  assert.equal(start.lost,false)
  assert.equal(start.city,null,'This is not a native City wire pose')
  assert.deepEqual((await snapshot()).city,initial.city,'Entering an ordinary descent cannot write the City discovery records')
  await shot('start')
  note('hold trusted touch and advance at least 12 m on standard road')
  const gas=await el('gas').boundingBox(); assert(gas)
  const x=gas.x+gas.width/2,y=gas.y+gas.height/2
  assert(await el('gas').evaluate((node,[x,y])=>node.contains(document.elementFromPoint(x,y)),[x,y]),'Gas must be tappable without covered or offscreen center')
  const touch=await ctx.newCDPSession(p)
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]})
  let after
  try{
    await wait(({name,distance})=>{
      const r=highwayReport();return r.phase==='drive'&&r.course?.name===name&&r.metres>=distance&&r.speed>1&&r.physics.throttle>.05
    },{name:routeName,distance:start.metres+12})
    after=await report()
  }finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  assert.equal(after.hits,start.hits); assert.equal(after.warps,start.warps); assert.equal(after.lost,false)
  assert(after.draws>0&&after.triangles>0&&after.speed>1)
  const buffer=await p.evaluate(()=>{
    const gl=document.getElementById('canvas').getContext('webgl2')
    return {css:[innerWidth,innerHeight],dpr:devicePixelRatio,physical:[gl.drawingBufferWidth,gl.drawingBufferHeight],
      landscape:matchMedia('(orientation: landscape)').matches}
  })
  assert.deepEqual(buffer.css,[viewport.width,viewport.height]); assert.deepEqual(buffer.physical,after.resolution)
  assert.equal(buffer.landscape,!portrait); assert.equal(buffer.dpr,scale)
  await shot('moving')
  note('v1 archive and v2 records remain separate in the real standings panel')
  await tap('passRanks')
  const board=el('descentBoard'),rows=board.locator('ol')
  const [current,previous]=['Current Probe','Archive Probe']
  await rows.getByText(current,{exact:true}).waitFor()
  assert.equal(await rows.getByText(previous,{exact:true}).count(),0)
  await el('descentScope').selectOption('layout')
  await rows.getByText(previous,{exact:true}).waitFor()
  assert.equal(await rows.getByText(current,{exact:true}).count(),0)
  assert.match(await board.locator('footer').innerText(),/Read-only/)
  assert.deepEqual(await p.evaluate(keys=>keys.map(key=>localStorage.getItem(key)),layouts.map(x=>x[0])),layouts.map(x=>x[1]))
  await tap('leaveDescent')
  await waitPhase('drive')
  note('stock Pause → Restart and Pause → Menu')
  await tap('pause'); await waitPhase('pause'); await tap('restart')
  await wait(name=>{const r=highwayReport(); return r.phase==='drive'&&r.course?.name===name&&r.metres<5},routeName)
  await checkNoPlatform()
  await tap('pause');await waitPhase('pause');await tap('home');await waitPhase('menu')
  await checkNoPlatform()
  const final=await snapshot()
  assert.equal(final.mountainPass,14);assert.equal(final.passDirection,1);assert.deepEqual(final.city,initial.city)
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[])
  console.log(JSON.stringify({build:after.build,name:routeName,legacyLink:'normal focused card; no implicit launch',controlledOffline:controlled,networkRejected,onLine,
    swResponses:new Set(seen).size,phasesVerified:stagesVerified,route:after.course,buffer,metresMoved:after.metres-start.metres,
    before:{draws:start.draws,triangles:start.triangles},moving:{draws:after.draws,triangles:after.triangles},errors,writes}))
}catch(error){
  console.error('Stage: '+stage,await p?.evaluate(()=>window.highwayReport?.()).catch(()=>null))
  throw error
}finally{
  await browser?.close()
  await new Promise(resolve=>{server.httpServer.close(resolve);server.httpServer.closeAllConnections?.()})
}
