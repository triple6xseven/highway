// Two fresh browser profiles, production game and real Worker handlers. No live services.
// CHROMIUM_EXECUTABLE=/path/to/chromium node tests/city-downhill-connected.mjs
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {build,preview} from 'vite'
import {localRelay} from './local-relay.js'

const root=fileURLToPath(new URL('../',import.meta.url))
const out=resolve(root,'.local/city-downhill-connected')
const relay='ws://127.0.0.1:45841/v1/'
process.env.VITE_HIGHWAY_BRIDGE=relay
await build({root,logLevel:'error',build:{outDir:out,emptyOutDir:true}})
const server=await preview({root,base:'/highway/',configFile:false,logLevel:'error',build:{outDir:out},
  preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const {stats,upgrade}=await localRelay(),profiles=[],errors=[],posts=[],navigations=new Map()
const tests=[{label:'Kestrel Shelf',idx:9,id:'ridge9'},{label:'Saltglass Causeway',idx:8,id:'ridge8'}]
let browser,stage='load'
const step=s=>{stage=s;console.log(s)}
const tap=(p,id)=>p.locator('#'+id).tap()
const wait=(p,fn,data)=>p.waitForFunction(fn,data,{timeout:85000,polling:50})
const report=p=>p.evaluate(()=>highwayReport())
const each=(fn)=>Promise.all(profiles.map(fn))
const compact=r=>({build:r.build,phase:r.phase,open:r.openLAN,drivers:r.drivers,peer:r.peer,network:r.networkPath,
  city:r.city&&{pass:r.city.pass,climb:r.city.climb,map:r.city.map,x:r.city.x,z:r.city.z},course:r.course,
  timer:r.descent,metres:r.metres,speed:r.speed,remoteSpeed:r.remoteSpeed,gap:r.gaps,rideTime:r.rideTime,warps:r.warps,
  contacts:r.contacts,transport:r.transport,lost:r.lost,lanFallback:r.lanFallback})

async function profile(name){
 const context=await browser.newContext({viewport:{width:896,height:414},deviceScaleFactor:1,hasTouch:true,serviceWorkers:'block'})
 const page=await context.newPage()
 page.setDefaultTimeout(75000)
 navigations.set(page,0)
 page.on('framenavigated',frame=>{if(frame===page.mainFrame())navigations.set(page,navigations.get(page)+1)})
 page.on('pageerror',error=>errors.push([name,error.message]))
 page.on('console',message=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push([name,message.text()])})
 const endpoint=/^ws:\/\/127\.0\.0\.1:45841\/v1\/[a-f0-9]{32}\/[a-z0-9]+$/
 await page.route('**/*',r=>{
   const request=r.request(),url=new URL(request.url())
   if(request.method()==='POST')posts.push([name,url.pathname])
   return url.origin===origin&&request.method()!=='POST'?r.continue():r.abort('blockedbyclient')
 })
 await page.routeWebSocket(/^ws[s]?:\/\//,ws=>endpoint.test(ws.url())?upgrade(ws):ws.close())
 await page.addInitScript(({name,found})=>{
   localStorage.setItem('highway.afterglow.v1',JSON.stringify({nick:name,muted:true,
     quality:'eco',quickMode:'global',globalGroup:'CITYDOWNHILLQA',shareVisits:false,
     cityChallenges:false,showLeader:false,graphics:{adaptiveQuality:false,target:'30'}}))
   // A known route fixture, not a local driver pose or a mocked race.
   localStorage.setItem('highway.city.explore1',found)
   globalThis.RTCPeerConnection=class {constructor(){throw Error('Global QA must not open WebRTC')}}
 },{name,found:tests.map(t=>t.id).join('|')})
 profiles.push(page)
 await page.goto(url)
 await wait(page,()=>window.highwayReport?.().draws>0)
 await tap(page,'online')
 await wait(page,()=>highwayReport().phase==='room')
 return page
}
async function summit(p,{label,idx}){
 await tap(p,'cityStop')
 await tap(p,'passView')
 const row=p.locator('#passList button').filter({hasText:label})
 await row.tap()
 await p.locator('#passSummit:enabled').tap()
 await wait(p,({label,idx})=>{
   const r=highwayReport();return r.phase==='drive'&&r.city?.pass===label&&!r.city.map&&r.descent?.index===idx&&r.descent.direction===1&&r.course===null
 },{label,idx})
 return report(p)
}
async function regather(guest,label,hostName){
 await tap(guest,'cityStop') // The connected map should open directly on Drivers.
 const row=guest.locator('#driverList .mapDriver').filter({hasText:hostName})
 await row.locator('.joinDriver:enabled').tap()
 await wait(guest,label=>{const r=highwayReport();return r.city?.pass===label&&!r.city.map&&r.course===null&&r.drivers===2},label)
 return report(guest)
}
async function driveTogether(label,start){
 await each(p=>p.keyboard.down('w'))
 try{
  return await each(async(p,i)=>{
    const startClimb=start[i].city.climb
    await wait(p,({startClimb,label})=>{
      const r=highwayReport();return r.phase==='drive'&&r.city?.pass===label&&r.drivers===2&&r.city.climb<=startClimb-16&&r.speed>1&&r.remoteSpeed>1&&r.networkPath==='bridge'&&!r.lost&&!r.lanFallback
    },{startClimb,label})
    return report(p)
  })
 }finally{await each(p=>p.keyboard.up('w'))}
}
async function returnCity(p){
 await tap(p,'cityStop')
 await tap(p,'mapView')
 await tap(p,'travelSpot')
 await wait(p,()=>{const r=highwayReport();return r.phase==='drive'&&r.city&&!r.city.pass&&!r.city.map&&r.drivers===2&&!r.course&&r.networkPath==='bridge'})
 return report(p)
}
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
  args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
   '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows',
   '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
 const host=await profile('Host A')
 step('Host opens a Global 3D City ride')
 await tap(host,'ruleToggle')
 await host.locator('#format button[data-len="-5"]').tap()
 await tap(host,'startOpen')
 await wait(host,()=>{const r=highwayReport();return r.phase==='drive'&&r.city&&r.openLAN&&r.drivers===1&&r.draws>0})
 const guest=await profile('Guest B')
 step('Guest joins the same open City ride')
 await guest.locator('#nearbyRooms button').filter({hasText:'Host A'}).tap()
 await each(p=>wait(p,()=>{const r=highwayReport();return r.phase==='drive'&&r.city&&r.drivers===2&&r.openLAN&&r.networkPath==='bridge'}))
 const city0=await each(report),activeSockets=stats.closed
 assert.deepEqual(city0.map(r=>r.peer),['Guest B','Host A'])
 if(process.env.GITHUB_SHA)assert(city0.every(r=>process.env.GITHUB_SHA.startsWith(r.build)&&r.build.length>=7),'Expected the exact requested source build')
 const trips=[]
 for(const t of tests){
   step('Host enters '+t.label+' from the City map')
   await summit(host,t)
   assert(!(await report(guest)).city.pass,'Guest is still in the city until opting to join')
   if(t.idx===9){
     step('Guest uses Drivers → Join to follow to '+t.label)
     await regather(guest,t.label,'Host A')
   }else{
     step('Guest independently starts the same descent via Summit ↓')
     await summit(guest,t)
   }
   const begin=await each(report)
   assert(begin.every(r=>r.city.pass===t.label&&r.course===null))
   assert(begin.every(r=>r.drivers===2&&r.openLAN))
   step('Drive both cars and observe the other moving downhill')
   const moved=await driveTogether(t.label,begin)
   assert(moved.every((r,i)=>r.city.climb<begin[i].city.climb&&r.rideTime>=city0[i].rideTime))
   assert(moved.every(r=>r.course===null&&r.descent?.direction!==-1))
   if(t.idx===8)assert(moved.every(r=>r.descent?.index===8&&r.descent?.direction===1))
   step('Return both through the City map without leaving the same ride')
   const returned=await each(returnCity)
   assert(returned.every((r,i)=>r.rideTime>=moved[i].rideTime&&r.peer===city0[i].peer))
   trips.push({route:t.label,begin:begin.map(compact),moved:moved.map(compact),returned:returned.map(compact)})
 }
 assert.equal(stats.closed,activeSockets,'No socket should close during the two Downhill round trips')
 assert(stats.frames>40)
 assert.deepEqual([...navigations.values()],[1,1],'Neither client may reload to change the shared route')
 assert.deepEqual(errors,[])
 assert.deepEqual(posts,[])
 console.log(JSON.stringify({city:city0.map(compact),trips,stats,mainNavigations:[...navigations.values()]}))
}catch(e){
 console.error('Failed at '+stage+':',await each(async p=>compact(await report(p))).catch(()=>null),stats)
 throw e
}finally{
 await Promise.all([browser?.close(),server.close()])
}
