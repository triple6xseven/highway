// Play through the big City card on two isolated touch profiles. Use real
// local Worker/room code; delay only the first opaque preview on its way
// back from the already driving host. No public/network peer is contacted.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {build,preview} from 'vite'
import {localRelay} from './local-relay.js'

const root=fileURLToPath(new URL('../',import.meta.url)),out=resolve(root,'.local/city-menu-autojoin')
process.env.VITE_HIGHWAY_BRIDGE='ws://127.0.0.1:45841/v1/'
await build({root,logLevel:'error',build:{outDir:out,emptyOutDir:true}})
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',build:{outDir:out},
  preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const {upgrade}=await localRelay(),issues=[],timers=new Set()
const wait=(p,fn,data,timeout=60000)=>p.waitForFunction(fn,data,{polling:100,timeout})
const slow=!process.argv.includes('--healthy'),roles=[]
let browser,firstDataAt=0,releasedAt=0,scanAt=0,guestN=0
async function profile(name,delay){
  const c=await browser.newContext({viewport:{width:720,height:360},hasTouch:true,serviceWorkers:'block'})
  const p=await c.newPage()
  p.setDefaultTimeout(75000)
  p.on('pageerror',e=>issues.push(name+': '+e.message))
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))issues.push(m.text())})
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort())
  await c.routeWebSocket(/^wss?:\/\//,ws=>{
    const route=new URL(ws.url())
    if(route.origin!=='ws://127.0.0.1:45841'||!/^\/v1\/[0-9a-f]{32}\/[a-z0-9]+$/.test(route.pathname))return ws.close()
    const wire=route.pathname.split('/').pop()
    if(!/^u/.test(wire))roles.push(name+':'+wire.slice(0,1))
    if(name!=='Guest'||!wire.startsWith('g'))return upgrade(ws)
    guestN++
    return upgrade({url:()=>ws.url(),onMessage:f=>ws.onMessage(f),onClose:f=>ws.onClose(f),close:a=>ws.close(a),
      send(frame){
        if(frame==='ready'&&!scanAt)scanAt=Date.now()
        if(delay&&!firstDataAt&&frame[0]==='['){
          const [src,,op]=JSON.parse(frame)
          if(src==='r0'&&op==='data'){
            firstDataAt=Date.now()
            const timer=setTimeout(()=>{timers.delete(timer);releasedAt=Date.now();ws.send(frame)},Math.max(1,scanAt+9800-Date.now()))
            timers.add(timer)
            return
          }
        }
        ws.send(frame)
      }})
  })
  await c.addInitScript(name=>{
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({nick:name,muted:true,music:false,
      quality:'eco',quickMode:'global',globalGroup:'CITYAUTOQA',shareVisits:false,
      graphics:{adaptiveQuality:false,target:'30',resolution:60,effects:'low',reflections:'simple'}}))
    globalThis.RTCPeerConnection=class{constructor(){throw Error('Local Global test must not use WebRTC')}}
  },name)
  await p.goto(url)
  await wait(p,()=>window.highwayReport?.().draws>0)
  return p
}
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
      '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const host=await profile('Host',false),guest=await profile('Guest',slow)
  await host.locator('#city').tap()
  await wait(host,()=>{const r=highwayReport();return r.phase==='drive'&&!!r.city&&r.openLAN&&r.pingTarget==='hub'})
  await wait(guest,()=>!document.querySelector('#menuOnline').hidden)
  console.log('The Global City host is driving and is counted online in the guest menu')
  const before=await host.evaluate(()=>highwayReport().rideTime)
  await guest.locator('#city').tap()
  // The guest is allowed to start driving on its own while it connects.
  await wait(guest,()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  console.log('Guest tapped the City card and entered the playable City; waiting for the actual host seat')
  try{
    await Promise.all([[host,'Guest'],[guest,'Host']].map(([p,name])=>wait(p,n=>{
      const r=highwayReport();return r.phase==='drive'&&r.openLAN&&r.drivers===2&&r.peer===n&&r.networkPath==='bridge'&&r.gaps[0]<Infinity
    },name,26000)))
  }catch(e){throw Error('Two City card presses did not connect: '+JSON.stringify({roles,guestN,firstDataAt,releasedAt,scanAt}),{cause:e})}
  assert.deepEqual(issues,[])
  assert(guestN===1&&!roles.includes('Guest:r'),'The joiner must not abandon the host for another room')
  assert((await host.evaluate(()=>highwayReport().rideTime))>=before,'The host must keep its ride')
  if(slow)assert(firstDataAt&&releasedAt-scanAt>=9700,'Regression did not exceed the old scan timeout')
  console.log(JSON.stringify({touchProfiles:2,paired:true,roleChanges:roles,guestSearches:guestN,previewMs:slow?releasedAt-scanAt:null,issues}))
}finally{
  for(const t of timers)clearTimeout(t)
  try{await browser?.close()}finally{await server.httpServer.close()}
}
