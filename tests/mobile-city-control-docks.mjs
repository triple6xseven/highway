// Fresh HUD, arrow controls, real open Global City ride; the network never leaves loopback.
// Run: node tests/mobile-city-control-docks.mjs [alternate checkout]
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {chromium,devices} from 'playwright'
import {build,preview} from 'vite'

const root=resolve(process.argv[2]??fileURLToPath(new URL('../',import.meta.url)))
process.env.VITE_HIGHWAY_BRIDGE='ws://127.0.0.1:45841/v1/'
const outDir=resolve(root,'.local/mobile-city-control-docks')
await build({root,logLevel:'error',build:{outDir,emptyOutDir:true}})
const app=await preview({root,configFile:false,base:'/highway/',logLevel:'error',build:{outDir},
  preview:{host:'127.0.0.1',port:0}})
const url=app.resolvedUrls.local[0],origin=new URL(url).origin
const {localRelay}=await import(pathToFileURL(resolve(root,'tests/local-relay.js')))
const {upgrade}=await localRelay()
const endpoint=/^ws:\/\/127\.0\.0\.1:45841\/v1\/[a-f0-9]{32}\/[a-z0-9]+$/
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:[
    '--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:844,height:390},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort())
  await context.routeWebSocket('**/*',ws=>endpoint.test(ws.url())?upgrade(ws):ws.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    Object.defineProperty(navigator,'standalone',{value:true})
  })
  const p=await context.newPage(),errors=[]
  p.setDefaultTimeout(75000)
  p.on('pageerror',e=>errors.push(e.message))
  const el=id=>p.locator('#'+id),tap=async id=>{console.log('Tap',id);await el(id).tap()}
  console.log('Load City from',origin)
  await p.goto(url,{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  assert.equal(await p.evaluate(()=>highwayReport().control),'touch','Fresh phone must start with Arrows')
  // Choose only display, handling and network options through real controls;
  // never select an input mode or seed any saved HUD positions.
  await tap('settings')
  await p.locator('#handlingMode [data-value="sport"]').tap()
  await tap('viewTab')
  await p.locator('#quality [data-value="eco"]').tap()
  await tap('meter')
  await tap('soundTab')
  if(await el('radioStationName').getAttribute('aria-pressed')!=='true')await tap('radioStationName')
  await tap('muteAll')
  await tap('close')
  await p.locator('#rideType [data-net="global"]').tap()
  await tap('online')
  await tap('ruleToggle')
  await p.locator('#format button[data-len="-5"]').tap()
  await tap('startOpen')
  await p.waitForFunction(()=>{
    const r=highwayReport()
    return r.phase==='drive'&&r.openLAN&&r.cityResident>0&&
      document.querySelector('#rideSocial:not([hidden]) #ridePing:not([hidden])')
  })
  console.log('Host is driving')
  assert(await el('autoDrive').isHidden(),'Gas Lock stays opt-in on a fresh HUD')
  await p.evaluate(()=>document.fonts.ready)
  const ids=['left','right','gas','brake','handbrake','nitro','driveRewind','driveHorn','recoverCity',
    'rideSocial','radioGesture','rear','switchView','pause','cityStop','speed','fps']
  const geometry=()=>p.evaluate(ids=>{
    const issues=[],boxes={}
    const safe=document.querySelector('#touchBounds').getBoundingClientRect()
    for(const id of ids){
      const node=document.getElementById(id)
      const {x,y,right,bottom,width:w,height:h}=node.getBoundingClientRect()
      if(!w||!h||getComputedStyle(node).visibility!=='visible'){issues.push(id+' is not displayed');continue}
      const cx=x+w/2,cy=y+h/2
      if(node.matches('button')&&!node.contains(document.elementFromPoint(cx,cy)))issues.push(id+' center intercepted by '+document.elementFromPoint(cx,cy)?.id)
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
    return {issues,boxes}
  },ids)
  const failures=[]
  for(const [width,height] of [[844,390],[667,375],[390,844],[844,390]]){
    await p.setViewportSize({width,height})
    await p.waitForFunction(({width,height})=>innerWidth===width&&innerHeight===height,{width,height})
    // setViewportSize can complete before the game's RAF has processed the
    // orientation debounce, especially on software WebGL. Sample after both,
    // retrying only while a reported collision is still present.
    await p.waitForTimeout(420)
    const deadline=Date.now()+10000
    let result
    do{
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      result=await geometry()
      if(!result.issues.length)break
      await p.waitForTimeout(100)
    }while(Date.now()<deadline)
    console.log(width+'×'+height,result.issues)
    if(result.issues.length)failures.push({viewport:[width,height],...result})
  }
  if(failures.length)throw Error('Stock HUD geometry: '+JSON.stringify(failures))
  await tap('rideSocial')
  await el('ridePanel').waitFor({state:'visible'})
  await tap('rideClose')
  await tap('radioGesture')
  await el('radioPicker').waitFor({state:'visible'})
  await el('radioPicker').getByRole('button',{name:'Close radio stations'}).tap()
  await tap('recoverCity')
  await p.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Back on the road'))
  assert.deepEqual(errors,[])
  console.log('Stock City HUD: Global host, 3 phone sizes, rotation back, no overlapping controls; connection, radio and Recover took real taps.')
}catch(error){
  console.error(error.message);throw error
}finally{
  await browser?.close()
  await new Promise(resolve=>app.httpServer.close(resolve))
}
