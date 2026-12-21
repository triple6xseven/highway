import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

import { localDirectory } from './local-directory.js'

// --local uses the local PeerJS directory. --local-bridge builds an
// isolated Global scenario with the actual Worker and no public networking.
const bridged=process.argv.includes('--local-bridge')
const local=process.argv.includes('--local')
if(bridged&&local)throw Error('Choose --local or --local-bridge')
let url=process.argv.slice(2).find(a=>!a.startsWith('--')),server
const relay='ws://127.0.0.1:45841/v1/'
if(bridged&&url)throw Error('--local-bridge builds its own isolated test site')
if(bridged){
  process.env.VITE_HIGHWAY_BRIDGE=relay
  const {build,preview}=await import('vite')
  const outDir='.local/crew-bridge'
  await build({logLevel:'error',build:{outDir,emptyOutDir:true},plugins:[{
    name:'crew-guest-position-gap',
    transform(code,id){
      if(!id.endsWith('/src/online.js'))return
      const receive='if(link===peer)receive(message,seat)'
      assert(code.includes(receive),'Decoded message path changed')
      // Drop only selected guest movement before the host receives/relays it.
      // No manipulation of connectivity, clocks, input or control packets.
      return code.replace(receive,`if(link===peer){
        if(globalThis.crewPoseGap&&seat===globalThis.crewPoseGap.seat&&message.type==='state'){
          globalThis.crewPoseGap.dropped++;return
        }
        receive(message,seat)
      }`)
    }
  }]})
  server=await preview({base:'/highway/',configFile:false,logLevel:'error',
    build:{outDir},preview:{host:'127.0.0.1',port:0,open:false}})
  ;[url]=server.resolvedUrls.local
}
url??='http://127.0.0.1:5183/'
const origin=new URL(url).origin
const worker=bridged?await (await import('./local-relay.js')).localRelay():null
const attach=bridged?async p=>{
  await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await p.routeWebSocket(/^wss?:\/\//,ws=>/^ws:\/\/127\.0\.0\.1:45841\/v1\/[a-f0-9]{32}\/[a-z0-9]+$/.test(ws.url())?worker.upgrade(ws):ws.close())
  await p.addInitScript(()=>{globalThis.RTCPeerConnection=class{constructor(){throw Error('Unexpected public WebRTC')}}})
}:local?localDirectory():null
const options={executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
  channel:process.platform==='win32'&&!process.env.CHROMIUM_EXECUTABLE?'chromium':undefined,
  args:[...(process.platform==='win32'?['--enable-gpu','--use-angle=d3d11']:
    ['--enable-unsafe-swiftshader','--use-angle=swiftshader','--enable-webgl']),
    ...(bridged?['--disable-dev-shm-usage','--disable-background-timer-throttling',
      '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows',
      '--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']:[])]}
await mkdir('.local',{recursive:true})
const shot=(p,name)=>p.screenshot({path:'.local/ride-'+name+'.png',scale:'css'})
let shared
const browsers=[],issues=[]
const tap=(p,id)=>p.locator('#'+id).tap()
const report=p=>p.evaluate(()=>highwayReport())
const stage=(p,phase)=>p.waitForFunction(next=>highwayReport().phase===next,phase)
const arcade='#format [data-len="-2"]'
async function phone(name,width,height){
  const browser=shared||await chromium.launch(options)
  if(!shared)browsers.push(browser)
  const context=await browser.newContext({viewport:{width,height},hasTouch:true,deviceScaleFactor:1,
    serviceWorkers:bridged?'block':'allow'})
  const p=await context.newPage()
  if(attach)await attach(p)
  if(bridged){
    // Four separate phones stay foregrounded simultaneously. Do not mask an
    // actual player pressing Pause, document visibility or the game's timers.
    const cdp=await context.newCDPSession(p)
    await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:true})
    await p.addInitScript(()=>localStorage.setItem('highway.afterglow.v1',JSON.stringify({
      muted:true,quality:'eco',quickMode:'global',globalGroup:'CREWQA',shareVisits:false,
      graphics:{adaptiveQuality:false,target:'30',resolution:60,effects:'low',reflections:'simple'}
    })))
  }
  p.setDefaultTimeout(45000)
  p.on('pageerror',e=>issues.push(name+': '+e.message))
  p.on('console',m=>{if(m.type()==='error')issues.push(name+': '+m.text())})
  try{await p.goto(url)}catch{throw new Error('Could not open Highway')}
  await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  await tap(p,'online')
  await stage(p,'room')
  await p.locator('#nick').fill(name)
  return p
}

