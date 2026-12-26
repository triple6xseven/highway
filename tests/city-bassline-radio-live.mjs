// Native City Bassline: real touch ingress and built-in radio analyser.
// Every external request is blocked; no station stream is fetched.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {elevation} from '../src/city/atlas.js'
import {basslineDescentIndex} from '../src/city/bassline-gate.js'
import {climbByIndex,entryGate,crest} from '../src/city/climbs.js'
const basslineGate=climbByIndex(basslineDescentIndex),gateX=basslineGate.x-entryGate.side*basslineGate.dir,gateZ=basslineGate.z-3*basslineGate.dir

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,
    args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio','--autoplay-policy=no-user-gesture-required']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  const packets=[]
  await context.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.pathname.includes('/records-v1/'))packets.push(url.pathname)
    return url.origin===origin?route.continue():route.abort()
  })
  await context.routeWebSocket('**/*',socket=>socket.close())
  await context.addInitScript(park=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    window.radioProof={reads:0,active:0}
    const Native=window.AudioContext||window.webkitAudioContext,proto=Native.prototype,create=proto.createAnalyser
    proto.createAnalyser=function(){
      const a=create.call(this),get=a.getFloatFrequencyData.bind(a)
      a.getFloatFrequencyData=function(out){
        get(out);window.radioProof.reads++
        if(out.some(value=>Number.isFinite(value)&&value>-75))window.radioProof.active++
      };return a
    }
    const raf=requestAnimationFrame.bind(window)
    let stamp,now=performance.now()
    window.requestAnimationFrame=callback=>raf(t=>{if(stamp!==t){stamp=t;now+=1000/60}callback(now)})
    if(!localStorage.getItem('highway.afterglow.v1'))localStorage.setItem('highway.afterglow.v1',JSON.stringify({
      quickMode:'solo',quality:'eco',muted:false,music:true,track:'afterglow',radioPreset:'',smooth:false,control:'touch',handling:'sport',weather:'clear',view:'chase',cityChallenges:false,
      cityPark:park,graphics:{adaptiveQuality:false,target:'30',resolution:60,effects:'low',shadows:'off'},
      mountainPass:8,passDirection:-1,showLeader:false}))
  },{x:gateX,z:gateZ,altitude:elevation(gateX,gateZ),azimuth:0,spot:'glass',ridge:0})
  const p=await context.newPage(),errors=[]
  p.setDefaultTimeout(150000)
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const el=id=>p.locator('#'+id),tap=id=>el(id).tap()
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{polling:100})
  const report=()=>p.evaluate(()=>highwayReport())
  const found=()=>p.evaluate(()=>localStorage.getItem('highway.city.bassline1'))
  await p.goto(addr,{waitUntil:"domcontentloaded"})
  await wait(()=>window.highwayReport?.().draws>0)
  await tap("city")
  await wait(()=>highwayReport().phase==="drive"&&!!highwayReport().city)
  const touch=await context.newCDPSession(p)
  async function gasUntil(fn,arg){
    const rect=await el('gas').boundingBox()
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x+rect.width/2,y:rect.y+rect.height/2,id:1}]})
    try{await wait(fn,arg)}
    finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  }
  const before=await report()
  console.log("Street ready",before.city)
  const street=await p.evaluate(()=>({...window.radioProof}));await p.waitForTimeout(500)
  assert.equal(await p.evaluate(()=>window.radioProof.reads),street.reads,'street does not sample radio bands')
  await gasUntil(({name,station})=>{
    const r=highwayReport()
    return r.city?.pass===name&&r.city.climb>station&&r.passStream?.resident>0&&!r.lost
  },{name:basslineGate.name,station:crest-20})
  const approached=await report()
  console.log("Native mountain reached",approached.city)
  await wait(old=>window.radioProof.active>old+1,street.active)
  const mountainAudio=await p.evaluate(()=>({...window.radioProof}))
  assert(mountainAudio.reads>street.reads,'native Bassline drives the actual radio analyser')
  assert.equal(approached.warps,before.warps+1,'Only the original left-lens handoff launches at the summit')
  assert.equal(approached.hits,0)
  assert.equal(await found(),'1')
  assert(await p.evaluate(()=>localStorage.getItem('highway.city.explore1')?.split('|').includes('ridge16')))
  await tap('pause');await wait(()=>highwayReport().phase==='pause')
  const pausedAudio=await p.evaluate(()=>({...window.radioProof}));await p.waitForTimeout(600)
  assert.equal(await p.evaluate(()=>window.radioProof.reads),pausedAudio.reads,'pause releases the native visual analyser')
  console.log('Native radio analyser',JSON.stringify({street,mountainAudio,pausedAudio}))
  assert.deepEqual(errors,[])
  assert.deepEqual(packets,[],'no Global scores or historical tape downloads in Solo')
  console.log('Physical City lens, connected pass and restored native menu identity',approached.city.pass,approached.city.climb)
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve))}
