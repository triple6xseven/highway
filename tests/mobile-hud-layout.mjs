import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

// Use a built package (npm run build), actual app entry points, and trusted
// Chromium touch dispatch. This is a functional phone-shaped browser test, not
// a physical iPhone/WebKit, responsiveness, or frame-rate measurement.
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
const L={width:896,height:414},P={width:414,height:896}
const origin=new URL(server.resolvedUrls.local[0]).origin
const route='Foxfire Steps'
let browser,page
const errors=[],bad=[]
try{
  const args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:[...args,'--enable-gpu','--use-angle=d3d11']}:{args:[...args,'--enable-unsafe-swiftshader']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:L,deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',ws=>ws.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',quality:'eco',
      muted:true,view:'chase',control:'touch',backgroundMusic:false,handling:'sport',weather:'clear',showLeader:false,
      graphics:{target:'30',adaptiveQuality:false}}))
    // Unlock a stock route for the optional gameplay branch, not via a forced pose.
    localStorage.setItem('highway.city.explore1','canyon|ridge1|ridge2|ridge3|ridge4|ridge5|ridge6|ridge7')
    window.hudSaveWrites=0
    const store=Storage.prototype.setItem
    Storage.prototype.setItem=function(k,v){
      if(this===localStorage&&k===key&&!document.getElementById('layoutBar')?.hidden)hudSaveWrites++
      return store.call(this,k,v)
    }
    window.hudTrusted={down:0,move:0,up:0,cancel:0}
    window.hudToolbarTrace=[]
    window.hudActivationTail=[]
    for(const type of ['touchstart','touchend','pointerdown','pointerup','mousedown','mouseup','click'])addEventListener(type,e=>{
      const target=e.target.closest?.('button')??e.target
      const where=target?.id||target?.tagName
      const row=[type,where,e.isTrusted,false]
      hudActivationTail.push(row)
      if(hudActivationTail.length>30)hudActivationTail.shift()
      setTimeout(()=>{row[3]=e.defaultPrevented},0)
    },true)
    for(const type of ['pointerdown','pointerup','click'])addEventListener(type,e=>{
      const button=e.target.closest?.('#layoutBar button')
      if(button)hudToolbarTrace.push([type,button.id||button.textContent,e.isTrusted])
    },true)
    for(const event of ['down','move','up','cancel'])addEventListener('pointer'+event,e=>{
      if(e.isTrusted&&e.pointerType==='touch'&&e.target.closest?.('#hud'))hudTrusted[event]++
    },true)
  })
  page=await context.newPage()
  const touch=await context.newCDPSession(page)
  page.setDefaultTimeout(75000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  page.on('response',r=>{if(new URL(r.url()).origin===origin&&r.status()>=400)bad.push([r.status(),new URL(r.url()).pathname])})
  const el=id=>page.locator('#'+id),layer=el('hudLayoutLayer'),bar=el('layoutBar')
  const tap=id=>el(id).tap(),tool=name=>bar.getByRole('button',{name,exact:true})
  const ready=()=>page.waitForFunction(()=>window.highwayReport?.().draws>0)
  async function point(id){
    const p=await el(id).evaluate(node=>{
      const r=node.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
      return {x,y,w:r.width,h:r.height,hit:node.contains(document.elementFromPoint(x,y))}
    })
    assert(p.w>5&&p.h>5,id+' is not visible')
    return p
  }
  async function touchAt(id){
    const p=await point(id)
    assert(p.hit,id+' is not hit-testable at its displayed position')
    await page.touchscreen.tap(p.x,p.y)
  }
  const editing=()=>page.waitForFunction(()=>!document.getElementById('layoutBar')?.hidden&&document.getElementById('hud').classList.contains('editing'))
  async function open(inSettings=false){
    if(!inSettings)await tap('settings')
    await tap('viewTab')
    await tap('arrangeViewHud')
    await editing()
    assert(await layer.isVisible(),'The View editor must have a visible layout select')
    if(await tool('Snap').getAttribute('aria-pressed')==='true')await tool('Snap').tap()
  }
  async function select(value){
    await layer.tap()
    await el('hudLayerOptions').locator('[data-layer="'+value+'"]').tap()
    await page.waitForFunction(x=>document.getElementById('hud').dataset.layoutLayer===x,value)
    assert.equal(await layer.getAttribute('data-layer'),value)
  }
  async function settle(){
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  }
  async function rotate(viewport,savedLayer){
    await page.setViewportSize(viewport)
    await page.waitForFunction(({width,height})=>innerWidth===width&&innerHeight===height,viewport)
    await settle()
    // The installed-phone viewport and the HUD each settle again after
    // orientationchange (320/380 ms); do not tap a still-rotating toolbar.
    await page.waitForTimeout(420)
    if(savedLayer){
      assert.equal(await layer.getAttribute('data-layer'),savedLayer)
      assert.equal(await el('hud').getAttribute('data-layout-layer'),savedLayer)
    }
  }
  async function closeEditor(name){
    const button=tool(name),box=await button.boundingBox()
    assert(box,'Missing '+name+' button')
    const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2)
    assert(await button.evaluate((node,[x,y])=>node.contains(document.elementFromPoint(x,y)),[x,y]),name+' is covered')
    // Use a realistic press duration, not a same-tick emulated tap following
    // the just-ended drag/rotation sequence.
    const before=await page.evaluate(()=>hudSaveWrites)
    await touch.send('Input.synthesizeTapGesture',{x,y,duration:85,tapCount:1,gestureSourceType:'touch'})
    await clean(true)
    await page.waitForTimeout(430)
    const after=await page.evaluate(()=>hudSaveWrites)
    assert.equal(after-before,name==='Save'?1:0,name+' wrote the layout an unexpected number of times')
  }
  async function rejectSyntheticSave(){
    const before=await page.evaluate(()=>hudSaveWrites)
    await tool('Save').evaluate(node=>{
      const r=node.getBoundingClientRect()
      const args={bubbles:true,pointerType:'touch',pointerId:72,button:0,clientX:r.left+r.width/2,clientY:r.top+r.height/2}
      node.dispatchEvent(new PointerEvent('pointerdown',args))
      node.dispatchEvent(new PointerEvent('pointerup',args))
    })
    await page.waitForTimeout(490)
    assert(await bar.isVisible(),'An untrusted pointer sequence saved the layout')
    assert.equal(await page.evaluate(()=>hudSaveWrites),before)
  }
  async function mustNotSave(moveOutside){
    const box=await tool('Save').boundingBox()
    assert(box,'Missing Save target for cancelled gesture')
    const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2)
    const send=(type,a,b)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:a==null?[]:[{x:a,y:b,id:1}]})
    const before=await page.evaluate(()=>hudSaveWrites)
    await send('touchStart',x,y)
    if(moveOutside){
      await send('touchMove',x+70,y+58)
      await send('touchEnd')
    }else await send('touchCancel')
    await page.waitForTimeout(490)
    assert(await bar.isVisible(),moveOutside?'A swipe off Save committed the editor':'A cancelled Save touch committed the editor')
    assert.equal(await page.evaluate(()=>hudSaveWrites),before)
  }
  async function clean(inSettings){
    await bar.waitFor({state:'hidden',timeout:6500})
    assert.equal(await page.locator('#hud.editing,#hud .moving,#hud .selectedControl,.snapGuide:not([hidden])').count(),0)
    if(inSettings){
      assert(await el('veil').isVisible())
      assert(await el('hud').isHidden())
    }
  }
  async function aligned(id,target,tolerance=5){
    await page.waitForFunction(({id,target,tolerance})=>{
      const r=document.getElementById(id).getBoundingClientRect()
      return r.width>5&&Math.hypot(r.left+r.width/2-target.x,r.top+r.height/2-target.y)<tolerance
    },{id,target,tolerance},{timeout:6000})
    const p=await point(id)
    assert(Math.hypot(p.x-target.x,p.y-target.y)<tolerance,id+' did not keep saved display center')
    return p
  }
  async function sizeLabel(percent){
    await page.waitForFunction(value=>document.getElementById('hudLayoutSizeValue')?.textContent.trim()===value,percent+'%',{timeout:6000})
    assert(await el('hudLayoutSizeValue').isVisible())
  }
  async function sameSize(id,expected,tolerance=2){
    const p=await point(id)
    assert(Math.abs(p.w-expected.w)<tolerance&&Math.abs(p.h-expected.h)<tolerance,id+' did not retain the expected size')
  }
  async function resize(id,base,direction,percent){
    await tap(direction==='up'?'hudLayoutSizeUp':'hudLayoutSizeDown')
    await sizeLabel(percent)
    const p=await aligned(id,base,3)
    const ratio=percent/100
    assert(Math.abs(p.w-base.w*ratio)<2&&Math.abs(p.h-base.h*ratio)<2,
      id+' rendered size does not match '+percent+'%')
    return p
  }
  async function destinations(id,prefer,p){
    return page.evaluate(({id,prefer,p})=>{
      const safe=document.getElementById('touchBounds')?.getBoundingClientRect()
      const left=Math.max(0,safe?.left??0),right=Math.min(innerWidth,safe?.right??innerWidth)
      const top=Math.max(0,safe?.top??0),bottom=Math.min(innerHeight,safe?.bottom??innerHeight)
      const avoid=[...document.querySelectorAll('#layoutBar,#hud [data-layout-item],#hud button,#hud #speed,#hud #driveStats,#hud #descentChip,#hud #cityRadar,#hud #angleMeter')]
        .filter(x=>x.id!==id).map(x=>x.getBoundingClientRect()).filter(r=>r.width>1&&r.height>1)
      const list=[]
      // Prefer stable open glass; avoid toolbar and every visible hit target.
      for(let y=.12;y<.9;y+=.055)for(let x=.09;x<.92;x+=.052){
        const point={x:Math.round(innerWidth*x),y:Math.round(innerHeight*y)}
        const a={left:point.x-p.w/2-10,right:point.x+p.w/2+10,
          top:point.y-p.h/2-10,bottom:point.y+p.h/2+10}
        if(a.left<left||a.right>right||a.top<top||a.bottom>bottom||Math.hypot(point.x-p.x,point.y-p.y)<46)continue
        if(avoid.some(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top))continue
        list.push({...point,score:Math.hypot(x-prefer[0],y-prefer[1])})
      }
      return list.sort((a,b)=>a.score-b.score).slice(0,6)
    },{id,prefer,p})
  }
  async function drag(id,prefer,cancel=false){
    const p=await point(id)
    assert(p.hit,id+' is obscured in the editor')
    const options=await destinations(id,prefer,p)
    assert(options.length,'No safe open destination for '+id)
    const send=(type,x,y)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x:Math.round(x),y:Math.round(y),id:1}]})
    for(const dest of options){
      await send('touchStart',p.x,p.y)
      try{
        for(const t of [.22,.42,.64,.82,1])await send('touchMove',p.x+(dest.x-p.x)*t,p.y+(dest.y-p.y)*t)
        const reached=await point(id)
        assert(Math.hypot(reached.x-p.x,reached.y-p.y)>30,id+' did not follow a trusted editor drag')
      }finally{await send(cancel?'touchCancel':'touchEnd')}
      await settle()
      const actual=await point(id)
      if(cancel){
        assert(Math.hypot(actual.x-p.x,actual.y-p.y)<4,'Cancelled pointer changed the draft')
        return actual
      }
      if(Math.hypot(actual.x-dest.x,actual.y-dest.y)<5)return actual
    }
    assert.fail(id+' did not settle on any free destination')
  }
  const hasItem=id=>page.evaluate(id=>!!document.getElementById(id)?.hasAttribute('data-layout-item'),id)
  const checkItems=async (present,absent)=>{
    for(const id of present)assert(await hasItem(id),id+' missing from this layout layer')
    for(const id of absent)assert(!await hasItem(id),id+' unexpectedly belongs to this layer')
  }
  const phase=x=>page.waitForFunction(x=>window.highwayReport?.().phase===x,x)
  const city=async()=>{
    await tap('city')
    await page.waitForFunction(()=>{const r=highwayReport();return r.phase==='drive'&&!!r.city&&!r.city.pass})
  }
  async function pause(){
    await touchAt('pause')
    await phase('pause')
    assert(await el('resume').isVisible(),'Moved pause does not open the normal pause menu')
  }
  async function exit(){
    await pause()
    await tap('home')
    await phase('menu')
  }
  async function radio(){
    await touchAt('radioGesture')
    await el('radioPicker').waitFor({state:'visible'})
    assert.equal(await el('radioGesture').getAttribute('aria-expanded'),'true')
    await el('radioPicker').getByRole('button',{name:'Close radio stations'}).tap()
    await el('radioPicker').waitFor({state:'hidden'})
  }

  await page.goto(server.resolvedUrls.local[0],{waitUntil:'domcontentloaded'})
  await ready()
  await open()
  await select('downhill')
  await checkItems(['pause','passGhost'],['cityStop'])
  const untouched={pause:await point('pause'),ghost:await point('passGhost')}
  await select('city')
  await checkItems(['pause','radioGesture','cityStop'],['passGhost','tune'])
  const wide={pause:await drag('pause',[.25,.36]),radio:await drag('radioGesture',[.73,.46])}
  await touchAt('pause')
  await sizeLabel(100)
  const basePause=wide.pause
  await resize('pause',basePause,'up',110)
  await resize('pause',basePause,'up',120)
  await resize('pause',basePause,'down',110)
  wide.pause=await resize('pause',basePause,'up',120)
  await select('downhill')
  await aligned('pause',untouched.pause)
  await sameSize('pause',untouched.pause)
  await aligned('passGhost',untouched.ghost)
  await select('city')
  await aligned('pause',wide.pause)
  await sameSize('pause',wide.pause)
  await select('city-pass')
  await checkItems(['pause','cityStop','passGhost'],[])
  const connected={pause:await drag('pause',[.61,.28])}
  await select('city')
  await rotate(P,'city')
  const tall={pause:await drag('pause',[.32,.37]),radio:await drag('radioGesture',[.49,.62])}
  await rotate(L,'city')
  await aligned('pause',wide.pause)
  await sameSize('pause',wide.pause)
  await aligned('radioGesture',wide.radio)
  await closeEditor('Save')
  console.log('CITY rotated layout committed by trusted Save exactly once.')

  await open(true)
  await select('city')
  await aligned('pause',wide.pause)
  await touchAt('pause')
  await sizeLabel(120)
  await resize('pause',basePause,'down',110)
  await drag('pause',[.53,.47],true)
  await drag('pause',[.51,.59])
  await closeEditor('Cancel')
  await open(true)
  await select('city')
  await aligned('pause',wide.pause)
  await sameSize('pause',wide.pause)
  await touchAt('pause')
  await sizeLabel(120)
  await aligned('radioGesture',wide.radio)
  await select('downhill')
  const downhill={pause:await drag('pause',[.72,.34]),ghost:await drag('passGhost',[.30,.58])}
  await select('city')
  await aligned('pause',wide.pause)
  await rejectSyntheticSave()
  await mustNotSave(false)
  await mustNotSave(true)
  await closeEditor('Save')
  const counters=await page.evaluate(()=>hudTrusted)
  assert(counters.down>=8&&counters.move>=20&&counters.cancel>=1,'HUD moves must be trusted touch gestures')
  console.log('EDITED City, connected City Pass, and standalone Downhill; City Pause 100%→110%→120%→110%→120% with stable center; cancel and rotation passed.',JSON.stringify(counters))

  await page.reload({waitUntil:'domcontentloaded'})
  await ready()
  await city()
  await clean(false)
  assert(await el('tune').isHidden(),'Duplicate music control visible in the real HUD')
  await aligned('pause',wide.pause)
  await sameSize('pause',wide.pause)
  await aligned('radioGesture',wide.radio)
  await radio()
  await pause()
  await open(true)
  await select('city')
  await aligned('pause',wide.pause)
  await closeEditor('Cancel')
  await phase('pause')
  await tap('resume')
  await phase('drive')
  await rotate(P)
  await aligned('pause',tall.pause)
  await aligned('radioGesture',tall.radio)
  await radio()
  await rotate(L)
  await aligned('pause',wide.pause)
  await sameSize('pause',wide.pause)
  console.log('CITY real saved controls pass in both orientations after reload.')

  await touchAt('cityStop')
  await tap('passView')
  await page.locator('#passList button').filter({hasText:route}).tap()
  await tap('passSummit')
  await page.waitForFunction(name=>{const r=highwayReport();return r.phase==='drive'&&r.city?.pass===name&&!r.city.map},route)
  await aligned('pause',connected.pause)
  await sameSize('pause',connected.pause)
  await clean(false)
  await exit()
  console.log('CITY PASS real Summit used the separate saved pause position.')

  await tap('downhill')
  await page.locator('#summits nav button[data-side="1"]').tap()
  await page.locator('#summits div button').filter({hasText:route}).tap()
  await page.waitForFunction(name=>{const r=highwayReport();return r.phase==='drive'&&r.course?.name===name&&r.course.direction===1},route)
  await aligned('pause',downhill.pause)
  await sameSize('pause',downhill.pause)
  await aligned('passGhost',downhill.ghost)
  // The Show Ghost action must persist its real toggle even if the offline
  // fixture has no pace tape to mark aria-pressed yet.
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')).showLeader),false)
  await touchAt('passGhost')
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')).showLeader===true)
  await clean(false)
  await pause()
  assert.deepEqual(errors,[])
  assert.deepEqual(bad,[])
  console.log('PASS: standalone Downhill used its own saved positions and real ghost and Pause controls.')
}catch(e){
  if(page)console.error('At failure',await page.evaluate(()=>({phase:window.highwayReport?.().phase,layer:document.getElementById('hud')?.dataset.layoutLayer,
    notice:document.getElementById('notice')?.textContent,pointer:window.hudTrusted,toolbar:window.hudToolbarTrace?.slice(-14),
    moving:document.querySelector('#hud .moving')?.id,warning:!document.querySelector('#layoutBar small')?.hidden,
    activation:window.hudActivationTail,
    editing:document.getElementById('hud')?.className})).catch(()=>null),errors,bad)
  throw e
}finally{
  await browser?.close()
  await new Promise((ok,no)=>server.httpServer.close(e=>e?no(e):ok()))
}
