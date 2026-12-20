import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {build,preview} from 'vite'
import {localRelay} from './local-relay.js'

const root=fileURLToPath(new URL('../',import.meta.url))
const out=resolve(root,'.local/room-invite-lifetime')
const relay='ws://127.0.0.1:45841/v1/'
process.env.VITE_HIGHWAY_BRIDGE=relay
await build({root,logLevel:'error',build:{outDir:out,emptyOutDir:true},plugins:[{
  name:'room-invite-test-entry',
  transform(code,id){
    if(!id.endsWith('/src/main.js'))return
    const point='window.highwayReport=()=>'
    assert(code.includes(point),'Test still calls the shipped room invitation action')
    return code.replace(point,'window.acceptFixtureInvite=()=>room.joinInvite("fixture-only","fixture-only");\n  '+point)
  }
}]})
const server=await preview({root,base:'/highway/',configFile:false,logLevel:'error',build:{outDir:out},
  preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const {stats,upgrade}=await localRelay()
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const context=await browser.newContext({viewport:{width:896,height:414},hasTouch:true,serviceWorkers:'block'})
  const page=await context.newPage()
  const errors=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',err=>errors.push(err.message))
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  const endpoint=/^ws:\/\/127\.0\.0\.1:45841\/v1\/[a-f0-9]{32}\/[a-z0-9]+$/
  await page.routeWebSocket(/^ws[s]?:\/\//,ws=>endpoint.test(ws.url())?upgrade(ws):ws.close())
  await page.addInitScript(()=>{
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({nick:'Invite test',muted:true,
      quality:'eco',quickMode:'global',globalGroup:'INVITETEST',shareVisits:false,
      graphics:{adaptiveQuality:false,target:'30'}}))
    globalThis.RTCPeerConnection=class{constructor(){throw Error('Global QA must not open real WebRTC')}}
  })
  await page.clock.install()
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await page.locator('#online').tap()
  await page.waitForFunction(()=>highwayReport().phase==='room')
  const roomState=page.locator('#lanState'),notice=page.locator('#notice')
  const joining='Joining friend…'
  const unavailable='Room unavailable. Try another invitation.'
  const begin=async()=>{
    await page.evaluate(()=>acceptFixtureInvite())
    await roomState.filter({hasText:joining}).waitFor()
  }
  await roomState.filter({hasText:'No open rooms'}).waitFor()
  await begin()
  await page.locator('#methodCode').tap()
  await page.locator('#shortCode').waitFor()
  await page.clock.fastForward(24010)
  assert.equal(await notice.filter({hasText:unavailable}).isVisible(),false,
    'An abandoned invitation must not report failure on the independent Short code screen')
  await page.locator('#methodLan').tap()
  await roomState.filter({hasText:'No open rooms'}).waitFor()
  // Replacing an invitation restarts its deadline; the older result can't
  // finish the current invitation. A current expiry still reports failure.
  await begin()
  await page.clock.fastForward(12010)
  await begin()
  await page.clock.fastForward(12000)
  assert(await roomState.filter({hasText:joining}).isVisible())
  assert.equal(await notice.filter({hasText:unavailable}).isVisible(),false)
  await page.clock.fastForward(12010)
  await notice.filter({hasText:unavailable}).waitFor()
  await roomState.filter({hasText:'No open rooms'}).waitFor()
  assert.equal(await roomState.filter({hasText:joining}).count(),0)

  await begin()
  await page.locator('#quitOnline').tap()
  await page.waitForFunction(()=>highwayReport().phase==='menu')
  await page.clock.fastForward(24010)
  assert.equal(await notice.filter({hasText:unavailable}).isVisible(),false,'Closing the lobby abandons its invitation')
  assert.deepEqual(errors,[])
  assert(stats.accepted>0&&stats.frames>0)
  console.log('Room invitations: abandoned searches remain silent after changing method or closing; superseded deadlines cannot finish a fresh request; a live invitation reports timeout and restores the ordinary room list.')
}finally{
  await Promise.all([browser?.close(),server.close()])
}
