import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,fs:{allow:[root,modules]}}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader']})
  const ctx=await browser.newContext({viewport:{width:568,height:320},hasTouch:true,serviceWorkers:'block'})
  await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await ctx.routeWebSocket(/^wss?:\/\//,s=>s.close())
  await ctx.addInitScript(()=>{
    window.mockConnected=true
    Object.defineProperty(navigator,'onLine',{get:()=>window.mockConnected})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',globalGroup:'NIGHTSHIFT',muted:true}))
  })
  const page=await ctx.newPage(),errors=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',error=>errors.push(String(error)))
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  const notice=page.locator('#globalRecordsNotice'),modes=page.locator('#rideType')
  assert.equal(await notice.isVisible(),false)
  assert.equal(await modes.getAttribute('aria-describedby'),'rideHelp')
  await page.locator('[data-net=global]').tap()
  assert.equal(await notice.isVisible(),true)
  assert.match(await notice.textContent(),/Global scores are public, even in named rooms\. A leading run can share its route\./)
  assert.equal(await modes.getAttribute('aria-describedby'),'rideHelp globalRecordsNotice')
  assert.match(await page.locator('#rideHelp').textContent(),/Group/)
  for(const [width,height] of [[568,320],[320,568],[896,414]]){
    await page.setViewportSize({width,height})
    const [n,d]=await Promise.all([notice.boundingBox(),page.locator('#downhill').boundingBox()])
    assert.ok(n.x>=0&&n.y>=0&&n.x+n.width<=width&&n.y+n.height<=d.y&&d.y+d.height<=height,`Notice and Downhill must stay in view at ${width}×${height}`)
  }
  await page.evaluate(()=>{window.mockConnected=false;window.dispatchEvent(new Event('offline'))})
  assert.equal(await notice.isVisible(),true)
  assert.equal(await page.locator('#globalReconnectNotice').isVisible(),true)
  assert.match(await page.locator('#rideHelp').textContent(),/Offline · Solo/)
  await page.evaluate(()=>{window.mockConnected=true;window.dispatchEvent(new Event('online'))})
  assert.equal(await notice.isVisible(),true)
  await page.locator('[data-net=lan]').tap()
  assert.equal(await notice.isVisible(),false)
  assert.equal(await page.locator('#globalReconnectNotice').isVisible(),false)
  await page.locator('#settings').tap()
  assert.match(await page.locator('#worldGhostHelp').textContent(),/what you see, not what you share/)
  assert.equal(await page.locator('#showLeader').getAttribute('aria-describedby'),'worldGhostHelp')
  assert.equal(await page.locator('#challengeReflexCore,#reflexRivalHelp').count(),0,
    'Recorded ghosts use the regular setting without a separate live opponent')
  await page.locator('#close').tap()
  await page.locator('[data-net=solo]').tap()
  await page.locator('#online').tap()
  await page.waitForFunction(()=>highwayReport().phase==='room')
  assert.equal(await page.locator('#partyRecordsNotice').isVisible(),false,'Entering Party alone does not publish to Global')
  await page.goto(url+'?qa=invite#party/global/NIGHTSHIFT')
  await page.locator('#joinPartyLink').tap()
  await page.waitForFunction(()=>highwayReport().phase==='room')
  assert.equal(await page.locator('#partyRecordsNotice').isVisible(),true,'Named Global invitations must disclose publication before creating or joining a room')
  assert.deepEqual(errors,[])
  console.log('Global publication disclosure is visible in the menu and Party; it accounts for reconnecting, across 3 viewport sizes.')
}finally{
  await browser?.close()
  await server.close()
}
