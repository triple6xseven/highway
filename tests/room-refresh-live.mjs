import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {build,preview} from 'vite'
import {localRelay} from './local-relay.js'

// Exercise the actual Online → Refresh control on a deliberately slow local
// directory. Hold only replies to this guest; no production traffic or changes
// to the game's timers, networking code, UI or ready/rooms messages.
const root=fileURLToPath(new URL('../',import.meta.url))
const out=resolve(root,'.local/room-refresh-lifetime')
process.env.VITE_HIGHWAY_BRIDGE='ws://127.0.0.1:45841/v1/'
await build({root,logLevel:'error',build:{outDir:out,emptyOutDir:true}})
const server=await preview({root,base:'/highway/',configFile:false,logLevel:'error',build:{outDir:out},
  preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const {upgrade}=await localRelay()
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const ctx=await browser.newContext({viewport:{width:896,height:414},hasTouch:true,serviceWorkers:'block'})
  const page=await ctx.newPage(),errors=[],guests=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',err=>errors.push(err.message))
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  const endpoint=/^ws:\/\/127\.0\.0\.1:45841\/v1\/[a-f0-9]{32}\/([a-z0-9]+)$/
  await page.routeWebSocket(/^ws[s]?:\/\//,ws=>{
    const id=endpoint.exec(ws.url())?.[1]
    if(!id)return ws.close()
    if(!id.startsWith('g'))return upgrade(ws)
    const pending=[];let hold=true
    guests.push(()=>{hold=false;for(const m of pending)ws.send(m);pending.length=0})
    return upgrade({url:()=>ws.url(),onMessage:f=>ws.onMessage(f),onClose:f=>ws.onClose(f),
      close:opts=>ws.close(opts),send:m=>hold?pending.push(m):ws.send(m)})
  })
  await page.addInitScript(()=>{
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({nick:'Refresh test',muted:true,
      quality:'eco',quickMode:'global',globalGroup:'REFRESHTEST',shareVisits:false,
      graphics:{adaptiveQuality:false,target:'30'}}))
  })
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await page.locator('#online').tap()
  await page.locator('#lanRefresh').waitFor()
  // Wait for the worker's socket callback, not a fixed race against the UI.
  const waitGuest=async n=>{
    const due=Date.now()+10000
    while(guests.length<n&&Date.now()<due)await new Promise(r=>setTimeout(r,10))
  }
  await waitGuest(1)
  assert.equal(guests.length,1)
  for(let i=0;i<5;i++)await page.locator('#lanRefresh').tap()
  await page.locator('#lanState').filter({hasText:'Refreshing'}).waitFor()
  assert.equal(guests.length,1,'Refresh while the directory opens must retain its live guest socket')
  guests[0]()
  await page.locator('#lanState').filter({hasText:'No open rooms'}).waitFor()
  await page.locator('#methodCode').tap()
  await page.locator('#methodLan').tap()
  await waitGuest(2)
  assert.equal(guests.length,2,'A deliberate change of connection method still starts a fresh search')
  guests[1]()
  await page.locator('#lanState').filter({hasText:'No open rooms'}).waitFor()
  assert.deepEqual(errors,[])
  console.log('Online → Refresh: five taps before first directory ready; one live guest socket; rooms arrive, and changing methods opens a fresh directory.')
}finally{
  await Promise.all([browser?.close(),server.close()])
}
