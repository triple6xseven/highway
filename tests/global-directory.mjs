import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {localRelay} from './local-relay.js'

// Optional transport regression: no graphics, external endpoints or WebRTC.
const root=fileURLToPath(new URL('../',import.meta.url))
const relay='ws://127.0.0.1:45841/v1/'
process.env.VITE_HIGHWAY_BRIDGE=relay
const server=await createServer({root,configFile:false,logLevel:'error',appType:'custom',
  cacheDir:resolve(root,'.local/global-directory-vite'),optimizeDeps:{noDiscovery:true},
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
const errors=[]
let browser
try{
  await server.listen()
  const origin='http://127.0.0.1:'+server.httpServer.address().port
  const {upgrade,stats}=await localRelay()
  const path=/^[a-f0-9]{32}\/(?:r(?:[0-9]|1[01])|g[a-f0-9]{24})$/
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--disable-dev-shm-usage']})

  async function profile(host){
    const context=await browser.newContext({serviceWorkers:'block'})
    const page=await context.newPage()
    page.setDefaultTimeout(15000)
    page.on('pageerror',error=>errors.push(error.message))
    await page.route('**/*',r=>{
      const url=r.request().url()
      if(url===origin+'/')return r.fulfill({contentType:'text/html',body:'<!doctype html><title>Global directory QA</title>'})
      return new URL(url).origin===origin?r.continue():r.abort('blockedbyclient')
    })
    await page.routeWebSocket(/^ws[s]?:\/\//,ws=>
      ws.url().startsWith(relay)&&path.test(ws.url().slice(relay.length))?upgrade(ws):ws.close())
    await page.goto(origin+'/')
    await page.evaluate(async host=>{
      globalThis.RTCPeerConnection=class{constructor(){throw Error('Global QA must not open WebRTC')}}
      const {LanLink}=await import('/src/lan.js')
      const qa=window.qa={cards:null,ready:false,closed:[],
        async start(){
          qa.ready=false
          qa.link=new LanLink({
            world:true,group:'LIFECYCLEQA',ready:()=>{qa.ready=true},
            rooms:value=>{qa.cards=value.map(card=>card.info.driver.nick)},
            preview:()=>({driver:{nick:'TestHost'}}),
            onClose:reason=>qa.closed.push(reason)
          })
          await qa.link.start(host)
        }
      }
      await qa.start()
    },host)
    await page.waitForFunction(()=>qa.ready)
    return page
  }
  const guest=await profile(false)
  const snapshot=()=>guest.evaluate(()=>({entries:qa.link.connections.size,cards:qa.cards}))
  await guest.waitForFunction(()=>qa.cards?.length===0)
  assert.deepEqual(await snapshot(),{entries:0,cards:[]},'Do not allocate links for a vacant directory')

  const host=await profile(true)
  await guest.waitForFunction(()=>qa.cards?.[0]==='TestHost')
  assert.deepEqual(await snapshot(),{entries:1,cards:['TestHost']})

  await host.evaluate(()=>qa.link.close())
  await guest.waitForFunction(()=>qa.cards?.length===0)
  await guest.evaluate(()=>qa.link.rescan())
  assert.deepEqual(await snapshot(),{entries:0,cards:[]},'Refresh must not probe vacant Global slots')

  await host.evaluate(()=>qa.start())
  await guest.waitForFunction(()=>qa.cards?.[0]==='TestHost')
  assert.deepEqual(await snapshot(),{entries:1,cards:['TestHost']})
  assert.deepEqual(await guest.evaluate(()=>qa.closed),[])
  assert.deepEqual(errors,[])
  assert(stats.accepted>=3&&stats.closed>=1&&stats.frames>0,'Expected local Worker traffic and a closed host')
  console.log('Two profiles discovered, lost and rediscovered a Global room without probing vacant slots.',JSON.stringify(stats))
}finally{
  await Promise.all([browser?.close(),server.close()])
}
