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
  const station=p.locator('#menuRadioStation'),next=p.locator('#menuRadioNext'),prev=p.locator('#menuRadioPrev')
  const name=p.locator('#menuRadio label b'),status=p.locator('#menuRadio label small span')
  await station.waitFor()
  assert.equal(await station.inputValue(),'iron-circuit')
  assert.equal(await name.textContent(),'Iron Circuit')
  await next.click()
  assert.equal(await station.inputValue(),'black-signal')
  await prev.click()
  assert.equal(await station.inputValue(),'iron-circuit')
  await next.focus()
  await p.keyboard.press('BracketRight')
  assert.equal(await station.inputValue(),'black-signal','Drive forward hotkey works in menu')
  await p.keyboard.press('BracketLeft')
  assert.equal(await station.inputValue(),'iron-circuit','Drive reverse hotkey works in menu')
  await station.focus()
  await p.keyboard.press('BracketRight')
  assert.equal(await station.inputValue(),'iron-circuit','Native picker owns its keyboard')
  assert.deepEqual(await station.locator('optgroup').evaluateAll(groups=>groups.map(group=>[group.label,group.children.length])),
    [['Live radio',23],['Originals · Offline',3],['Sunset Drive · Offline',5],['Drift Fuel · Offline',5]])
  await station.selectOption('ghost-port')
  assert.equal(await name.textContent(),'Ghost Port')
  await next.click()
  assert.equal(await station.inputValue(),'sunset-relay','Append new channels after all previous presets')
  assert.equal(await name.textContent(),'Sunset Relay')
  await station.selectOption('afterhours-bay')
  await next.click()
  assert.equal(await station.inputValue(),'drift-pulse','One continuous tuning order crosses both collections')
  await station.selectOption('asphalt-velocity')
  assert.equal(await name.textContent(),'Asphalt Velocity')
  assert.equal(await status.textContent(),'MUTED')
  await next.click()
  assert.equal(await station.inputValue(),'','Last channel wraps to local soundtrack')
  await prev.click()
  assert.equal(await station.inputValue(),'asphalt-velocity','Local wraps back to the last channel')
  const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')))
  assert.equal(saved.muted,true)
  assert.equal(saved.levels.music,0)
  assert.equal(saved.radioPreset,'asphalt-velocity')
  // A mapped physical C is a radio button, not also a title camera change.
  await p.evaluate(()=>{
    const key='highway.afterglow.v1',profile=JSON.parse(localStorage.getItem(key))
    profile.keyboard={BracketRight:'KeyC'}
    localStorage.setItem(key,JSON.stringify(profile))
  })
  await p.reload()
  await name.waitFor()
  assert.equal(await name.textContent(),'Asphalt Velocity','Remember last station owns persistence')
  const view=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')).view)
  const before=await view()
  await prev.focus()
  await p.keyboard.press('KeyC')
  assert.equal(await station.inputValue(),'','Remapped C tunes from last station to local')
  assert.equal(await view(),before,'Mapped radio shortcut must not also move the menu camera')
  await p.keyboard.press('BracketRight')
  assert.equal(await station.inputValue(),'','Original physical key no longer tunes')
  await p.locator('#settings').click()
  await p.keyboard.press('KeyC')
  assert.equal(await station.inputValue(),'','Settings must not tune the title radio')
  await p.keyboard.press('Escape')
  const viewports=[[896,414],[667,375],[568,320],[390,844],[320,568],[1280,720]]
  for(const [width,height] of viewports){
    await p.setViewportSize({width,height})
    const clear=await p.evaluate(()=>['#menuRadioPrev','#menuRadioStation','#menuRadioNext'].map(selector=>{
      const node=document.querySelector(selector),r=node.getBoundingClientRect()
      const x=r.left+r.width/2,y=r.top+r.height/2,hit=document.elementFromPoint(x,y)
      return [selector,r.top>=0&&r.left>=0&&r.right<=innerWidth+.01&&r.bottom<=innerHeight+.01&&node.contains(hit)]
    }))
    assert.ok(clear.every(([,ok])=>ok),width+'x'+height+' tuner clipped or covered: '+JSON.stringify(clear))
  }
  assert.deepEqual(errors,[])
  console.log('Main menu: local selectors, bidirectional wrap, default and custom shortcuts, select/settings guards, mute and fader preserved, opt-in memory across reload; three tuner controls clear at '+viewports.length+' viewport sizes.')
}finally{await browser?.close();await server.close()}
