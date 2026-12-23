// Three independent Global profiles; a controlled soft backlog on one host
// link only. The game, other links, browser sockets and Worker handlers run.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {build,preview} from 'vite'
import {localRelay} from './local-relay.js'
import {timingPlugin,initTiming,runTiming} from './city-queue-timing.mjs'

const timing=process.argv.includes('--timing')
const root=fileURLToPath(new URL('../',import.meta.url)),out=resolve(root,timing?'.local/city-queue-timing':'.local/city-queue-connected')
process.env.VITE_HIGHWAY_BRIDGE='ws://127.0.0.1:45841/v1/'
await build({root,logLevel:'error',build:{outDir:out,emptyOutDir:true},plugins:timing?[timingPlugin]:[{
  name:'city-queue-probe',transformIndexHtml:{order:'pre',handler:()=>[
    {tag:'script',attrs:{type:'module',src:'/tests/city-queue-probe.js'},injectTo:'head'}
  ]}
}]})
const server=await preview({root,base:'/highway/',configFile:false,logLevel:'error',build:{outDir:out},
  preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const {stats,upgrade}=await localRelay(),pages=[],errors=[]
const tap=(p,id)=>p.locator('#'+id).tap()
const wait=(p,fn,data)=>p.waitForFunction(fn,data,{polling:100,timeout:60000})
const each=fn=>Promise.all(pages.map(fn))
const traces=p=>p.evaluate(()=>({accepted:cityQueueProbe.accepted,attempts:cityQueueProbe.attempts}))
let browser
async function profile(name){
  const ctx=await browser.newContext({viewport:{width:720,height:360},hasTouch:true,serviceWorkers:'block'})
  const p=await ctx.newPage()
  pages.push(p)
  p.setDefaultTimeout(45000)
  p.on('pageerror',err=>errors.push(name+': '+err.message))
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(name+': '+m.text())})
  await p.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort())
  await p.routeWebSocket(/^wss?:\/\//,ws=>/^ws:\/\/127\.0\.0\.1:45841\/v1\/[a-f0-9]{32}\/[a-z0-9]+$/.test(ws.url())?upgrade(ws):ws.close())
  await p.addInitScript(name=>{
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({nick:name,muted:true,
      quality:'eco',quickMode:'global',globalGroup:'CITYQUEUEQA',shareVisits:false,
      graphics:{adaptiveQuality:false,target:'30',resolution:60,effects:'low',reflections:'simple'}}))
    globalThis.RTCPeerConnection=class{constructor(){throw Error('Local Global test must not use WebRTC')}}
  },name)
  if(timing&&name==='City Host')await p.addInitScript(initTiming)
  await p.goto(url)
  await wait(p,t=>window.highwayReport?.().draws>0&&(t||window.cityQueueProbe),timing)
  await tap(p,'online')
  await wait(p,()=>highwayReport().phase==='room')
  return p
}
async function run(){
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
      '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const host=await profile('City Host')
  await tap(host,'ruleToggle')
  await host.locator('#format button[data-len="-5"]').tap()
  await tap(host,'lanHost')
  for(const [i,name] of ['Healthy','Delayed'].entries()){
    const guest=await profile(name)
    await guest.locator('#nearbyRooms button').filter({hasText:'City Host'}).tap()
    await host.locator(i?'#extraJoin':'#lanRequest').filter({hasText:name}).waitFor()
    await tap(host,i?'acceptGuest':'lanAccept')
    await guest.locator('#matchActions').waitFor()
    console.log('Admitted',name)
  }
  const [,healthy,delayed]=pages
  await Promise.all([healthy,delayed].map(p=>tap(p,'readyRace')))
  await host.locator('#readyState').filter({hasText:'2/2'}).waitFor()
  await tap(host,'readyRace')
  await each(p=>wait(p,()=>{const r=highwayReport();return r.phase==='drive'&&!!r.city&&r.duel&&r.drivers===3&&r.networkPath==='bridge'}))
  if(timing)return runTiming({host,delayed,pages,stats,errors,wait})
  await Promise.all([healthy,delayed].map(p=>wait(p,()=>cityQueueProbe.accepted.length>=3)))
  console.log('Both guests accepted validated host poses through the local relay')
  // Park until the low-traffic cadence is visible on the real game clock.
  await wait(host,()=>{const a=cityQueueProbe.attempts.slice(-4);return a.length===4&&
    a.slice(1).every((p,i)=>p.tick-a[i].tick>=239&&p.x===a[i].x&&p.z===a[i].z)})
  const skippedBefore=await host.evaluate(()=>highwayReport().transport.skipped)
  const start=await host.evaluate(()=>cityQueueProbe.hold())
  await wait(host,s=>cityQueueProbe.attempts.filter(p=>p.seq>s).length>=8,start)
  const {parked,ticks}=await host.evaluate(s=>({parked:cityQueueProbe.attempts.filter(p=>p.seq>s),ticks:cityQueueProbe.heldTicks}),start)
  assert(parked.every(p=>!p.ok),'Host must encounter a partial send')
  // The host ticks faster than 4 Hz in the rejection control; avoid timing
  // arrival batches on a loaded browser. Assert game-clock send spacing.
  const minParkedGapMs=Math.min(...parked.slice(1).map((p,i)=>p.tick-parked[i].tick))
  assert(minParkedGapMs>=239,'A delayed guest caused repeated parked broadcasts: '+minParkedGapMs+' ms gap')
  assert(ticks>parked.length,'No intervening update: hardware did not exercise parked pacing')
  await wait(healthy,n=>cityQueueProbe.accepted.some(p=>p.seq>=n),parked.at(-1).seq)
  const healthySeq=new Set((await traces(healthy)).accepted.map(p=>p.seq))
  assert(parked.every(p=>healthySeq.has(p.seq)),'Healthy peer lost host poses while another was delayed')
  assert((await traces(delayed)).accepted.every(p=>p.seq<=start),'Soft-blocked guest unexpectedly received a host pose')
  console.log('Parked host held its cadence while only the healthy guest accepted poses')
  // The held link is soft-pressured, not disconnected: a genuine player
  // weather action must reach both peers while ordinary movement is skipped.
  await tap(healthy,'cityStop')
  await tap(healthy,'weatherView')
  await healthy.locator('#weatherAside .forecastPresets button').filter({hasText:'Neon mist'}).tap()
  await healthy.locator('#weatherAside .primary:enabled').tap()
  await each(p=>wait(p,()=>highwayReport().weather?.front?.target?.join(',')==='18,0,0,78'))
  console.log('The guest’s weather request reached both guests through the host')
  await tap(healthy,'leaveMap')
  const base=(await traces(host)).attempts.at(-1)
  await host.keyboard.down('w')
  try{
    await wait(host,a=>cityQueueProbe.attempts.filter(p=>p.seq>a.seq&&Math.hypot(p.x-a.x,p.z-a.z)>4000).length>=6,base)
    const moving=(await traces(host)).attempts.filter(p=>p.seq>base.seq&&Math.hypot(p.x-base.x,p.z-base.z)>4000)
    const minMovingGapMs=Math.min(...moving.slice(1).map((p,i)=>p.tick-moving[i].tick))
    assert(minMovingGapMs>=47&&moving.every(p=>!p.ok),'Moving host exceeded its 48 ms pulse under soft pressure')
    await wait(healthy,n=>cityQueueProbe.accepted.some(p=>p.seq>=n),moving.at(-1).seq)
    const seen=new Set((await traces(healthy)).accepted.map(p=>p.seq))
    assert(moving.every(p=>seen.has(p.seq)),'A healthy guest missed a moving pose')
    const last=await host.evaluate(()=>cityQueueProbe.release())
    await wait(delayed,s=>cityQueueProbe.accepted.some(p=>p.seq>s),last)
    const first=(await traces(delayed)).accepted.find(p=>p.seq>start)
    assert(first?.seq>last,'Recovery replayed a superseded host pose')
    const sent=(await traces(host)).attempts.find(a=>a.seq===first.seq)
    assert(sent?.ok&&Math.hypot(sent.x-base.x,sent.z-base.z)>4000)
    assert.deepEqual([Math.round(first.x*1000),Math.round(first.z*1000)],[sent.x,sent.z])
    await wait(healthy,s=>cityQueueProbe.accepted.some(p=>p.seq>=s),first.seq)
    assert((await host.evaluate(()=>highwayReport().transport.skipped))>skippedBefore)
    console.log(JSON.stringify({parkedSamples:parked.length,hostUpdates:ticks,minParkedGapMs,movingSamples:moving.length,minMovingGapMs,
      heldFromSeq:start,heldThroughSeq:last,firstRecoveredSeq:first.seq,weather:'Neon mist',relay:stats}))
  }finally{await host.keyboard.up('w')}
  assert.deepEqual(errors,[])
}
try{await run()}catch(error){
  console.error('City queue failure',await each(p=>p.evaluate(()=>{
    const r=window.highwayReport?.(),q=window.cityQueueProbe
    return {phase:r?.phase,city:!!r?.city,drivers:r?.drivers,away:r?.ghostPause,path:r?.networkPath,
      ready:document.querySelector('#readyState')?.textContent,
      attempts:q?.attempts.slice(-4),accepted:q?.accepted.slice(-4)}
  }).catch(()=>null)),stats,errors)
  throw error
}finally{
  await Promise.all([browser?.close(),server.close()])
}
