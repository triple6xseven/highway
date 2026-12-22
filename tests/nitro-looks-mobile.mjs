import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

// npm run build, then node tests/nitro-looks-mobile.mjs [--ui-only]
// Real packaged Garage and trusted City touch, in an offline iPhone-shaped
// Chromium context. The GL observer is passive; it never drives the game.
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
const url=server.resolvedUrls.local[0],origin=new URL(url).origin
const key='highway.afterglow.v1'
const zxc=process.argv.includes('--zxc'),car=zxc?31:0
const hex='#19e647',value=parseInt(hex.slice(1),16)
const shape='stars',shapeIndex=4
const effects=['stock','bubbles','butterflies','hearts','stars']
const shots=process.env.NITRO_LOOKS_SHOTS?resolve(process.env.NITRO_LOOKS_SHOTS):null
const errors=[],bad=[],offOrigin=[]
let browser,page
try{
  if(shots)await mkdir(shots,{recursive:true})
  const args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:[...args,'--enable-gpu','--use-angle=d3d11']}:{executablePath:process.env.CHROMIUM_EXECUTABLE,args:[...args,'--enable-unsafe-swiftshader']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>{
    const location=new URL(r.request().url())
    if(location.origin===origin||location.protocol==='data:'||location.protocol==='blob:')return r.continue()
    offOrigin.push(location.origin)
    return r.abort('blockedbyclient')
  })
  await context.routeWebSocket('**/*',s=>{offOrigin.push(new URL(s.url()).origin);s.close()})
  await context.addInitScript(({key,car})=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    // Seed only fixture graphics and the existing Thumb controls. The car
    // and all per-car effects start stock, and no driving state is seeded.
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({variant:car,quickMode:'solo',quality:'eco',
      muted:true,backgroundMusic:false,view:'chase',control:'thumb',handling:'sport',weather:'clear',
      analog:{layout:2,anywherePad:true,fixedPad:false,driftPull:true,pushNitro:true},
      graphics:{target:'30',adaptiveQuality:false}}))
    window.nitroLookNative=[]
    addEventListener('pointerdown',e=>{
      if(e.isTrusted&&e.pointerType==='touch')nitroLookNative.push(e.target.id)
    },true)

    // Capture only draws that received the shape uniform. Changing a
    // preference must reach the actual renderer, not only localStorage.
    const prototype=window.WebGL2RenderingContext?.prototype
    const locations=new WeakMap(),programs=new WeakMap(),current=new WeakMap()
    const watched=new Set(['nitroShape','nitroTint','nitroColor','power','pipeSide','pipeWake'])
    const tap=window.nitroLookGL={enabled:false,rows:[]}
    function see(name,after){
      const stock=prototype?.[name]
      if(!stock)return
      prototype[name]=function(...args){
        const result=stock.apply(this,args)
        after(this,result,args)
        return result
      }
    }
    see('getUniformLocation',(_gl,location,[program,name])=>{
      if(!location||!watched.has(name))return
      if(!programs.has(program))programs.set(program,{})
      locations.set(location,{name,state:programs.get(program)})
    })
    see('useProgram',(gl,_result,[program])=>current.set(gl,program))
    for(const id of ['uniform1f','uniform1i'])see(id,(_gl,_result,[location,value])=>{
      const hit=locations.get(location)
      if(hit)hit.state[hit.name]=value
    })
    see('uniform3f',(_gl,_result,[location,r,g,b])=>{
      const hit=locations.get(location)
      if(hit?.name==='nitroColor')hit.state.nitroColor=[r,g,b]
    })
    see('uniform3fv',(_gl,_result,[location,data,offset=0])=>{
      const hit=locations.get(location)
      if(hit?.name==='nitroColor')hit.state.nitroColor=[data[offset],data[offset+1],data[offset+2]]
    })
    for(const id of ['drawArrays','drawArraysInstanced','drawElements','drawElementsInstanced'])see(id,(gl,_result,args)=>{
      if(!tap.enabled)return
      const state=programs.get(current.get(gl))
      if(state?.nitroShape===undefined)return
      const arrays=id.startsWith('drawArrays')
      const instances=id.endsWith('Instanced')?args[arrays?3:4]:1
      tap.rows.push({...state,count:args[arrays?2:1],instances,mode:args[0]})
      if(tap.rows.length>180)tap.rows.shift()
    })
  },{key,car})
  page=await context.newPage()
  const touch=await context.newCDPSession(page)
  page.setDefaultTimeout(75000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(m.type()==='error'||/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  page.on('response',r=>{if(new URL(r.url()).origin===origin&&r.status()>=400)bad.push([r.status(),new URL(r.url()).pathname])})
  const el=id=>page.locator('#'+id),panel=el('garageNitroLook')
  const tap=id=>el(id).tap()
  const shapes=el('nitroLookEffects').locator('button[data-effect]')
  const colours=el('nitroLookColors').locator('button[data-color]')
  const effect=id=>shapes.and(page.locator('[data-effect="'+id+'"]'))
  const color=id=>colours.and(page.locator('[data-color="'+id+'"]'))
  const custom=el('nitroLookCustom')
  const ready=()=>page.waitForFunction(()=>window.highwayReport?.().draws>0&&!window.highwayReport().lost)
  const phase=x=>page.waitForFunction(x=>window.highwayReport?.().phase===x,x)
  const prefs=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)||'{}'),key)
  const report=()=>page.evaluate(()=>{
    const r=highwayReport()
    return {variant:r.variant,metres:r.metres,speed:r.speed,boost:r.nitro,tank:r.tank,hits:r.hits,
      throttle:r.physics?.throttle,brake:r.physics?.brake,setup:r.setup?.name,mode:r.quickMode,
      control:r.control,city:!!r.city,lost:r.lost}
  })
  async function finish(){
    if(await el('garageFinish').getAttribute('aria-pressed')!=='true')await tap('garageFinish')
    if(!await panel.evaluate(e=>e.open))await panel.locator('summary').tap()
    assert(await panel.isVisible()&&await el('nitroLookStatus').isVisible())
  }
  async function garage(){
    await tap('openGarage')
    await phase('garage')
    await finish()
  }
  async function waitPrefs(car,expected){
    await page.waitForFunction(({key,car,expected})=>{
      const actual=JSON.parse(localStorage.getItem(key)||'{}').nitroLooks?.[car]
      return expected?actual?.color===expected.color&&actual?.effect===expected.effect:actual===undefined
    },{key,car,expected},{timeout:6500})
    assert.deepEqual((await prefs()).nitroLooks?.[car],expected??undefined)
  }
  async function stock(car){
    assert.equal((await report()).variant,car)
    assert.equal(await effect('stock').getAttribute('aria-pressed'),'true')
    assert.equal(await color('stock').getAttribute('aria-pressed'),'true')
    await waitPrefs(car,null)
  }
  async function changed(car){
    await waitPrefs(car,{color:value,effect:shape})
    assert.equal(await effect(shape).getAttribute('aria-pressed'),'true')
    assert.equal(await color('stock').getAttribute('aria-pressed'),'false')
    assert.equal((await custom.inputValue()).toLowerCase(),hex)
  }

  await page.goto(url,{waitUntil:'domcontentloaded'})
  await ready()
  await garage()
  assert.deepEqual(await shapes.evaluateAll(items=>items.map(x=>x.dataset.effect)),effects)
  await stock(car)
  const preset=colours.and(page.locator('[data-color]:not([data-color="stock"])')).first()
  const selectedPreset=await preset.getAttribute('data-color')
  assert.match(selectedPreset,/^#[0-9a-f]{6}$/i)
  await preset.tap()
  await waitPrefs(car,{color:parseInt(selectedPreset.slice(1),16),effect:'stock'})
  await custom.fill(hex) // The real input/change path, without automating the OS color dialog.
  await waitPrefs(car,{color:value,effect:'stock'})
  for(const id of effects.slice(1)){
    await effect(id).tap()
    assert.equal(await effect(id).getAttribute('aria-pressed'),'true')
    await waitPrefs(car,{color:value,effect:id})
  }
  await changed(car)
  await color('stock').tap()
  await waitPrefs(car,{color:null,effect:shape})
  assert.equal(await effect(shape).getAttribute('aria-pressed'),'true')
  await custom.fill(hex)
  await changed(car)
  if(zxc){
    await page.evaluate(()=>{nitroLookGL.rows.length=0;nitroLookGL.enabled=true})
    await tap('nitroLookPreview')
    await page.waitForFunction(()=>nitroLookGL.rows.some(r=>r.pipeSide===1&&Math.abs(r.pipeWake-.085)<.001&&r.power>.1&&r.nitroShape===4))
    await page.evaluate(()=>{nitroLookGL.enabled=false})
  }

  await tap('next')
  await finish()
  await stock(car+1)
  await tap('prev')
  await finish()
  await changed(car)
  await tap('select')
  await phase('menu')
  await page.reload({waitUntil:'domcontentloaded'})
  await ready()
  await garage()
  await changed(car)
  console.log('GARAGE: custom color and all four effects work; stock color is independent; next car stays Stock; custom Stars survives reload.')

  if(!process.argv.includes('--ui-only')){
    await tap('select')
    await phase('menu')
    await tap('city')
    await page.waitForFunction(()=>{const r=highwayReport()
      return r.phase==='drive'&&!!r.city&&!r.city.pass&&!r.city.nitroPractice
    })
    const parked=await report()
    assert.equal(parked.variant,car)
    assert.equal(parked.setup,zxc?'ZXC mobile':'Veloce')
    assert.equal(parked.control,'thumb')
    assert.equal(parked.mode,'solo')
    const point=await page.evaluate(()=>{
      for(const y of [122,133,145,111])for(const x of [422,460,380,496,344,532,308])
        if(document.elementFromPoint(x,y)?.id==='hud')return {x,y}
      return null
    })
    assert(point,'Missing open glass for a real Thumb Nitro gesture')
    const {x,y}=point
    const move=(type,dy)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:dy===undefined?[]:[{x,y:y+dy,id:1}]})
    await page.evaluate(()=>{nitroLookGL.rows.length=0;nitroLookGL.enabled=true})
    await move('touchStart',0)
    let boosted,gpu
    try{
      await move('touchMove',-60)
      await page.waitForFunction(()=>{const r=highwayReport()
        return r.physics.throttle>.85&&r.nitro<.05&&document.getElementById('stick').classList.contains('canBoost')
      },null,{timeout:10000})
      await move('touchMove',-88)
      await page.waitForFunction(index=>{const r=highwayReport()
        return r.nitro>.22&&r.speed>1&&nitroLookGL.rows.some(row=>row.nitroShape===index&&row.nitroTint>.5&&row.power>.05&&row.count>0&&row.instances>0)
      },shapeIndex,{timeout:15000})
      if(zxc)await page.waitForFunction(()=>nitroLookGL.rows.some(row=>row.pipeSide===1&&row.pipeWake>.19&&row.power>.2&&row.nitroShape===4))
      boosted=await report()
      gpu=await page.evaluate(index=>nitroLookGL.rows.findLast(row=>row.nitroShape===index&&row.nitroTint>.5&&row.power>.05&&row.count>0&&row.instances>0),shapeIndex)
      if(shots)await el('canvas').screenshot({path:join(shots,'city-stars.png'),style:'#hud{visibility:hidden!important}'})
    }finally{
      await move('touchEnd')
      await page.evaluate(()=>{nitroLookGL.enabled=false})
    }
    assert(boosted.tank<parked.tank&&boosted.hits===parked.hits&&!boosted.lost)
    assert(await page.evaluate(()=>nitroLookNative.includes('hud')),'The boost was not initiated by trusted touch')
    // THREE.Color stores linear RGB; GL must use the actual custom color.
    const rgb=hex.slice(1).match(/../g).map(pair=>parseInt(pair,16)/255)
      .map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
    if(zxc)assert(gpu.pipeSide===1&&gpu.pipeWake>.15,'moving ZXC plume should sweep further aft than its stationary preview')
    assert(gpu.mode===4&&gpu.count%3===0,'Shape was not submitted as actual triangles')
    assert(gpu.nitroColor?.length===3&&gpu.nitroColor.every((c,i)=>Math.abs(c-rgb[i])<.025),
      'Draw did not use the customized Nitro RGB')
    await page.waitForFunction(()=>{const r=highwayReport();return r.nitro<.06&&r.physics.throttle<.12})
    console.log('CITY: true Thumb gas/follow-through; a rendered Stars draw received the tuned color',JSON.stringify({boosted,gpu}))
    await tap('pause')
    await tap('home')
    await phase('menu')
    await garage()
  }

  await changed(car)
  await tap('nitroLookReset')
  await stock(car)
  assert.equal((await prefs()).nitroLooks,undefined,'Reset should not leave a redundant root for no custom rows')
  await tap('select')
  await phase('menu')
  await page.reload({waitUntil:'domcontentloaded'})
  await ready()
  await garage()
  await stock(car)
  assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);assert.deepEqual(offOrigin,[])
  console.log('PASS: Garage Nitro preferences are per-car; reset restores Stock after reload; no external request or runtime/WebGL error.')
}catch(e){
  if(page)console.error('At failure',await page.evaluate(()=>{const r=window.highwayReport?.()
    return {phase:r?.phase,variant:r?.variant,nitro:r?.nitro,throttle:r?.physics?.throttle,
      status:document.getElementById('nitroLookStatus')?.textContent,gpu:window.nitroLookGL?.rows?.slice(-5),
      notice:document.getElementById('notice')?.textContent}
  }).catch(()=>null),{errors,bad,offOrigin})
  throw e
}finally{
  await browser?.close()
  await new Promise((ok,no)=>server.httpServer.close(e=>e?no(e):ok()))
}
