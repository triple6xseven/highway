import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {build,preview} from 'vite'
import {localRelay} from './local-relay.js'

// Real packaged iPhone-profile client, with the game's Worker running
// against an isolated in-memory relay. Synthetic page transitions permit
// instrumenting the socket before the browser itself destroys the document.
const root=fileURLToPath(new URL('../',import.meta.url))
const outDir='.local/mobile-online-terminal'
process.env.VITE_HIGHWAY_BRIDGE='ws://127.0.0.1:45841/v1/'
await build({root,logLevel:'error',build:{outDir}})
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',
  build:{outDir},preview:{host:'127.0.0.1',port:0}})
const {upgrade}=await localRelay()
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:667,height:375},deviceScaleFactor:1,serviceWorkers:'block'})
  const page=await context.newPage(),errors=[]
  page.setDefaultTimeout(15000)
  page.on('pageerror',err=>errors.push(err.message))
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  const endpoint=/^ws:\/\/127\.0\.0\.1:45841\/v1\/[a-f0-9]{32}\/[a-z0-9]+$/
  await page.routeWebSocket(/^ws[s]?:\/\//,ws=>endpoint.test(ws.url())?upgrade(ws):ws.close())
  await context.addInitScript(()=>{
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({nick:'Room exit test',muted:true,
      quality:'eco',quickMode:'global',globalGroup:'EXITTEST',shareVisits:false,
      graphics:{adaptiveQuality:false,target:'30'}}))
    const Native=window.WebSocket
    window.fixtureSockets=[]
    window.WebSocket=class extends Native{
      constructor(url,...options){
        super(url,...options)
        if(url.startsWith('ws://127.0.0.1:45841/'))fixtureSockets.push(this)
      }
    }
  })
  await page.goto(addr)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await page.locator('#online').tap()
  await page.locator('#lanHost').tap()
  await page.locator('#lanTitle').filter({hasText:'Room open'}).waitFor()
  const exercise=await page.evaluate(()=>{
    const host=fixtureSockets.at(-1),start=fixtureSockets.length
    const hide=persisted=>dispatchEvent(new PageTransitionEvent('pagehide',{persisted}))
    hide(true)
    const frozen=host.readyState
    dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
    const restored=host.readyState
    hide(false)
    const closed=host.readyState
    hide(false)
    dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
    dispatchEvent(new Event('online'))
    return {frozen,restored,closed,extraSockets:fixtureSockets.length-start}
  })
  assert.equal(exercise.frozen,1,'BFCache should leave a live hosted room intact')
  assert.equal(exercise.restored,1,'Return must retain the exact hosted room')
  assert(exercise.closed>=2,'Terminal pagehide left the hosted room socket open')
  assert.equal(exercise.extraSockets,0,'Late callbacks reopened a socket after terminal exit')
  assert.deepEqual(errors,[])
  console.log(JSON.stringify(exercise))
}finally{await browser?.close();await server.close()}
