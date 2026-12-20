import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {build,preview} from 'vite'
import {localRelay} from './local-relay.js'

const root=fileURLToPath(new URL('../',import.meta.url))
const out=resolve(root,'.local/room-rejoin')
const relay='ws://127.0.0.1:45841/v1/'
process.env.VITE_HIGHWAY_BRIDGE=relay
await build({root,logLevel:'error',build:{outDir:out,emptyOutDir:true},plugins:[{
  name:'room-preparation-test-clock',
  transform(code,id){
    if(!id.endsWith('/src/room-attempt.js'))return
    const point='const ready=warm()'
    assert(code.includes(point),'Preparation test hook must match the shipping implementation')
    return code.replace(point,'const ready=!globalThis.holdTestRoom&&warm()')
  }
}]})
const server=await preview({root,base:'/highway/',configFile:false,logLevel:'error',build:{outDir:out},
  preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const {stats,upgrade}=await localRelay()
const errors=[]
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader',
      '--disable-dev-shm-usage','--disable-background-timer-throttling',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const tap=(p,id)=>p.locator('#'+id).tap()
  const phase=(p,name)=>p.waitForFunction(name=>highwayReport().phase===name,name)
  const report=p=>p.evaluate(()=>highwayReport())
  async function profile(name){
    const context=await browser.newContext({viewport:{width:896,height:414},hasTouch:true,serviceWorkers:'block'})
    const page=await context.newPage()
    page.setDefaultTimeout(45000)
    page.on('pageerror',error=>errors.push(error.message))
    const local=new URL(relay)
    const endpoint=new RegExp('^ws://'+local.hostname.replaceAll('.','\\.')+':'+local.port+'/v1/[a-f0-9]{32}/[a-z0-9]+$')
    await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
    await page.routeWebSocket(/^ws[s]?:\/\//,ws=>endpoint.test(ws.url())?upgrade(ws):ws.close())
    await page.addInitScript(name=>{
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({nick:name,muted:true,
        quality:'eco',quickMode:'global',globalGroup:'ROOMQA',shareVisits:false,
        graphics:{adaptiveQuality:false,target:'30'}}))
      // Any WebRTC use is unexpected in Global mode and must not reach
      // any real ICE endpoints during the synthetic group exercise.
      globalThis.RTCPeerConnection=class {constructor(){throw Error('Global QA must not open WebRTC')}}
    },name)
    await page.goto(url)
    await page.waitForFunction(()=>window.highwayReport?.().draws>0)
    await tap(page,'online')
    await phase(page,'room')
    return page
  }
  const host=await profile('Host A')
  const roam=host.locator('#format button[data-len="-2"]')
  await tap(host,'ruleToggle')
  await roam.tap()
  await tap(host,'startOpen')
  await phase(host,'drive')
  await host.keyboard.down('w')
  try{await host.waitForFunction(()=>highwayReport().metres>20)}
  finally{await host.keyboard.up('w')}
  const before=await report(host)
  console.log('The host advanced before anyone joined.')

  const guest=await profile('Guest B')
  console.log('Two independent profiles are online in the test group.')
  const each=fn=>Promise.all([host,guest].map(fn))
  const card=()=>guest.locator('#nearbyRooms button').filter({hasText:'Host A'})
  async function join(){
    await card().tap()
    await each(p=>p.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().openLAN&&highwayReport().drivers===2))
    const [a,b]=await each(report)
    assert.ok(a.metres>=before.metres,'Host restarted its ride')
    assert.ok(a.rideTime>=before.rideTime,'Host reset its ride clock')
    assert.equal(a.peer,'Guest B')
    assert.equal(b.peer,'Host A')
    assert.equal(a.networkPath,'bridge')
    assert.equal(b.networkPath,'bridge')
  }
  async function checkPoseDelivery(sender,receiver){
    // After each admission, prove that the *current* connection forwards
    // motion in both directions. A stale snapshot can satisfy the roster.
    await receiver.waitForFunction(()=>Number.isFinite(highwayReport().remote))
    const local=(await report(sender)).metres
    const remote=(await report(receiver)).remote
    await sender.keyboard.down('w')
    try{
      await Promise.all([
        sender.waitForFunction(m=>highwayReport().metres>m+12,local),
        receiver.waitForFunction(m=>highwayReport().remote>m+8,remote)
      ])
    }finally{await sender.keyboard.up('w')}
  }
  await join()
  await checkPoseDelivery(host,guest)
  await checkPoseDelivery(guest,host)
  console.log('The guest joined the host’s open ride and current positions propagated both ways.')
  await tap(guest,'rideSocial')
  await tap(guest,'rideLeave')
  await phase(guest,'room')
  await host.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().openLAN&&highwayReport().drivers===1)
  await join()
  await checkPoseDelivery(guest,host)
  await checkPoseDelivery(host,guest)
  console.log('The host kept the same open ride and the vacated seat accepted the same guest again.')

  await tap(host,'rideSocial')
  await tap(host,'rideLobby')
  await each(p=>phase(p,'room'))
  console.log('Both drivers returned to the party lobby.')
  await host.evaluate(()=>window.holdTestRoom=true)
  await tap(guest,'readyRace')
  await host.locator('#readyRace:enabled').waitFor({state:'visible'})
  await tap(host,'readyRace')
  await host.locator('#readyRace').filter({hasText:'Syncing'}).waitFor({state:'visible'})
  console.log('Held the old room in preparation before disconnecting.')
  await tap(host,'disconnect')
  await each(p=>p.locator('#lanPanel').waitFor({state:'visible'}))
  await host.evaluate(()=>window.holdTestRoom=false)
  console.log('Both drivers are back in discovery.')
  assert((await each(report)).every(s=>s.phase==='room'&&!s.duel&&!s.openLAN),'An old prepare must not launch after leaving')

  await tap(host,'lanHost')
  // The guest was disconnected by the host rather than leaving itself.
  // The lobby keeps its disconnect message until the player taps Refresh.
  await tap(guest,'lanRefresh')
  await card().tap()
  await host.locator('#lanRequest').filter({hasText:'Guest B'}).waitFor({state:'visible'})
  await tap(host,'lanAccept')
  console.log('The host accepted the guest into a fresh room.')
  await each(p=>p.locator('#matchActions').waitFor({state:'visible'}))
  await tap(guest,'readyRace')
  await host.locator('#readyRace:enabled').waitFor({state:'visible'})
  await tap(host,'readyRace')
  await each(p=>p.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().duel&&highwayReport().drivers===2))
  assert((await each(report)).every(s=>s.networkPath==='bridge'),'Fresh room must connect via local test Worker')
  assert.deepEqual(errors,[])
  assert(stats.accepted>=4&&stats.closed>=2&&stats.frames>20,'The exercise must hit the Worker, including connection closure')
  console.log('Two profiles left during preparation and successfully played in a new room.',JSON.stringify(stats))
}finally{
  await Promise.all([browser?.close(),server.close()])
}
