// Build and exercise the shipping HUD through real touch and a loopback room.
// Run: node tests/mobile-city-control-docks.mjs [checkout] [--case=stock|all|solo|highway|connected|legacy|gas-lock]
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {chromium,devices} from 'playwright'
import {build,preview} from 'vite'

const args=process.argv.slice(2),caseName=args.find(x=>x.startsWith('--case='))?.slice(7)??'stock'
assert(['stock','all','solo','highway','connected','legacy','gas-lock'].includes(caseName),'Invalid HUD case')
const root=resolve(args.find(x=>!x.startsWith('--'))??fileURLToPath(new URL('../',import.meta.url)))
process.env.VITE_HIGHWAY_BRIDGE='ws://127.0.0.1:45841/v1/'
const outDir=resolve(root,'.local/mobile-city-control-docks-'+caseName)
await build({root,logLevel:'error',build:{outDir,emptyOutDir:true}})
const app=await preview({root,configFile:false,base:'/highway/',logLevel:'error',build:{outDir},
  preview:{host:'127.0.0.1',port:0}})
const url=app.resolvedUrls.local[0],origin=new URL(url).origin
const {localRelay}=await import(pathToFileURL(resolve(root,'tests/local-relay.js')))
const {upgrade,stats}=await localRelay()
const endpoint=/^ws:\/\/127\.0\.0\.1:45841\/v1\/[a-f0-9]{32}\/[a-z0-9]+$/
const profileOptions=devices['iPhone 11 Pro Max landscape']
const viewport={width:844,height:390}
const errors=[],checks=[],profiles=[]
const loc=(p,id)=>p.locator('#'+id)
const tap=(p,id)=>loc(p,id).tap()
const pressed=(p,id)=>loc(p,id).getAttribute('aria-pressed')
const report=p=>p.evaluate(()=>highwayReport())
const diagnostics=p=>p.evaluate(()=>{
  const r=window.highwayReport?.()
  return {phase:r?.phase,city:r?.city,control:r?.control,notice:document.querySelector('#notice')?.textContent,
    panel:document.querySelector('#ridePanel')?.hidden,zoom:visualViewport?.scale,
    cityButton:document.querySelector('#city')?.textContent}
}).catch(()=>null)
let browser,stage='setup'