const names=['Nori','Hana','Vega','Rain']
const pages=[]
const all=fn=>Promise.all(pages.map(fn))
const visible=(p,selector)=>p.locator(selector).waitFor({state:'visible'})
// A pose-only interruption on one admitted guest must neither stall the
// three healthy drivers nor require a new room when the guest catches up.
async function poseGap(host,guest){
  // The host's primary remote is this guest. Get a common stationary
  // baseline before measuring motion or dropping a packet.
  const baseline=(await report(guest)).metres
  await host.waitForFunction(s=>Math.abs(highwayReport().remote-s)<1,baseline)
  await host.evaluate(()=>{globalThis.crewPoseGap={seat:1,dropped:0}})
  const before=await all(report)
  try{
    await Promise.all([host.keyboard.down('w'),guest.keyboard.down('w')])
    await host.waitForFunction(()=>crewPoseGap.dropped>=3)
    await guest.waitForFunction(s=>highwayReport().metres>s+6,baseline)
    await all(async(p,i)=>{
      const r=before[i]
      await p.waitForFunction(t=>{const r=highwayReport();return r.rideTime>t+.5&&
        r.phase==='drive'&&!r.ghostPause&&r.drivers===4},r.rideTime)
      if(i>1)await p.waitForFunction(s=>highwayReport().remote>s+6,r.remote)
    })
    assert(Math.abs((await report(host)).remote-baseline)<1,'A filtered guest pose must not reach the host')
  }finally{
    await Promise.all([host.keyboard.up('w'),guest.keyboard.up('w')])
    await host.evaluate(()=>{delete globalThis.crewPoseGap})
  }
  await host.waitForFunction(s=>highwayReport().remote>s+6,baseline)
  console.log('One guest pose stream interrupted and restored; other seats kept driving')
}
try{
  if(bridged){shared=await chromium.launch(options);browsers.push(shared)}
  const host=await phone(names[0],896,414)
  pages.push(host)
  await tap(host,'ruleToggle')
  await host.locator(arcade).tap()
  assert.equal(await host.locator('#collisions').count(),0)
  await tap(host,'lanHost')
  for(let i=1;i<=3;i++){
    const p=await phone(names[i],i===2?414:896,i===2?896:414)
    pages.push(p)
    await tap(p,'driverToggle')
    await tap(p,'roomCar')
    for(let n=0;n<i;n++)await tap(p,'prev')
    await shot(p,'car'+i)
    await tap(p,'select')
    const refresh=p.locator('#lanRefresh')
    // As the list populates, its height can move nearby touch targets.
    // Activate the exact button and watch the short-lived feedback concurrently.
    await Promise.all([visible(p,'#lanRefresh.refreshing'),refresh.press('Enter')])
    await p.locator('#nearbyRooms button').filter({hasText:'Nori'}).tap()
    await host.locator(i>1?'#extraJoin':'#lanRequest').filter({hasText:names[i]}).waitFor({state:'visible'})
    await tap(host,i>1?'acceptGuest':'lanAccept')
    await visible(p,'#matchActions')
    await all(p=>p.waitForFunction(i=>document.querySelector('#readyState').textContent==='Ready 0/'+i,i))
    console.log('Joined',i+1)
  }
  await all(async(p,i)=>{if(i)await tap(p,'readyRace')})
  await all(p=>p.locator('#readyState').filter({hasText:'3/3'}).waitFor({state:'visible'}))
  await shot(host,'ready')
  await tap(host,'readyRace')
  await all(p=>stage(p,'drive'))
  await all(p=>p.waitForFunction(()=>highwayReport().drivers===4&&document.querySelector('#count').hidden))
  await all(async(p,i)=>{
    const state=await report(p)
    if(bridged)assert.equal(state.networkPath,'bridge','Local Worker path required')
    assert.equal(state.x,[-1.9,1.9,-5.7,5.7][i])
    assert.equal(await p.locator('#roster .roster-row:visible').count(),4)
  })
  if(bridged){
    console.log('All four are driving on the local Worker')
    await poseGap(host,pages[1])
  }else{
    await shot(host,'grid')
    await tap(host,'meet')
    await tap(host,'meetNext')
    await shot(host,'meet')
    await tap(host,'meetAngle')
    await shot(host,'group')
    await tap(host,'meetHorn')
    await tap(host,'meetRoll')
    await all(p=>p.waitForFunction(()=>highwayReport().convoyAt>0))
    await pages[2].keyboard.down('w')
    await visible(host,'#warp')
    await pages[2].keyboard.up('w')
    await pages[2].keyboard.down('s')
    await pages[2].waitForFunction(()=>highwayReport().speed===0)
    await pages[2].keyboard.up('s')
    await tap(pages[2],'rear')
    await pages[2].waitForFunction(()=>highwayReport().lookBack)
    await shot(pages[2],'rear')
    await tap(pages[2],'rear')
    await pages[2].waitForFunction(()=>!highwayReport().lookBack)
    await shot(host,'catch')
    await tap(host,'warp')
    await host.waitForFunction(()=>highwayReport().warps===1)
    const caught=await report(host)
    assert(caught.skipped>120&&caught.speed===0&&caught.score===0)
    await all(async(p,i)=>{if(i)await p.waitForFunction(()=>highwayReport().remote>120)})
    await shot(host,'together')
    await tap(pages[1],'warp')
    await pages[1].waitForFunction(()=>highwayReport().warps===1)
    assert.equal((await report(pages[1])).score,0)
  }
  await tap(pages[3],'pause')
  await stage(pages[3],'pause')
  await all(async(p,i)=>{if(i!==3)await p.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().pausedDrivers===1)})
  const parked=await report(pages[3])
  assert(parked.ghostPause)
  await host.waitForFunction(t=>highwayReport().rideTime>t+.5,(await report(host)).rideTime)
  assert.equal((await report(pages[3])).metres,parked.metres)
  console.log('Independent manual guest pause: three active seats kept driving')
  await tap(host,'pause')
  await pages[2].waitForFunction(()=>highwayReport().pausedDrivers===2)
  await tap(pages[3],'resume')
  await pages[1].waitForFunction(()=>highwayReport().pausedDrivers===1)
  await stage(host,'pause')
  await tap(host,'home')
  await all(p=>stage(p,'room'))
  await tap(pages[1],'disconnect')
  await host.locator('#readyState').filter({hasText:'0/2'}).waitFor({state:'visible'})
  await tap(host,'disconnect')
  await all(p=>visible(p,'#lanPanel'))
  if(bridged)assert(worker.stats.accepted>=4&&worker.stats.frames>0)
  assert.deepEqual(issues,[])
  console.log('Four drivers, manual refresh, Ready, independent ghost pause and lobby departure passed')
}catch(e){
  console.error(e.message)
  console.log(issues,await all(p=>p.evaluate(()=>{
    const r=highwayReport();return {phase:r.phase,path:r.networkPath,drivers:r.drivers,paused:r.pausedDrivers,rideTime:r.rideTime,metres:r.metres,remote:r.remote,convoy:r.convoyAt,
      localPause:r.ghostPause,interruptions:r.interruptions,notice:document.querySelector('#notice')?.textContent,visible:!document.hidden,focused:document.hasFocus(),lost:r.lost,
      status:document.querySelector('#network')?.textContent,discovery:document.querySelector('#nearbyRooms')?.textContent}
  }).catch(()=>null)))
  await all(async(p,i)=>{await shot(p,'failure'+i).catch(()=>{})})
  throw e
}finally{await Promise.all([server?.close(),...browsers.map(b=>b.close())])}
