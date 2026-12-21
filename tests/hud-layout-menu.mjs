// npm run build, then node tests/hud-layout-menu.mjs
// To include actual vacant LAN and Global hosts, build and run with
// VITE_HIGHWAY_BRIDGE=ws://127.0.0.1:45841/v1/ and run with --connected.
// Socket upgrades are routed to the real Worker handlers in memory.
// --input-only skips WebGL draw submission after the app has entered a ride.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {localRelay} from './local-relay.js'

const connected=process.argv.includes('--connected'),inputOnly=process.argv.includes('--input-only')
const bridge=connected?process.env.VITE_HIGHWAY_BRIDGE:null
if(connected)assert.match(bridge??'',/^ws:\/\/127\.0\.0\.1:\d+\/v1\/$/,'build and run using the loopback test relay')
const relay=connected?await localRelay():null
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:{
      executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:320,height:568},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>bridge&&s.url().startsWith(bridge)?relay.upgrade(s):s.close())
  const savedRows={
    'academy/touch-tall':{gas:[.84,.85]},
    'downhill/touch-wide':{pause:[.38,.36]},
    'online-downhill/touch-wide':{pause:[.72,.35]},
    'online-city/touch-wide':{pause:[.55,.39]},
    'online-city-pass/touch-wide':{pause:[.65,.42]},
    'shared-city/touch-wide':{}
  }
  await context.addInitScript(({savedRows,inputOnly})=>{
    let online=false
    Object.defineProperty(navigator,'onLine',{get:()=>online})
    window.openLocalRelay=()=>{online=true;window.dispatchEvent(new Event('online'))}
    if(inputOnly){
      let skip=false
      window.skipHudTestDraw=()=>{skip=true}
      for(const api of [window.WebGLRenderingContext,window.WebGL2RenderingContext])if(api)
        for(const method of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','blitFramebuffer']){
          const draw=api.prototype[method]
          if(typeof draw==='function')api.prototype[method]=function(...args){if(!skip)return draw.apply(this,args)}
        }
    }
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    Object.defineProperty(navigator,'standalone',{value:true})
    // Never open a direct PeerJS/WebRTC path from this test.
    window.RTCPeerConnection=class{constructor(){throw Error('Use the local relay fixture')}}
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      view:'chase',lanGroup:'HUDSHARELAN',globalGroup:'HUDSHAREGLOBAL',
      hudLayouts:savedRows,touchLayouts:{'touch-wide':{autoDrive:[.22,.37],driveHorn:[.1,.52]}}}))
  },{savedRows,inputOnly})
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.setDefaultTimeout(45000)
  const el=id=>page.locator('#'+id),tap=id=>el(id).tap()
  const bar=page.getByRole('group',{name:'HUD layout editor'})
  const mode=el('hudLayoutLayer'),choices=el('hudLayerOptions'),visibility=el('hudLayoutVisibility')
  const chosen=()=>mode.getAttribute('data-layer')
  const pick=async id=>{await mode.tap();await choices.locator('[data-layer="'+id+'"]').tap()}
  const fourRoads=[
    ['highway','Highway'],['city','City streets'],['downhill','Downhill'],['city-pass','City pass']
  ]
  const roadLabels=()=>choices.locator('button').evaluateAll(options=>options.map(o=>[o.dataset.layer,o.textContent]))
  async function atPauseCenter([x,y]){
    await page.waitForFunction(([x,y])=>{
      const hud=document.getElementById('hud').getBoundingClientRect()
      const pause=document.getElementById('pause')
      const b=pause.getBoundingClientRect()
      return pause.classList.contains('placed')&&Math.abs(b.x+b.width/2-hud.x-x*hud.width)<2&&
        Math.abs(b.y+b.height/2-hud.y-y*hud.height)<2
    },[x,y])
  }
  const saveLayout=()=>bar.getByRole('button',{name:'Save',exact:true}).tap()
  const next=el('layoutSelection')
  async function selectItem(name){
    for(let i=0;i<32&&await next.textContent()!==name;i++)await next.tap()
    assert.equal(await next.textContent(),name)
  }
  const cancel=bar.getByRole('button',{name:'Cancel',exact:true})
  const smaller=bar.getByRole('button',{name:'Decrease selected HUD item size by 10 percentage points'})
  const larger=bar.getByRole('button',{name:'Increase selected HUD item size by 10 percentage points'})
  const size=bar.getByLabel('Current size')
  const focused=()=>page.evaluate(()=>document.activeElement?.id)
  const phase=()=>page.evaluate(()=>highwayReport().phase)
  const skipDraw=()=>page.evaluate(()=>window.skipHudTestDraw?.())
  const actualLayer=layer=>page.waitForFunction(value=>document.getElementById('hud').dataset.layoutLayer===value,layer)
  async function bounds(){
    const layout=await bar.evaluate(bar=>{
      const r=bar.getBoundingClientRect()
      const nodes=Array.from(bar.querySelectorAll('button')).filter(b=>b.getClientRects().length)
      return {box:[r.left,r.top,r.right,r.bottom],viewport:[innerWidth,innerHeight],
        children:nodes.map(n=>{
          const box=n.getBoundingClientRect()
          return {inside:box.left>=r.left-.5&&box.top>=r.top-.5&&box.right<=r.right+.5&&box.bottom<=r.bottom+.5,
            width:box.width,height:box.height,hit:document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)===n}
        })}
    })
    const [left,top,right,bottom]=layout.box,[w,h]=layout.viewport
    assert(left>=0&&top>=0&&right<=w&&bottom<=h,JSON.stringify(layout))
    assert(layout.children[0].height>=44,'Context selector has a phone-sized target')
    assert(layout.children.every(n=>n.inside&&n.width>0&&n.height>0&&n.hit),JSON.stringify(layout))
    return [w,h]
  }
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  console.log('HUD app ready')
  await tap('settings')
  await tap('viewTab')
  assert.equal(await el('arrangeViewHud').getAttribute('aria-controls'),'layoutBar')
  await tap('arrangeViewHud')
  await mode.waitFor()
  await actualLayer('highway')
  assert.equal(await chosen(),'highway')
  assert.equal(await bar.getByRole('combobox').count(),0,'No native sheet can cover the editor')
  assert(await choices.isHidden())
  assert.deepEqual(await bounds(),[320,568])
  await mode.tap()
  assert.deepEqual(await roadLabels(),fourRoads)
  await page.keyboard.press('Escape')
  assert(await choices.isHidden())
  assert(await bar.isVisible(),'Esc only dismisses the inline chooser')
  await pick('city-pass')
  await actualLayer('city-pass')
  assert.equal(await phase(),'settings','Previewing another layer must not start a ride')
  await cancel.tap()
  await bar.waitFor({state:'hidden'})
  assert.equal(await focused(),'arrangeViewHud')
  assert.equal(await el('viewTab').getAttribute('aria-selected'),'true')

  await page.setViewportSize({width:896,height:414})
  await tap('controlsTab')
  assert.equal(await el('arrangeTouch').getAttribute('aria-controls'),'layoutBar')
  await el('arrangeTouch').focus()
  await page.keyboard.press('Enter')
  await mode.waitFor()
  assert.equal(await focused(),'hudLayoutLayer','Keyboard activation moves focus into the editor')
  assert.equal(await chosen(),'highway','A canceled preview does not change the default ride layer')
  assert.deepEqual(await bounds(),[896,414])
  await page.keyboard.press('Enter')
  assert(await choices.isVisible(),'Keyboard can expand the contextual preview options')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await actualLayer('city')
  assert.equal(await focused(),'hudLayoutLayer')
  await pick('highway')
  await actualLayer('highway')
  // Put the 44px Pause button in a clear spot, away from the editor and
  // road controls, so collision guards do not decide the endpoint check.
  const pauseBox=await el('pause').boundingBox()
  assert(pauseBox,'Pause is available in this layer')
  await page.mouse.move(pauseBox.x+pauseBox.width/2,pauseBox.y+pauseBox.height/2)
  await page.mouse.down()
  await page.mouse.move(580,310,{steps:10})
  await page.mouse.up()
  assert.equal(await focused(),'hudLayoutLayer')
  assert.equal(await size.textContent(),'100%')
  assert(await smaller.isDisabled(),'A native 44px control cannot shrink below its touch target')
  for(const percent of [110,120,130,140,150]){
    await larger.tap()
    assert.equal(await size.textContent(),percent+'%')
  }
  assert(await larger.isDisabled(),'The maximum disables another increase')
  await smaller.tap()
  assert.equal(await size.textContent(),'140%')
  await page.keyboard.press('Escape')
  await bar.waitFor({state:'hidden'})
  assert.equal(await focused(),'arrangeTouch')
  assert.equal(await el('controlsTab').getAttribute('aria-selected'),'true')
  assert.equal(await phase(),'settings')
  await tap('close')

  await tap('downhill')
  await page.locator('#summits div button').filter({hasText:'Foxfire Steps'}).tap()
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().course?.name==='Foxfire Steps')
  await skipDraw()
  await el('driveRewind').waitFor()
  await page.waitForFunction(()=>{
    const box=id=>document.getElementById(id).getBoundingClientRect()
    const a=box('driveHorn'),b=box('driveRewind')
    return a.width&&b.width&&(a.right+5<=b.left||b.right+5<=a.left||a.bottom+5<=b.top||b.bottom+5<=a.top)
  })
  assert(await el('autoDrive').isHidden(),'Legacy profile starts with Gas Lock hidden')
  await tap('pause')
  await tap('viewTab')
  await tap('arrangeViewHud')
  await mode.waitFor()
  await actualLayer('downhill')
  assert.equal(await chosen(),'downhill','Opening on a paused descent previews the current ride')
  await atPauseCenter(savedRows['online-downhill/touch-wide'].pause)
  // Prefer the screenshot's old Online row even when this live drive is solo.
  await selectItem('Connection')
  assert(await el('rideSocial').evaluate(n=>n.hasAttribute('data-layout-item')),
    'The shared road preview still lets drivers place online-only controls')
  await selectItem('Pause')
  assert(await visibility.isDisabled(),'The only escape must stay visible')
  const oldPause=await el('pause').boundingBox()
  assert(oldPause)
  const start=[oldPause.x+oldPause.width/2,oldPause.y+oldPause.height/2]
  assert(await el('pause').evaluate((n,[x,y])=>n.contains(document.elementFromPoint(x,y)),start),
    'The migrated Pause button used for the drag must not be beneath the editor')
  await page.mouse.move(...start)
  await page.mouse.down()
  await page.mouse.move(680,235,{steps:10})
  await page.mouse.up()
  const movedPause=await el('pause').boundingBox()
  assert(movedPause)
  const movedCenter=[movedPause.x+movedPause.width/2,movedPause.y+movedPause.height/2]
  assert(Math.abs(movedCenter[0]-680)<10&&Math.abs(movedCenter[1]-235)<10,
    'The relocated Pause center must land near the unobstructed target (including Snap): '+movedCenter)
  // A legacy Gas lock coordinate is not consent to keep the button.
  await selectItem('Gas lock')
  assert.equal(await visibility.textContent(),'Show')
  await visibility.tap()
  await selectItem('Horn')
  await visibility.tap()
  await saveLayout()
  await tap('resume')
  await page.waitForFunction(()=>highwayReport().phase==='drive')
  assert(await el('autoDrive').isVisible())
  assert(await el('driveHorn').isHidden())
  const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')))
  assert.deepEqual((await stored()).hudVisibility,{autoDrive:true,driveHorn:false})
  const shared='shared-downhill/touch-wide',after=await stored(),sharedPause=after.hudLayouts[shared]?.pause
  assert(sharedPause,'A Solo edit uses the one shared Downhill key')
  assert(Math.abs(sharedPause[0]*896-movedCenter[0])<2&&Math.abs(sharedPause[1]*414-movedCenter[1])<2)
  for(const [key,row] of Object.entries(savedRows))assert.deepEqual(after.hudLayouts[key],row,'Legacy/other road untouched: '+key)
  assert.deepEqual(after.touchLayouts['touch-wide'],{autoDrive:[.22,.37],driveHorn:[.1,.52]})
  await atPauseCenter(sharedPause)
  console.log('Solo Downhill restored old Online position and saved a canonical shared position')
  await page.reload()
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  await tap('downhill')
  await page.locator('#summits div button').filter({hasText:'Foxfire Steps'}).tap()
  await page.waitForFunction(()=>highwayReport().phase==='drive')
  await skipDraw()
  assert(await el('autoDrive').isVisible())
  assert(await el('driveHorn').isHidden())
  await atPauseCenter(sharedPause)
  await tap('pause')
  await tap('viewTab')
  await tap('arrangeViewHud')
  await selectItem('Horn')
  assert.equal(await visibility.textContent(),'Show')
  await visibility.tap()
  await cancel.tap()
  await tap('resume')
  assert(await el('driveHorn').isHidden(),'Cancel leaves saved visibility alone')
  await tap('pause')
  await tap('viewTab')
  await tap('arrangeViewHud')
  await selectItem('Horn')
  await visibility.tap()
  await bar.getByRole('button',{name:'Save',exact:true}).tap()
  await tap('resume')
  assert(await el('driveHorn').isVisible(),'Hidden controls can be restored')
  await tap('pause')
  await tap('viewTab')
  await tap('arrangeViewHud')
  await pick('city')
  await actualLayer('city')
  assert.equal(await el('pause').evaluate(n=>n.classList.contains('placed')),false,
    'An intentionally empty shared City streets row overrides the old Online coordinates')
  await pick('city-pass')
  await actualLayer('city-pass')
  await atPauseCenter(savedRows['online-city-pass/touch-wide'].pause)
  assert.equal(await phase(),'pause')
  await cancel.tap()
  await tap('resume')
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().course?.name==='Foxfire Steps')
  if(connected)for(const network of ['lan','global']){
    console.log('Opening '+network+' via isolated relay')
    await page.reload()
    await page.waitForFunction(()=>window.highwayReport?.().draws>0)
    await page.evaluate(()=>openLocalRelay())
    await page.locator('#rideType [data-net="'+network+'"]').tap()
    await tap('downhill')
    await page.locator('#summits div button').filter({hasText:'Foxfire Steps'}).tap()
    await page.waitForFunction(net=>{
      const r=highwayReport()
      return r.phase==='drive'&&r.course?.name==='Foxfire Steps'&&r.openLAN&&r.quickMode===net
    },network)
    await skipDraw()
    await atPauseCenter(sharedPause)
    await tap('pause')
    await tap('viewTab')
    await tap('arrangeViewHud')
    assert.equal(await chosen(),'downhill','A '+network+' host edits the same Downhill context')
    await mode.tap()
    assert.deepEqual(await roadLabels(),fourRoads)
    await page.keyboard.press('Escape')
    await cancel.tap()
    assert.deepEqual((await stored()).hudLayouts[shared].pause,sharedPause)
    console.log(network.toUpperCase()+': open host used the same saved Downhill position and plain road menu as Solo')
  }
  assert.deepEqual(errors,[])
  console.log('HUD layout editor: plain four-road chooser, migrated Online positions on Solo, isolated City/City pass, canonical shared save/reload, View/Controls, keyboard and visibility')
}finally{
  await browser?.close()
  await server.close()
}