async function phone(name,preferences){
  stage='boot '+name
  console.log(stage)
  const {defaultBrowserType,screen,...profile}=profileOptions
  const context=await browser.newContext({...profile,viewport,deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort())
  await context.routeWebSocket('**/*',ws=>endpoint.test(ws.url())?upgrade(ws):ws.close())
  await context.addInitScript(preferences=>{
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    Object.defineProperty(navigator,'standalone',{value:true})
    const key='highway.afterglow.v1'
    window.hudBeforePreferences=localStorage.getItem(key)
    if(preferences&&hudBeforePreferences===null)localStorage.setItem(key,JSON.stringify(preferences))
  },preferences)
  const p=await context.newPage()
  const cdp=await context.newCDPSession(p)
  await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:true})
  profiles.push({name,p})
  p.setDefaultTimeout(75000)
  p.on('pageerror',e=>errors.push([name,e.message]))
  await p.goto(url,{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  assert.equal(await p.evaluate(()=>hudBeforePreferences),null)
  return {p,cdp,context}
}

async function setupStock(p){
  stage='fresh display and sound settings'
  console.log(stage)
  assert.equal((await report(p)).control,'touch','A fresh phone retains Arrows without selecting them')
  // These are setup choices, not the native contacts under test. Invoke
  // the real settings buttons without waiting on software GL hit testing.
  const configure=selector=>p.locator(selector).evaluate(node=>node.click())
  const select=async selector=>{
    if(await p.locator(selector).getAttribute('aria-pressed')!=='true')await configure(selector)
  }
  await configure('#settings')
  await select('#handlingMode [data-value="sport"]')
  await configure('#viewTab')
  await select('#quality [data-value="eco"]')
  await select('#meter')
  await configure('#soundTab')
  await select('#radioStationName')
  await configure('#muteAll')
  await configure('#close')
}

async function city(p){
  await p.waitForFunction(()=>{
    const r=highwayReport()
    return r.phase==='drive'&&!!r.city&&!r.city.pass&&r.cityResident>0
  },null,{timeout:95000})
  await p.evaluate(()=>document.fonts.ready)
}

async function geometry(p,{mode,network,gasLock,street}){
  return p.evaluate(({mode,network,gasLock,street})=>{
    const issues=[],boxes={}
    const safe=document.querySelector('#touchBounds').getBoundingClientRect()
    const required=[...(mode==='thumb'?['thumbGuide']:['left','right','gas','brake']),
      'driveRewind','driveHorn','radioGesture','switchView','pause','speed','fps']
    if(street)required.push('recoverCity','rear','cityStop')
    if(network!=='solo')required.push('rideSocial')
    if(gasLock)required.push('autoDrive')
    const visible=n=>!!n?.getClientRects().length&&getComputedStyle(n).visibility==='visible'
    for(const id of ['nitro','handbrake','quickChat','warp','cityCrew','spotHint','firstCityCoach'])
      if(visible(document.getElementById(id)))required.push(id)
    for(const id of required){
      const node=document.getElementById(id),b=node?.getBoundingClientRect()
      if(!visible(node)||!b.width||!b.height){issues.push(id+' is not displayed');continue}
      const {x,y,right,bottom,width:w,height:h}=b,cx=x+w/2,cy=y+h/2
      if(node.matches('button')){
        for(const [dx,dy] of [[0,0],[.22,0],[-.22,0],[0,.22],[0,-.22]]){
          const hit=document.elementFromPoint(cx+dx*w,cy+dy*h)
          if(!node.contains(hit)){
            issues.push(id+' hit intercepted by '+(hit?.closest('[id]')?.id??'viewport'))
            break
          }
        }
      }else if(id==='thumbGuide'&&document.elementFromPoint(cx,cy)?.id!=='hud'){
        issues.push('Fixed Thumb center is not available to the driving contact')
      }
      if(x<safe.left-1||right>safe.right+1||y<safe.top-1||bottom>safe.bottom+1)issues.push(id+' extends outside safe area')
      for(const [key,b] of Object.entries(boxes)){
        if(Math.min(right,b.r)-Math.max(x,b.x)>1&&Math.min(bottom,b.b)-Math.max(y,b.y)>1)issues.push(id+' overlaps '+key)
      }
      boxes[id]={x,y,r:right,b:bottom,cx,cy}
    }
    const a=boxes.left,rec=boxes.recoverCity,radio=boxes.radioGesture,link=boxes.rideSocial
    if(a&&rec&&(rec.b>a.y+1||rec.cx>innerWidth*.45))issues.push('Recover must be above left steering, not in the top toolbar')
    if(link&&link.cy>innerHeight*.35)issues.push('Connection/ping must be in the upper band')
    if(radio&&radio.cx<innerWidth*.5)issues.push('Station dial must be reachable on the right')
    if(link){
      const ping=document.querySelector('#rideSocial #ridePing')
      const b=ping?.getBoundingClientRect()
      if(!visible(ping)||b.left<link.x-1||b.right>link.r+1||b.top<link.y-1||b.bottom>link.b+1)issues.push('Ping must stay inside its connection chip')
    }
    const r=highwayReport()
    if(r.phase!=='drive'||r.lost)issues.push('Rotation left the live Drive screen')
    if(Math.abs((visualViewport?.scale??1)-1)>.015)issues.push('Rotation left Drive magnified')
    if(mode==='thumb'&&!document.querySelector('#stick').hidden)issues.push('A fixed idle Thumb must not show the active stick')
    if(r.control!==(mode==='thumb'?'thumb':'touch'))issues.push('Rotation changed the selected driving mode')
    if(network==='solo'&&r.openLAN||network!=='solo'&&!r.openLAN||network==='paired'&&r.drivers!==2)issues.push('Rotation changed ride ownership')
    return {issues,boxes,safe:[safe.left,safe.top,safe.right,safe.bottom],drivers:r.drivers,build:r.build}
  },{mode,network,gasLock,street})
}

async function measure(phone,{mode,network,gasLock,street=true,sizes=[[844,390],[730,320],[667,375],[390,844],[844,390]]}){
  const {p,cdp}=phone
  const failures=[]
  let first
  for(const [width,height] of sizes){
    const landscape=width>height
    stage=network+' '+mode+' '+width+'×'+height
    await cdp.send('Emulation.setDeviceMetricsOverride',{
      width,height,screenWidth:width,screenHeight:height,mobile:true,deviceScaleFactor:1,
      screenOrientation:{type:landscape?'landscapePrimary':'portraitPrimary',angle:landscape?90:0}})
    await p.waitForFunction(({width,height})=>innerWidth===width&&innerHeight===height,{width,height})
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    const deadline=Date.now()+10000
    let result
    do{
      result=await geometry(p,{mode,network,gasLock,street})
      if(!result.issues.length)break
      await p.waitForTimeout(100)
    }while(Date.now()<deadline)
    if(!first)first=result
    else if(width===844&&height===390){
      for(const id of mode==='thumb'?['thumbGuide']:['left','right','gas','brake']){
        const a=first.boxes[id],b=result.boxes[id]
        if(a&&b&&Math.hypot(a.cx-b.cx,a.cy-b.cy)>1.5)result.issues.push(id+' did not return to its stock position')
      }
    }
    checks.push({stage,issues:result.issues,drivers:result.drivers,build:result.build})
    console.log(stage,JSON.stringify(result))
    if(result.issues.length)failures.push({stage,...result})
  }
  if(failures.length)throw Error('Stock HUD geometry: '+JSON.stringify(failures))
}

async function selectThumb(p){
  await tap(p,'controlsTab')
  await p.locator('#controlDevices [aria-controls="touchControls"]').tap()
  await p.locator('#controls [data-value="thumb"]').tap()
  if(!await loc(p,'analogSettings').evaluate(e=>e.open))await p.locator('#analogSettings summary').tap()
  assert.equal(await pressed(p,'fixedPad'),'true','First-time Thumb uses a visible Fixed pad')
  assert.equal(await pressed(p,'anywherePad'),'false')
  assert.equal(await pressed(p,'anyPad'),'false')
}

async function driveThumb({p,cdp}){
  stage='fixed one-finger steering and gas'
  assert(await loc(p,'thumbGuide').isVisible())
  assert(await loc(p,'stick').isHidden())
  // The stationary center must be visible and hit-testable unaided, then
  // a single real finger must drive diagonally without a second control.
  const box=await loc(p,'thumbGuide').boundingBox()
  assert(box)
  const x=box.x+box.width*.5,y=box.y+box.height*.5
  const send=(type,touchPoints=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  await send('touchStart',[{x,y,id:1}])
  try{
    await loc(p,'stick').waitFor({state:'visible'})
    await send('touchMove',[{x:x+23,y:y-58,id:1}])
    await p.waitForFunction(()=>{
      const r=highwayReport()
      return r.physics.throttle>.55&&Math.abs(r.steer)>.045
    })
    const r=await report(p)
    console.log('Fixed Thumb one-finger',JSON.stringify({box,throttle:r.physics.throttle,steer:r.steer,build:r.build}))
  }finally{await send('touchEnd')}
  await loc(p,'stick').waitFor({state:'hidden'})
  await p.waitForFunction(()=>highwayReport().physics.throttle<.12)
  assert(await loc(p,'thumbGuide').isVisible(),'Release returns to the fixed, visible center')
}

async function solo(street=true){
  const host=await phone(street?'fresh solo City':'fresh solo Highway')
  const {p}=host
  try{
    await setupStock(p)
    stage=street?'fresh solo City launch':'fresh solo Highway launch'
    await tap(p,street?'city':'arcade')
    const ready=()=>street?city(p):p.waitForFunction(()=>highwayReport().phase==='drive')
    await ready()
    assert(await loc(p,'autoDrive').isHidden(),'Gas Lock stays opt-in on a fresh HUD')
    await measure(host,{mode:'arrow',network:'solo',street})
    await tap(p,'pause')
    await selectThumb(p)
    await tap(p,'resume')
    await ready()
    await measure(host,{mode:'thumb',network:'solo',street})
    await driveThumb(host)
  }catch(error){console.error(stage,await diagnostics(p));throw error}
  finally{await host.context.close()}
}

async function useLiveControls(p){
  stage='hit test the connection, radio and Recover controls'
  await tap(p,'rideSocial')
  await loc(p,'ridePanel').waitFor({state:'visible'})
  await tap(p,'rideClose')
  await tap(p,'radioGesture')
  await loc(p,'radioPicker').waitFor({state:'visible'})
  await loc(p,'radioPicker').getByRole('button',{name:'Close radio stations'}).tap()
  await tap(p,'recoverCity')
  await p.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Back on the road'))
}

async function connected(paired=true){
  const host=await phone('fresh City host'),p=host.p
  let guest
  try{
    await setupStock(p)
    stage='open a Global City room'
    await p.locator('#rideType [data-net="global"]').tap()
    await tap(p,'online')
    await tap(p,'ruleToggle')
    await p.locator('#format button[data-len="-5"]').tap()
    await tap(p,'startOpen')
    await city(p)
    await p.locator('#rideSocial:not([hidden]) #ridePing:not([hidden])').waitFor({state:'visible'})
    await measure(host,{mode:'arrow',network:'host'})
    // Keep the original no-argument contract: one Global host and native
    // taps. The two-profile, alternate-control matrix is explicit.
    if(!paired){await useLiveControls(p);return}

    guest=await phone('independent City guest',{quickMode:'global',nick:'HUD Guest',muted:true,quality:'eco',
      graphics:{adaptiveQuality:false,target:'30',resolution:55,effects:'low'}})
    stage='admit a real guest over the local relay'
    await tap(guest.p,'online')
    await guest.p.locator('#nearbyRooms .nearbyDriver.live').first().tap()
    await city(guest.p)
    await p.waitForFunction(()=>{const r=highwayReport();return r.drivers===2&&r.networkPath==='bridge'})
    await measure(host,{mode:'arrow',network:'paired'})
    assert(stats.frames>10,'Real game frames traversed the loopback relay')

    await useLiveControls(p)
    await tap(p,'pause')
    await selectThumb(p)
    await tap(p,'resume')
    await city(p)
    await measure(host,{mode:'thumb',network:'paired'})
  }catch(error){console.error(stage,await diagnostics(p),guest&&await diagnostics(guest.p));throw error}
  finally{
    await guest?.context.close()
    await host.context.close()
  }
}

async function optedInGasLock(){
  const host=await phone('visible Gas Lock',{quickMode:'solo',quality:'eco',muted:true,
    hudVisibility:{autoDrive:true},graphics:{adaptiveQuality:false,target:'30',resolution:55,effects:'low'}})
  const {p}=host
  try{
    stage='visible Gas Lock on a compact landscape phone'
    await tap(p,'city')
    await city(p)
    await measure(host,{mode:'arrow',network:'solo',gasLock:true,sizes:[[568,320]]})
  }catch(error){console.error(stage,await diagnostics(p));throw error}
  finally{await host.context.close()}
}

async function legacy(){
  const user=await phone('saved Anywhere',{quickMode:'solo',quality:'eco',muted:true,control:'thumb',
    analog:{layout:2,anywherePad:true,fixedPad:false,driftPull:false,pushNitro:false}})
  const {p}=user
  try{
    stage='saved Anywhere survives reload'
    await p.reload({waitUntil:'domcontentloaded'})
    await p.waitForFunction(()=>window.highwayReport?.().draws>0)
    await tap(p,'settings')
    await tap(p,'controlsTab')
    await p.locator('#controlDevices [aria-controls="touchControls"]').tap()
    if(!await loc(p,'analogSettings').evaluate(e=>e.open))await p.locator('#analogSettings summary').tap()
    assert.equal(await p.locator('#controls [data-value="thumb"]').getAttribute('aria-pressed'),'true')
    assert.equal(await pressed(p,'fixedPad'),'false')
    assert.equal(await pressed(p,'anywherePad'),'true')
    for(const id of ['driftPull','pushNitro'])assert.equal(await pressed(p,id),'false')
    console.log('Saved custom Anywhere and gesture switches were preserved')
  }finally{await user.context.close()}
}

try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:[
    '--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
    '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  for(const [name,exercise] of [['solo',solo],['connected',connected],['legacy',legacy],['gas-lock',optedInGasLock]])
    if(caseName==='all'||caseName===name)await exercise()
  if(caseName==='highway')await solo(false)
  if(caseName==='stock')await connected(false)
  assert.deepEqual(errors,[])
  console.log('Mobile City HUD verification',JSON.stringify({caseName,checks,relay:stats}))
}catch(error){
  console.error(stage,error.message,await Promise.all(profiles.map(async ({name,p})=>{
    if(p.isClosed())return {name,closed:true}
    const r=await report(p).catch(()=>null)
    return {name,phase:r?.phase,drivers:r?.drivers,build:r?.build,notice:await loc(p,'notice').textContent().catch(()=>null)}
  })),errors)
  throw error
}finally{
  await browser?.close()
  await new Promise(resolve=>app.httpServer.close(resolve))
}
