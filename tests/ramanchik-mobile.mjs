import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {chromium,devices} from 'playwright'
import sharp from 'sharp'
import {preview} from 'vite'

// npm run build, then node tests/ramanchik-mobile.mjs [--downhill] [--radio]
// Actual packaged Garage, persistence, City controls and WebGL canvas. The
// loopback profile is offline and iPhone-shaped, not physical iOS testing.
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
const url=server.resolvedUrls.local[0],origin=new URL(url).origin
const name='RAMANCHIK',variant=32
const shots=process.env.RAMANCHIK_SHOTS?resolve(process.env.RAMANCHIK_SHOTS):null
const errors=[],bad=[],offOrigin=[]
let browser,page
try{
  if(shots)await mkdir(shots,{recursive:true})
  const args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:[...args,'--enable-gpu','--use-angle=d3d11']}:{args:[...args,'--enable-unsafe-swiftshader']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>{
    const target=new URL(r.request().url())
    if(target.origin===origin||target.protocol==='data:'||target.protocol==='blob:')return r.continue()
    offOrigin.push(target.origin)
    return r.abort('blockedbyclient')
  })
  await context.routeWebSocket('**/*',s=>{offOrigin.push(new URL(s.url()).origin);s.close()})
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    const key='highway.afterglow.v1'
    // No seeded car, tune, spawn position, paint or runtime scores.
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      backgroundMusic:false,showLeader:false,view:'chase',control:'touch',handling:'sport',weather:'clear',
      graphics:{target:'30',adaptiveQuality:false}}))
    window.ramanchikTouches=[]
    addEventListener('pointerdown',e=>{
      if(e.isTrusted&&e.pointerType==='touch')ramanchikTouches.push(e.target.closest?.('button')?.id??'')
    },true)
  })
  page=await context.newPage()
  const touch=await context.newCDPSession(page)
  page.setDefaultTimeout(75000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(m.type()==='error'||/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  page.on('response',r=>{if(new URL(r.url()).origin===origin&&r.status()>=400)bad.push([r.status(),new URL(r.url()).pathname])})
  const el=id=>page.locator('#'+id)
  const tap=id=>el(id).tap()
  const ready=()=>page.waitForFunction(()=>window.highwayReport?.().draws>0&&!window.highwayReport().lost)
  const phase=x=>page.waitForFunction(x=>window.highwayReport?.().phase===x,x)
  const get=()=>page.evaluate(()=>{
    const r=highwayReport()
    return {phase:r.phase,variant:r.variant,setup:r.setup?.name,mode:r.quickMode,drivers:r.drivers,
      city:!!r.city,course:r.course?.name,view:r.view,ticks:r.ticks,metres:r.metres,speed:r.speed,hits:r.hits,
      throttle:r.physics?.throttle,brake:r.physics?.brake,gear:r.physics?.gear,
      draws:r.draws,triangles:r.triangles,lost:r.lost,dimensions:r.resolution}
  })
  async function press(id,until,args){
    const box=await el(id).boundingBox()
    assert(box,'No touch target: '+id)
    const x=box.x+box.width/2,y=box.y+box.height/2
    assert(await el(id).evaluate((b,[x,y])=>b.contains(document.elementFromPoint(x,y)),[x,y]),id+' is obscured')
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]})
    try{
      await page.waitForFunction(until,args,{timeout:35000})
      return await get()
    }finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  }
  async function frame(label){
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    const png=await el('canvas').screenshot({animations:'disabled',style:'#garage,#menu,#hud{visibility:hidden!important}'})
    if(shots)await writeFile(join(shots,label+'.png'),png)
    const {info,data}=await sharp(png).resize(144,66,{fit:'fill'}).removeAlpha().raw().toBuffer({resolveWithObject:true})
    let warm=0
    // Warm-gold paint in the actual preview. A UI label cannot contribute:
    // only the canvas was captured, with all CSS HUD/garage layers hidden.
    for(let i=0;i<data.length;i+=info.channels){
      const [r,g,b]=data.subarray(i,i+3)
      if(r>118&&g>73&&r>g*1.04&&g>r*.54&&b<g*.73)warm++
    }
    return {data,warm}
  }

  await page.goto(url,{waitUntil:'domcontentloaded'})
  await ready()
  assert.equal((await get()).variant,0,'Fixture should begin with the unmodified stock default')
  await tap('openGarage')
  await phase('garage')
  await el('model').waitFor({state:'visible'})
  assert.equal((await el('model').textContent()).trim(),'Veloce')
  const stock=await frame('01-veloce-garage')
  await tap('browseCars')
  const catalog=el('catalog')
  await catalog.waitFor({state:'visible'})
  assert.equal(await catalog.getByRole('button',{name:'Veloce',exact:true}).count(),1)
  const choice=catalog.getByRole('button',{name,exact:true})
  assert.equal(await choice.count(),1,'RAMANCHIK should be a separate unlocked catalog entry')
  await choice.tap()
  await catalog.waitFor({state:'hidden'})
  assert.equal((await el('model').textContent()).trim(),name)
  assert.match((await el('edition').textContent()).trim(),/^Browse · 33 \/ \d+$/)
  assert.equal((await get()).variant,variant)
  assert.equal(await el('paints').locator('button[aria-pressed=true]').getAttribute('aria-label'),'Solar paint')
  assert.equal(await el('wheels').locator('button[aria-pressed=true]').getAttribute('aria-label'),'Graphite rim')
  const taxi=await frame('02-ramanchik-garage')
  const difference=taxi.data.reduce((d,n,i)=>d+Math.abs(n-stock.data[i]),0)/taxi.data.length
  assert(difference>1&&taxi.warm>stock.warm+8,'Unique yellow body is not visible in the real Garage framebuffer')
  await tap('select')
  await phase('menu')
  assert.equal((await el('openGarage').locator('b').innerText()).trim(),name)
  await page.reload({waitUntil:'domcontentloaded'})
  await ready()
  assert.equal((await el('openGarage').locator('b').innerText()).trim(),name,'Saved selection was not restored after reload')
  assert.equal((await get()).variant,variant)
  console.log('GARAGE/RELOAD',JSON.stringify({variant,name,meanRgbDifference:+difference.toFixed(2),goldPixels:[stock.warm,taxi.warm]}))

  await tap('city')
  await page.waitForFunction(target=>{const r=highwayReport();return r.phase==='drive'&&!!r.city&&!r.city.pass&&r.variant===target},variant)
  const parked=await get()
  assert.equal(parked.setup,name,'City physics must not be using a fallback vehicle')
  assert.equal(parked.mode,'solo')
  assert.equal(parked.drivers,1)
  const gas=await press('gas',begin=>{const r=highwayReport()
    return r.speed>6&&r.physics.throttle>.6&&r.metres-begin>=12
  },parked.metres)
  await page.waitForFunction(()=>highwayReport().physics.throttle<.12)
  const brake=await press('brake',speed=>{const r=highwayReport();return r.physics.brake>.28&&r.speed<speed*.75},gas.speed)
  assert(!brake.lost&&brake.draws>0&&brake.triangles>0)
  assert(brake.ticks>gas.ticks&&brake.metres>parked.metres)
  assert.equal(brake.hits,parked.hits)
  const touches=await page.evaluate(()=>ramanchikTouches)
  assert(touches.includes('gas')&&touches.includes('brake'),'City throttle/brake must come from trusted touch')
  if(shots)await frame('03-ramanchik-city')
  assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);assert.deepEqual(offOrigin,[])
  console.log('CITY',JSON.stringify({parked,gas,brake}))

  if(process.argv.includes('--radio')){
    const pill=el('radioGesture'),picker=el('radioPicker')
    const arrows=await pill.locator('.fmLabel').evaluate(n=>['::before','::after'].map(p=>{
      const s=getComputedStyle(n,p)
      return [parseFloat(s.borderRightWidth),parseFloat(s.borderBottomWidth),s.transform]
    }))
    assert(arrows.every(([r,b,t])=>r>0&&b>0&&t!=='none')&&arrows[0][2]!==arrows[1][2],
      'The station pill does not render opposite arrow hints')
    await pill.tap()
    await picker.waitFor({state:'visible',timeout:6000})
    await picker.getByRole('button',{name:'Close radio stations'}).tap()
    await picker.waitFor({state:'hidden',timeout:6000})
    const savedStation=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')).station)
    assert.equal(await savedStation(),'chillsynth')
    const box=await pill.boundingBox()
    assert(box&&box.width>82,'Station pill has no usable swipe lane')
    const x=box.x+box.width*.68,y=box.y+box.height*.52
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]})
    try{
      for(const dx of [-12,-24,-39,-53])await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx,y,id:1}]})
      assert.equal(await pill.getAttribute('data-swipe'),'left')
    }finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
    assert.equal(await savedStation(),'plaza','One full swipe must advance Chillsynth by exactly one station')
    assert.equal(await pill.getAttribute('aria-expanded'),'false')
    assert(await picker.isHidden(),'Swiping should not open the picker')
    assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);assert.deepEqual(offOrigin,[])
    console.log('RADIO City: both arrow hints render, tap opens, left swipe advances exactly once without opening or contacting a station.')
  }

  if(process.argv.includes('--downhill')){
    await tap('pause')
    await tap('home')
    await phase('menu')
    await tap('downhill')
    await page.locator('#summits nav button[data-side="1"]').tap()
    await page.locator('#summits div button').filter({hasText:'Foxfire Steps'}).tap()
    await page.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().course?.name==='Foxfire Steps')
    const down0=await get()
    assert.equal(down0.variant,variant)
    assert.equal(down0.setup,name)
    const descent=await press('gas',begin=>{const r=highwayReport();return r.metres-begin>12&&r.speed>4},down0.metres)
    assert(!descent.lost&&descent.draws>0&&descent.triangles>0)
    assert.equal(descent.hits,down0.hits)
    if(shots)await frame('04-ramanchik-foxfire')
    assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);assert.deepEqual(offOrigin,[])
    console.log('DOWNHILL',JSON.stringify({from:down0.metres,to:descent.metres,kmh:descent.speed*3.6,variant:descent.variant}))
  }
  console.log('PASS: unlocked distinct RAMANCHIK; real Garage/reload/solo City throttle and brake; no external request or runtime/WebGL error.')
}catch(e){
  if(page)console.error('At failure',await page.evaluate(()=>{const r=window.highwayReport?.()
    return {phase:r?.phase,variant:r?.variant,setup:r?.setup?.name,speed:r?.speed,metres:r?.metres,hits:r?.hits,
      model:document.getElementById('model')?.textContent,touches:window.ramanchikTouches}
  }).catch(()=>null),{errors,bad,offOrigin})
  throw e
}finally{
  await browser?.close()
  await new Promise((ok,no)=>server.httpServer.close(e=>e?no(e):ok()))
}
