// Production UI + actual loopback Worker, two fresh Chromium profiles.
// The only input fixture suppresses application-level pong replies on command
// so missing and stale samples can be tested without breaking the game link.
// CHROMIUM_EXECUTABLE=/path node tests/ping-scope-live.mjs [checkout] [--candidate] [--peer-max-age=...]
import assert from 'node:assert/strict'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {chromium} from 'playwright'
import {build,preview} from 'vite'

const home=fileURLToPath(new URL('../',import.meta.url))
const argv=process.argv.slice(2)
const root=resolve(argv.find(x=>!x.startsWith('--'))??home)
const candidate=argv.includes('--candidate')
const staleMs=Number(argv.find(x=>x.startsWith('--peer-max-age='))?.split('=')[1]??17500)
const serverLabel=candidate?'Server':'Hub',serverTarget='hub'
const relay='ws://127.0.0.1:45841/v1/'
const out=resolve(root,'.local/ping-scope-live')
const revision=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim()
process.env.VITE_HIGHWAY_BRIDGE=relay
process.env.GITHUB_SHA=revision
await build({root,logLevel:'error',build:{outDir:out,emptyOutDir:true},plugins:[{
  name:'qa-pause-only-remote-pong',
  transform(code,id){
    if(!id.endsWith('/src/online.js'))return
    const point="if(m.type==='ping'){"
    if(!code.includes(point))throw Error('Application-level ping reply moved; update the fixture')
    return code.replace(point,point+'if(globalThis.qaHoldRidePongs)return;')
  }
}]})
const router=await preview({root,base:'/highway/',configFile:false,logLevel:'error',build:{outDir:out},
  preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=router.resolvedUrls.local,origin=new URL(url).origin
const {localRelay}=await import(pathToFileURL(resolve(root,'tests/local-relay.js')))
const worker=await localRelay(),profiles=[],errors=[],posts=[],stages=[]
const heartbeat={held:true,queued:[],sent:0,hold(){
  this.held=true
},release(){
  this.held=false
  for(const send of this.queued.splice(0)){send();this.sent++}
}}
const pattern=/^ws:\/\/127\.0\.0\.1:45841\/v1\/[a-f0-9]{32}\/[a-z0-9]+$/
let browser,current='setup'
const step=s=>{current=s;console.log(s)}
const tap=(p,id)=>p.locator('#'+id).tap()
const wait=(p,fn,data,timeout=55000)=>p.waitForFunction(fn,data,{timeout,polling:50})
const state=p=>p.evaluate(()=>{
 const b=document.getElementById('ridePing'),r=window.highwayReport?.()
 return {phase:r?.phase,doors:r?.drivers,build:r?.build,path:r?.networkPath,peer:r?.peer,
   ping:r?.ping,target:r?.pingTarget,title:b?.title,label:b?.querySelector('small')?.textContent,
   value:b?.querySelector('b')?.textContent,hidden:b?.hidden,
   transport:r?.transport,rideTime:r?.rideTime,navigation:performance.getEntriesByType('navigation').length}
})
async function readyLabel(p,as,n,display,timeout){
 await wait(p,({as,n,display})=>{
  const b=document.getElementById('ridePing'),r=highwayReport()
  const t=b.querySelector('b').textContent
  return r.phase==='drive'&&r.drivers===n&&b.hidden===false&&b.querySelector('small').textContent===as&&
    (display==='sample'?/^\d+ ms$/.test(t)&&r.ping>0:t==='—'&&r.ping===null)
 },{as,n,display},timeout)
 return state(p)
}
async function profile(name){
 const context=await browser.newContext({viewport:{width:720,height:340},deviceScaleFactor:1,hasTouch:true,serviceWorkers:'block'})
 const p=await context.newPage()
 profiles.push(p)
 p.setDefaultTimeout(75000)
 p.on('pageerror',e=>errors.push([name,e.message]))
 p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push([name,m.text()])})
 await p.route('**/*',r=>{
   const request=r.request(),u=new URL(request.url())
   if(request.method()==='POST')posts.push([name,u.pathname])
   return u.origin===origin&&request.method()!=='POST'?r.continue():r.abort('blockedbyclient')
 })
 await p.routeWebSocket(/^ws[s]?:\/\//,ws=>{
   if(!pattern.test(ws.url()))return ws.close()
   const isRoom=/\/r\d+$/.test(new URL(ws.url()).pathname)
   // Gate only public directory heartbeats in the fake platform adapter.
   // Game channel envelopes are opaque and go unchanged through the Worker.
   const proxy={
     url:()=>ws.url(),onClose:fn=>ws.onClose(fn),close:opt=>ws.close(opt),onMessage:fn=>ws.onMessage(fn),
     send(frame){
       if(!isRoom||frame!=='!')return ws.send(frame)
       if(!heartbeat.held){heartbeat.sent++;return ws.send(frame)}
       heartbeat.queued.push(()=>ws.send(frame))
     }
   }
   return worker.upgrade(proxy)
 })
 await p.addInitScript(name=>{
   localStorage.setItem('highway.afterglow.v1',JSON.stringify({nick:name,muted:true,
     quality:'eco',quickMode:'global',globalGroup:'CITYPINGQA',shareVisits:false,
     graphics:{adaptiveQuality:false,target:'30'}}))
   globalThis.qaHoldRidePongs=true
   globalThis.RTCPeerConnection=class {constructor(){throw Error('Global QA must not open WebRTC')}}
 },name)
 await p.goto(url)
 await wait(p,()=>window.highwayReport?.().draws>0)
 await tap(p,'online')
 await wait(p,()=>highwayReport().phase==='room')
 return p
}
const apply=(p,hold)=>p.evaluate(hold=>{window.qaHoldRidePongs=hold},hold)
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
  args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
    '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
 const host=await profile('Ping Driver A')
 step('Open a solo Global Highway; server heartbeat initially withheld')
 await tap(host,'ruleToggle')
 await host.locator('#format button[data-len="-2"]').tap()
 await tap(host,'startOpen')
 const unmeasured=await readyLabel(host,serverLabel,1,'empty')
 assert.equal(unmeasured.target,serverTarget)
 assert(revision.startsWith(unmeasured.build),'Report is not the exact test checkout')
 const seenBy=Date.now()+2400
 while(!heartbeat.queued.length&&Date.now()<seenBy)await new Promise(r=>setTimeout(r,25))
 assert(heartbeat.queued.length>0,'Local Worker never received the real room heartbeat')
 heartbeat.release()
 const server=await readyLabel(host,serverLabel,1,'sample')
 assert.equal(server.target,serverTarget)
 stages.push({kind:'unpaired',unmeasured,server})
 const guest=await profile('Ping Driver B'),both=f=>Promise.all([host,guest].map(f))
 step('Join the live room, withholding only the new peer pong samples')
 await guest.locator('#nearbyRooms button').filter({hasText:'Ping Driver A'}).tap()
 const noPeer=await both((p)=>readyLabel(p,p===host?'Peer':'Host',2,'empty'))
 assert.deepEqual(noPeer.map(x=>x.target),['peer','host'])
 assert(noPeer.every(x=>x.path==='bridge'))
 const pairedSocketClosures=worker.stats.closed
 step('Release peer replies and measure actual host/peer end-to-end samples')
 await both(p=>apply(p,false))
 const peers=await both(p=>readyLabel(p,p===host?'Peer':'Host',2,'sample'))
 assert.deepEqual(peers.map(x=>x.peer),['Ping Driver B','Ping Driver A'])
 assert.deepEqual(peers.map(x=>x.target),['peer','host'])
 assert(peers.every(x=>x.path==='bridge'&&x.navigation===1))
 const sent=worker.stats.frames
 await both(p=>apply(p,true))
 step('Age only the peer RTT samples while the two drivers remain connected')
 let expired
 if(candidate){
    expired=await both(p=>readyLabel(p,p===host?'Peer':'Host',2,'empty',Math.max(42000,staleMs+4000)))
    assert(expired.every(x=>x.path==='bridge'&&x.navigation===1&&x.transport.sent>0))
 }else{
    await new Promise(resolve=>setTimeout(resolve,staleMs+1250))
    expired=await both(p=>readyLabel(p,p===host?'Peer':'Host',2,'sample',12000))
 }
 assert(worker.stats.frames>sent+10,'Transport must still carry ordinary game frames while peer RTT is missing')
 assert.equal(worker.stats.closed,pairedSocketClosures,'The transport disconnected while expiring only RTT')
 stages.push({kind:'paired',noPeer,peers,afterAge:expired,staleExpected:candidate})
 await both(p=>apply(p,false))
 const recovered=await both(p=>readyLabel(p,p===host?'Peer':'Host',2,'sample'))
 stages.push({kind:'sample recovery',recovered})
 assert.deepEqual(errors,[]);assert.deepEqual(posts,[])
 console.log(JSON.stringify({revision,serverLabel,staleControlMs:staleMs,heartbeatReplies:heartbeat.sent,stages,worker:worker.stats}))
}catch(e){
 console.error('At '+current,await Promise.all(profiles.map(p=>state(p).catch(()=>null))),worker.stats)
 throw e
}finally{
 await Promise.all([browser?.close(),router.close()])
}
