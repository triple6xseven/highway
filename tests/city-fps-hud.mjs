import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'
import {fileURLToPath} from 'node:url'

// Use the real touch entry and a known pass; no changes to the runtime camera,
// simulation clock or WebGL renderer. Seed only existing saved settings.
const root=fileURLToPath(new URL('../',import.meta.url))
const modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,fs:{allow:[root,modules]}}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:{args:['--enable-unsafe-swiftshader']})
  const context=await browser.newContext({...devices['iPhone 11 Pro Max landscape'],deviceScaleFactor:1,
    serviceWorkers:'block',reducedMotion:'reduce'})
  await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  // Reflow after showing representative online cards, with no live peers.
  await context.route('**/src/main.js*',async r=>{
    const response=await r.fetch()
    await r.fulfill({response,body:(await response.text())+'\nwindow.reflowTestHud=touchLayout.apply\n'})
  })
  await context.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1[:/])/,s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    Object.defineProperty(navigator,'standalone',{value:true})
    localStorage.setItem('highway.city.explore1','ridge6')
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',muted:true,
      quality:'eco',meter:false,smooth:true,view:'chase',graphics:{target:'30'}}))
  })
  const p=await context.newPage()
  p.setDefaultTimeout(75000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const el=id=>p.locator('#'+id)
  const tap=id=>el(id).tap()
  const ready=()=>p.waitForFunction(()=>window.highwayReport?.().draws>0)
  const measured=()=>p.waitForFunction(()=>/^(?:<1|\d+) FPS$/.test(document.querySelector('#fps b').textContent))
  const sizes=[[896,414],[414,896],[667,375],[568,320],[375,667],[320,568]]
  await p.goto(url)
  await ready()
  await tap('city')
  await p.waitForFunction(()=>highwayReport().city&&highwayReport().phase==='drive')
  assert.equal(await el('fps').isHidden(),true,'FPS readout starts hidden when disabled')
  await tap('cityStop')
  await tap('passView')
  await p.locator('#passList button').filter({hasText:'Ember Circuit'}).tap()
  await tap('passSummit')
  await p.waitForFunction(()=>highwayReport().city?.pass==='Ember Circuit')
  await tap('pause')
  await tap('viewTab')
  for(const [w,h] of sizes){
    await resize(w,h)
    await el('fpsOptions').scrollIntoViewIfNeeded()
    const inaccessible=await el('fpsOptions').evaluate(group=>[...group.children].filter(b=>{
      const {x,y,width,height}=b.getBoundingClientRect()
      return b.scrollWidth>b.clientWidth+1||!b.contains(document.elementFromPoint(x+width/2,y+height/2))
    }).map(b=>b.id))
    assert.deepEqual(inaccessible,[],w+'x'+h+' FPS mode settings')
  }
  await resize(896,414)
  assert.equal(await el('meterOff').getAttribute('aria-pressed'),'true')
  await tap('meter')
  assert.equal(await el('meter').getAttribute('aria-pressed'),'true')
  assert.equal(await el('fps').isHidden(),true,'No readout in the pause menu')
  await tap('resume')
  await measured()
  assert.equal(await el('fps').getAttribute('data-mode'),'number')
  assert.equal(await p.locator('#fps small').isHidden(),true)
  assert.match(await el('fps').innerText(),/^(?:<1|\d+) FPS$/)
  for(const [w,h] of sizes){
    await resize(w,h)
    assert.deepEqual(await overlap(),[],w+'x'+h+' number-only')
  }
  await resize(896,414)
  await tap('pause')
  await tap('viewTab')
  await tap('meterCap')
  assert.equal(await el('meterCap').getAttribute('aria-pressed'),'true')
  await tap('resume')
  await measured()
  assert.equal(await el('fps').getAttribute('data-mode'),'detail')
  assert.equal(await el('fps').getAttribute('aria-live'),'off')
  assert.equal(await el('fps').getAttribute('aria-label'),'Frame rate')
  assert.equal(await el('fps').getAttribute('data-pace'),'profile')
  assert.equal(await p.locator('#fps small').textContent(),'Custom · 30 cap')
  assert.equal(await p.evaluate(()=>highwayReport().targetFps),30)

  function overlap(social=false){return p.evaluate(social=>{
    const meter=document.querySelector('#fps'),value=meter.firstElementChild,pace=meter.lastElementChild
    const ride=document.querySelector('#rideSocial'),ping=document.querySelector('#ridePing')
    const rideLabel=ride.firstElementChild,pingValue=ping.lastElementChild
    const before=[value.textContent,pace.textContent,ride.hidden,ping.hidden,rideLabel.textContent,pingValue.textContent]
    // Test the longest cap label near the online badges without a live room.
    value.textContent='120 FPS'
    pace.textContent='Custom · Display pace'
    if(social){
      ride.hidden=ping.hidden=false
      rideLabel.textContent='Global · Host'
      pingValue.textContent='HUB 145 ms'
      window.reflowTestHud()
    }
    try {
      const r=meter.getBoundingClientRect(),problems=[]
      const boxInfo=b=>[b.left,b.top,b.width,b.height].map(n=>Math.round(n)).join(',')
      if(r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight)problems.push('outside viewport: '+boxInfo(r))
      if(!pace.hidden&&value.getBoundingClientRect().bottom>pace.getBoundingClientRect().top)problems.push('overlapping labels')
      if(meter.tabIndex>=0||getComputedStyle(meter).pointerEvents!=='none')problems.push('input obstruction')
      for(const node of document.querySelectorAll('#hud button,#passMeter,#speed,#ridePing')){
        if(!node.offsetWidth||!node.offsetHeight||getComputedStyle(node).visibility!=='visible')continue
        const box=node.getBoundingClientRect()
        if(r.left<box.right&&r.right>box.left&&r.top<box.bottom&&r.bottom>box.top)
          problems.push(node.id+': '+boxInfo(box)+' overlaps FPS: '+boxInfo(r))
      }
      return problems
    } finally {
      [value.textContent,pace.textContent,ride.hidden,ping.hidden,rideLabel.textContent,pingValue.textContent]=before
      if(social)window.reflowTestHud()
    }
  },social)}
  async function resize(width,height){
    await p.setViewportSize({width,height})
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  }
  for(const [w,h] of [[896,414],[414,896],[667,375],[568,320]]){
    await resize(w,h)
    assert.deepEqual(await overlap(),[],w+'x'+h+' chase')
    assert.deepEqual(await overlap(true),[],w+'x'+h+' chase with online badges')
  }
  await resize(896,414)
  await tap('pause')
  await tap('cameraTab')
  await p.locator('#camera [data-value=driver]').tap()
  await tap('resume')
  await p.waitForFunction(()=>highwayReport().view==='driver')
  await measured()
  assert.deepEqual(await overlap(),[],'896x414 driver')
  await resize(414,896)
  assert.deepEqual(await overlap(),[],'414x896 driver')
  await tap('pause')
  await tap('viewTab')
  await tap('telemetry')
  await tap('resume')
  assert.equal(await el('fps').isHidden(),true,'Full telemetry replaces the small readout')
  assert.deepEqual(errors,[])
  console.log('City FPS meter: six phone layouts in Settings and FPS-only drive, optional fixed 30 cap, driver/chase, and independent Telemetry passed')
} finally {
  await browser?.close()
  await server.close()
}
