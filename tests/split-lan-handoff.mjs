import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {build,preview} from 'vite'
import {localRelay} from './local-relay.js'

// Real UI, two browser profiles, production Wi-Fi LAN discovery/admission
// and the production Worker over a local WebSocket. Test the bridged LAN
// fallback deterministically; public signaling / direct ICE stay offline.
const root=fileURLToPath(new URL('../',import.meta.url))
const out=resolve(root,'.local/split-lan-handoff')
const endpoint='ws://127.0.0.1:45841/v1/'
process.env.VITE_HIGHWAY_BRIDGE=endpoint
await build({root,logLevel:'error',build:{outDir:out,emptyOutDir:true}})
const server=await preview({root,base:'/highway/',configFile:false,logLevel:'error',build:{outDir:out},
  preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=server.resolvedUrls.local
const origin=new URL(url).origin
const {stats,upgrade}=await localRelay()
const limit=40000
const started=performance.now()
const pageErrors=[],pages=[]
const hostName='LAN Driver'
const passenger='Local Driver'
const guestName='LAN Guest'
const report=page=>page.evaluate(()=>highwayReport())
const clicked=(page,id)=>page.locator('#'+id).click()
const ready=(page,fn,args)=>page.waitForFunction(fn,args,{timeout:limit,polling:100})
const stage=(page,name)=>ready(page,expected=>highwayReport().phase===expected,name)
const pairNames=s=>(s.split?.screens??[]).map(screen=>screen.nick)
const seatNames=s=>(s.coDrivers??[]).map(driver=>driver.nick)
let browser,step='starting browser'
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
      '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  async function profile(name,mode){
    const context=await browser.newContext({viewport:{width:760,height:440},deviceScaleFactor:0.75,serviceWorkers:'block'})
    const page=await context.newPage()
    pages.push({name,page})
    page.setDefaultTimeout(limit)
    page.on('pageerror',error=>pageErrors.push(name+': '+error.message))
    // The profiles model separate devices. Real blur/visibility effects
    // are tested elsewhere and must not fire just because the other clicks.
    const protocol=await context.newCDPSession(page)
    await protocol.send('Emulation.setFocusEmulationEnabled',{enabled:true})
    await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
    await page.routeWebSocket(/^ws[s]?:\/\//,ws=>{
      const target=new URL(ws.url())
      return target.href.startsWith(endpoint)&&/^\/v1\/[a-f0-9]{32}\/[a-z0-9]+$/.test(target.pathname)?upgrade(ws):ws.close()
    })
    await page.addInitScript(({name,mode,passenger})=>{
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({nick:name,muted:true,effects:false,
        quality:'eco',quickMode:mode,lanGroup:'SPLITQA',
        split:{mode:'highway',pads:[-1,-1],usePads:false,drivers:[{nick:name},{nick:passenger}]},
        graphics:{adaptiveQuality:false,target:'30',resolution:60,aa:'none',effects:'low',reflections:'simple',shadows:'off'}}))
      // No direct ICE / public STUN. The same shipping Hybrid peer falls
      // back to the local bridge after the direct signaling route fails.
      Object.defineProperty(globalThis,'RTCPeerConnection',{value:undefined})
    },{name,mode,passenger})
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:limit})
    await ready(page,()=>window.highwayReport?.().draws>0)
    console.log(name+' ready')
    return page
  }

  step='opening both profiles'
  const guest=await profile(guestName,'lan')
  await clicked(guest,'online')
  await stage(guest,'room')
  const host=await profile(hostName,'solo')
  const card=guest.locator('#nearbyRooms button').filter({hasText:hostName}).filter({hasText:'Free Roam'})
  const readBoth=()=>Promise.all([report(host),report(guest)])
  const local=(page,n,split)=>ready(page,({n,split})=>{
    const r=highwayReport()
    return r.phase==='drive'&&r.arcade&&r.openLAN&&r.quickMode==='lan'&&r.drivers===n&&
      !!r.split?.screens===split&&!r.lost&&!r.ghostPause
  },{n,split})

  step='arming local split screen and choosing Wi-Fi'
  await clicked(host,'splitStart')
  await host.locator('#twoUp[data-phase="setup"]').waitFor()
  await clicked(host,'duoGo')
  await stage(host,'menu')
  await host.locator('#splitStart[aria-pressed="true"]').waitFor()
  await host.locator('[data-net="lan"]').click()
  await clicked(host,'arcade')
  await local(host,2,true)
  const opening=await report(host)
  assert.deepEqual(pairNames(opening),[hostName,passenger])
  assert.deepEqual(seatNames(opening),[passenger])
  assert.equal(opening.duel,false)
  await ready(host,()=>highwayReport().split.screens.every(screen=>screen.draws>0))
  await card.waitFor()
  console.log('Both local seats are rendered and the Wi-Fi card is visible to the second device.')

  async function join(split){
    await card.click()
    await Promise.all([local(host,split?3:2,split),local(guest,split?3:2,false)])
    await Promise.all([
      ready(host,n=>{const r=highwayReport();return r.peer===n&&r.networkPath==='bridge'},guestName),
      ready(guest,n=>{const r=highwayReport();return r.peer===n&&r.networkPath==='bridge'},hostName)
    ])
    const [a,b]=await readBoth()
    assert.deepEqual(pairNames(a),split?[hostName,passenger]:[])
    assert.deepEqual(seatNames(a),split?[passenger,guestName]:[])
    assert.equal(b.peer,hostName)
    assert.deepEqual(seatNames(b),split?[hostName,passenger]:[],
      'The guest must see the real third car only while the host has a second local driver')
    if(split)assert.equal(b.coDrivers.find(driver=>driver.nick===passenger)?.seat,2)
    assert.equal(a.duel,true)
    return a
  }
  async function leave(split){
    await clicked(guest,'rideSocial')
    await guest.locator('#ridePanel').waitFor()
    await clicked(guest,'rideLeave')
    await stage(guest,'room')
    await local(host,split?2:1,split)
    await ready(host,()=>{const r=highwayReport();return !r.duel&&!r.peer})
    await card.waitFor()
  }
  async function holdKey(page,key,predicate,target){
    await page.keyboard.down(key)
    try{await ready(page,predicate,target)}
    finally{await page.keyboard.up(key)}
  }

  step='joining a running two-local-driver Wi-Fi ride'
  const first=await join(true)
  console.log('First admission transmitted both local seats to the guest.')
  step='driving both local seats while networked'
  await holdKey(host,'w',target=>highwayReport().metres>target,first.metres+12)
  await holdKey(host,'ArrowUp',target=>highwayReport().split?.screens[1].s>target,first.split.screens[1].s+8)
  const rolling=await report(host)
  const firstRemote=first.split.screens[1].s
  await ready(guest,({hostMark,p2Mark,passenger})=>{
    const r=highwayReport()
    return r.remote>=hostMark&&r.coDrivers?.some(d=>d.nick===passenger&&d.s>=p2Mark)
  },{hostMark:first.metres+8,p2Mark:firstRemote+5,passenger})
  console.log('Both local seats can move during the live Wi-Fi ride; the network guest received fresh poses from both.')

  step='leaving and rejoining without replacing the split ride'
  await leave(true)
  const empty=await report(host)
  assert.deepEqual(seatNames(empty),[passenger])
  const second=await join(true)
  for(const s of [empty,second]){
    assert(s.rideTime>=rolling.rideTime,'Guest churn must not reset the host clock')
    assert(s.metres>=rolling.metres-1,'Guest churn must not respawn the host')
    assert(s.split.screens[1].s>=rolling.split.screens[1].s-1,'Guest churn must not respawn player 2')
  }
  console.log('Wi-Fi guest left and rejoined without resetting either local seat or the ride clock.')

  step='ending the host ride and removing P2 before starting another Wi-Fi ride'
  await leave(true)
  await host.keyboard.press('Escape')
  await stage(host,'pause')
  await clicked(host,'home')
  await stage(host,'menu')
  await card.waitFor({state:'hidden'})
  await clicked(host,'splitLeave')
  await host.locator('#splitStart[aria-pressed="false"]').waitFor()
  await host.locator('#twoUp').waitFor({state:'detached'})
  assert.equal((await report(host)).split,undefined)
  await clicked(host,'arcade')
  await local(host,1,false)
  const replacement=await join(false)
  assert.equal(replacement.phase,'drive')
  assert.equal(await host.locator('#twoUp').count(),0)
  assert(stats.accepted>1&&stats.frames>0,'Expected local Worker traffic, not a local-only game')
  assert.deepEqual(pageErrors,[])
  console.log('Started a replacement Wi-Fi ride with the same host after closing split: only the host and admitted guest remained.')
  console.log(JSON.stringify({bridge:stats,elapsedSeconds:Math.round((performance.now()-started)/1000)}))
}catch(error){
  console.error('Split + Wi-Fi handoff failed at: '+step)
  for(const {name,page} of pages){
    const state=await page.evaluate(()=>({...highwayReport(),focused:document.hasFocus(),hidden:document.hidden,
      notice:document.querySelector('#notice')?.textContent,lanState:document.querySelector('#lanState')?.textContent})).catch(()=>null)
    if(state)console.error(name,JSON.stringify({phase:state.phase,drivers:state.drivers,split:state.split,
      networkPath:state.networkPath,peer:state.peer,openLAN:state.openLAN,metres:state.metres,
      rideTime:state.rideTime,ghostPause:state.ghostPause,coDrivers:state.coDrivers,
      focused:state.focused,hidden:state.hidden,notice:state.notice,lanState:state.lanState,ticks:state.ticks,
      interruptions:state.interruptions,transport:state.transport}))
  }
  if(pageErrors.length)console.error(pageErrors)
  throw error
}finally{
  await Promise.all([browser?.close(),server.close()])
}
