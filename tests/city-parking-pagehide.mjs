import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {preferenceKey} from '../src/preferences.js'

// Packaged City entry, live touch driving and real preference code. Event
// delivery is deliberately controlled; this is not native iOS event ordering.
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(key=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    const write=Storage.prototype.setItem
    const read=Storage.prototype.getItem
    window.parkWrites=[]
    window.parkReads=0
    Storage.prototype.getItem=function(name){
      if(name===key)parkReads++
      return read.apply(this,arguments)
    }
    Storage.prototype.setItem=function(name,value){
      const previous=name===key?JSON.parse(read.call(this,key)??'{}').cityPark:undefined
      const next=name===key?JSON.parse(value).cityPark:undefined
      if(next)parkWrites.push({changed:JSON.stringify(previous)!==JSON.stringify(next),pose:next})
      return write.apply(this,arguments)
    }
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',quality:'eco',
      muted:true,view:'chase',control:'touch',weather:'clear',graphics:{target:'30',adaptiveQuality:false,resolution:60}}))
  },preferenceKey)
  const page=await context.newPage()
  const errors=[]
  page.setDefaultTimeout(75000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',message=>{
    if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push(message.text())
  })
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{polling:100})
  const tap=selector=>page.locator(selector).tap()
  async function launch(){
    await page.goto(addr,{waitUntil:'domcontentloaded'})
    await wait(()=>window.highwayReport?.().draws>0)
    await tap('#city')
    await wait(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  }
  await launch()
  const touch=await context.newCDPSession(page),gas=await page.locator('#gas').boundingBox()
  assert(gas)
  try{
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gas.x+gas.width/2,y:gas.y+gas.height/2,id:1}]})
    await wait(()=>highwayReport().city.z<221)
  }finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  const record=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)).cityPark,preferenceKey)
  const direct=await page.evaluate(()=>{
    const event=()=>new PageTransitionEvent('pagehide',{persisted:true}),n=parkReads
    dispatchEvent(event())
    dispatchEvent(event())
    return {writes:parkWrites,reads:parkReads-n}
  })
  assert.equal(direct.writes.length,1,'direct suspension then duplicate pagehide writes one position')
  assert.equal(direct.reads,1,'repeated browser events do not reparse or serialize the preferences')
  assert(direct.writes[0].changed)
  const first=await record()
  assert(first.z<221&&Number.isFinite(first.altitude))
  await wait(()=>highwayReport().phase==='pause')
  await launch()
  const reentered=await page.evaluate(()=>highwayReport().city)
  assert(Math.hypot(reentered.x-first.x,reentered.z-first.z)<.25,'City resumes the actual saved position')
  // When the document has already paused, a subsequent pagehide should
  // not restart input or produce another committed parking pose.
  await tap('#pause')
  await wait(()=>highwayReport().phase==='pause')
  const history=await page.evaluate(()=>{
    const n=parkWrites.length,reads=parkReads
    dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))
    return {before:n,after:parkWrites.length,reads:parkReads-reads}
  })
  assert.equal(history.after,history.before)
  assert.equal(history.reads,0)
  assert.deepEqual(errors,[])
  console.log('City parking: direct pagehide, duplicate pagehide, Pause → pagehide, and real reload preserve one settled position.')
}finally{await browser?.close();await server.close()}
