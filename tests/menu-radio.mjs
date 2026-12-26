// npm run build && node tests/menu-radio.mjs. No third-party audio or metadata.
import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const server=await preview({base:'/highway/',logLevel:'error',build:{outDir:process.env.HIGHWAY_TEST_BUILD||'dist'},preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader']})
  const ctx=await browser.newContext({...devices['iPhone 11 Pro Max landscape'],deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await ctx.routeWebSocket(/^wss?:\/\//,r=>r.close())
  await ctx.addInitScript(()=>{
    if(!localStorage.getItem('highway.afterglow.v1'))localStorage.setItem('highway.afterglow.v1',JSON.stringify({
      quickMode:'solo',quality:'eco',muted:true,radioPreset:'iron-circuit',track:'classic',levels:{music:0}
    }))
  })
  const p=await ctx.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(25000)
  await p.goto(url)
  const launch=p.locator('#menuRadio'),picker=p.locator('#radioPicker')
  const name=launch.locator('b'),status=launch.locator('small span')
  const next=p.locator('#nextFM'),prev=p.locator('#prevFM')
  const current=()=>launch.getAttribute('data-station')
  const open=async()=>{
    await launch.tap()
    await picker.waitFor({state:'visible'})
    assert.equal(await launch.getAttribute('aria-expanded'),'true')
    assert.equal(await p.locator('#grid').evaluate(el=>el.inert),true)
    assert.equal(await picker.evaluate(el=>el.parentElement.id),'menuRadioOverlay')
    assert.equal(await picker.getAttribute('aria-modal'),'true')
    assert.equal(await p.locator('#radioPicker').count(),1)
  }
  const choose=async(id)=>{
    if(await picker.isHidden())await open()
    await picker.locator(`[data-id="${id}"]`).click()
    await picker.waitFor({state:'hidden'})
    assert.equal(await picker.evaluate(el=>el.parentElement.id),'hud')
    assert.equal(await launch.evaluate(el=>document.activeElement===el),true)
    assert.equal(await current(),id)
  }
  await launch.waitFor()
  assert.equal(await current(),'chillsynth','Removed remembered station migrates to Chillsynth')
  assert.equal(await name.textContent(),'Chillsynth')
  const migrated=await p.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')))
  assert.equal(migrated.radioPreset,'chillsynth')
  assert.equal(migrated.muted,true)
  assert.equal(migrated.levels.music,0)
  await open()
  assert.equal(await picker.locator('#rideStations [data-id]').count(),26)
  assert.equal(await picker.locator('#rideStations [data-playlist]').count(),3)
  assert.equal(await picker.locator('#rideStations [data-local-track]').count(),0)
  assert.equal(await picker.locator('#rideStations [data-track]').count(),2)
  await next.click()
  assert.equal(await current(),'plaza')
  assert.equal(await picker.isVisible(),true)
  await prev.click()
  assert.equal(await current(),'chillsynth')
  await next.focus()
  await p.keyboard.press('BracketRight')
  assert.equal(await current(),'plaza','Drive forward hotkey works in menu receiver')
  await p.keyboard.press('BracketLeft')
  assert.equal(await current(),'chillsynth','Drive reverse hotkey works in menu receiver')
  await choose('flux-chillout')
  assert.equal(await name.textContent(),'Chillout Radio')
  assert.equal(await status.textContent(),'MUTED')
  await p.keyboard.press('BracketRight')
  assert.equal(await current(),'sunset-session','Playlists follow all existing live stations')
  await p.keyboard.press('BracketRight')
  assert.equal(await current(),'midnight-city')
  await p.keyboard.press('BracketRight')
  assert.equal(await current(),'club-drift')
  assert.equal(await name.textContent(),'Club Drift')
  await p.keyboard.press('BracketRight')
  assert.equal(await current(),'','Last playlist wraps to local soundtrack')
  await p.keyboard.press('BracketLeft')
  assert.equal(await current(),'club-drift','Local wraps back to the last playlist')
  const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')))
  assert.equal(saved.muted,true)
  assert.equal(saved.levels.music,0)
  assert.equal(saved.radioPreset,'club-drift')
  // A mapped physical C is a radio button, not also a title camera change.
  await p.evaluate(()=>{
    const key='highway.afterglow.v1',profile=JSON.parse(localStorage.getItem(key))
    profile.keyboard={BracketRight:'KeyC'}
    localStorage.setItem(key,JSON.stringify(profile))
  })
  await p.reload()
  await launch.waitFor()
  assert.equal(await name.textContent(),'Club Drift','Remember last station owns persistence')
  const view=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')).view)
  const before=await view()
  await launch.focus()
  await p.keyboard.press('KeyC')
  assert.equal(await current(),'','Remapped C tunes from last station to local')
  assert.equal(await view(),before,'Mapped radio shortcut must not also move the menu camera')
  await p.keyboard.press('BracketRight')
  assert.equal(await current(),'','Original physical key no longer tunes')
  await open()
  await p.keyboard.press('Escape')
  assert.equal(await picker.isHidden(),true)
  assert.equal(await p.locator('#grid').evaluate(el=>el.inert),false)
  assert.equal(await launch.evaluate(el=>document.activeElement===el),true)
  await p.locator('#settings').click()
  await p.keyboard.press('KeyC')
  assert.equal(await current(),'','Settings must not tune the title radio')
  await p.keyboard.press('Escape')
  await p.locator('#rideType [data-net=global]').click()
  const viewports=[[1194,552],[896,414],[667,375],[568,320],[390,844],[320,568],[1280,720]]
  const geometry=[]
  for(const [width,height] of viewports){
    await p.setViewportSize({width,height})
    const clear=await p.evaluate(()=>{
      const node=document.getElementById('menuRadio'),r=node.getBoundingClientRect()
      const left=document.querySelector('#freeRides header>div').getBoundingClientRect()
      const right=document.getElementById('rideType').getBoundingClientRect()
      const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
      return {x:r.x,y:r.y,w:r.width,h:r.height,clear:r.top>=0&&r.left>=left.right-.05&&r.right<=right.left+.05&&r.bottom<=innerHeight+.01&&node.contains(hit)}
    })
    assert.ok(clear.clear,width+'x'+height+' tuner clipped or covered: '+JSON.stringify(clear))
    await open()
    const fit=await picker.evaluate(node=>{
      const r=node.getBoundingClientRect(),list=node.querySelector('#rideStations').getBoundingClientRect()
      return r.left>=0&&r.top>=0&&r.right<=innerWidth+.01&&r.bottom<=innerHeight+.01&&list.height>=40
    })
    assert.ok(fit,width+'x'+height+' receiver clipped')
    if(process.env.MENU_RADIO_SCREENSHOTS&&width===1194){
      await p.screenshot({path:process.env.MENU_RADIO_SCREENSHOTS+'/open.png'})
    }
    await picker.getByRole('button',{name:'Close radio stations'}).tap()
    if(process.env.MENU_RADIO_SCREENSHOTS&&width===1194)await p.screenshot({path:process.env.MENU_RADIO_SCREENSHOTS+'/closed.png'})
    geometry.push({viewport:[width,height],...clear})
  }
  console.log(geometry)
  await p.setViewportSize({width:896,height:414})
  await p.locator('#rideType [data-net=solo]').click()
  // Keep the node identity, not just its ID, across a real menu→drive→menu.
  await p.evaluate(()=>{window.sharedRadioNode=document.getElementById('radioPicker')})
  await p.locator('#arcade').click()
  await p.locator('#hud').waitFor({state:'visible'})
  await p.locator('#radioGesture').tap()
  await picker.waitFor({state:'visible'})
  assert.equal(await picker.evaluate(el=>el===window.sharedRadioNode&&el.parentElement.id==='hud'),true)
  await picker.getByRole('button',{name:'Close radio stations'}).tap()
  assert.equal(await picker.isHidden(),true)
  assert.equal(await p.locator('#radioGesture').getAttribute('aria-expanded'),'false')
  await p.locator('#pause').tap()
  await p.locator('#home').click()
  await launch.waitFor({state:'visible'})
  await open()
  assert.equal(await picker.evaluate(el=>el===window.sharedRadioNode&&el.parentElement.id==='menuRadioOverlay'),true)
  await picker.getByRole('button',{name:'Close radio stations'}).tap()
  assert.deepEqual(errors,[])
  console.log('Main menu: one shared player, station wrap, shortcuts, settings guards, mute/fader memory, modal close and focus, clear at '+viewports.length+' viewport sizes.')
}finally{await browser?.close();await server.close()}
