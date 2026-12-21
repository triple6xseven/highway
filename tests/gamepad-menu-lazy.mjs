import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

// Test an ordinary built game using shipping menus and rendering/input.
// Only navigator.getGamepads is substituted with local controller snapshots.
// npm run build
// node tests/gamepad-menu-lazy.mjs . [--expect-eager]
const root=resolve(process.argv[2]??'.'),eager=process.argv.includes('--expect-eager')
const req=createRequire(join(root,'package.json'))
const {chromium}=req('playwright')
const {preview}=await import(pathToFileURL(req.resolve('vite')))
const {padDefaults}=await import(pathToFileURL(join(root,'src/pad-controls.js')))
const {preferenceKey}=await import(pathToFileURL(join(root,'src/preferences.js')))
const customKeys=[...padDefaults],customRaw=Array.from({length:20},(_,i)=>i<16?i:i+16)
;[customKeys[3],customKeys[4]]=[customKeys[4],customKeys[3]] // L3 camera, R2 rear view
customRaw[10]=22 // Physical Button 23 invokes logical L3 on a Generic USB pad
const server=await preview({root,base:'/highway/',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const ctx=await browser.newContext({viewport:{width:720,height:405},serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await ctx.routeWebSocket('**/*',s=>s.close())
  await ctx.addInitScript(({key,customKeys,customRaw})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',quality:'eco',
      weather:'clear',muted:true,view:'chase',handling:'sport',thumbDefaultsRevision:20,
      padKeys:customKeys,padVersion:2,rawPad:customRaw,
      graphics:{adaptiveQuality:false,target:'30',resolution:60,effects:'low',reflections:'simple'}}))
    globalThis.menuPad={reads:0,pad:null,rumble:0}
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>{
      menuPad.reads++
      return menuPad.pad?[menuPad.pad]:[]
    }})
  },{key:preferenceKey,customKeys,customRaw})
  const p=await ctx.newPage(),errors=[]
  p.setDefaultTimeout(45000)
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const id=name=>p.locator('#'+name),click=name=>id(name).click()
  const phase=x=>p.waitForFunction(x=>highwayReport().phase===x,x)
  const boot=()=>p.waitForFunction(()=>window.highwayReport?.().phase==='menu'&&highwayReport().draws>0)
  const read=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),preferenceKey)
  const count=()=>p.evaluate(()=>({selects:document.querySelectorAll('#padControls select').length,
    options:document.querySelectorAll('#padControls option').length,feel:document.querySelectorAll('#padFeel').length}))
  const hiddenCounts={selects:eager?36:0,options:eager?1008:0,feel:1}
  const fullCounts={selects:36,options:1008,feel:1}
  async function connect(device,mapping='standard'){
    const reads=await p.evaluate(({device,mapping})=>{
      menuPad.pad=device?{index:0,id:device,mapping,connected:true,axes:[0,0,0,0],
        buttons:Array.from({length:32},()=>({pressed:false,value:0})),
        vibrationActuator:{playEffect(){menuPad.rumble++;return Promise.resolve()},reset(){return Promise.resolve()}}}:null
      return menuPad.reads
    },{device,mapping})
    await p.waitForFunction(({reads,device})=>menuPad.reads>reads+1&&document.documentElement.classList.contains('gamepad')===!!device,{reads,device})
  }
  async function button(i,down){
    const reads=await p.evaluate(({i,down})=>{
      Object.assign(menuPad.pad.buttons[i],{pressed:down,value:Number(down)})
      return menuPad.reads
    },{i,down})
    await p.waitForFunction(n=>menuPad.reads>n+1,reads)
  }
  async function cameraOn(i){
    const before=await p.evaluate(()=>highwayReport().view)
    await button(i,true)
    try{await p.waitForFunction(view=>highwayReport().view!==view,before)}finally{await button(i,false)}
    return {before,after:await p.evaluate(()=>highwayReport().view)}
  }
  await p.goto(url);await boot()
  const startup=await count()
  assert.deepEqual(startup,hiddenCounts)
  const polls=await p.evaluate(()=>menuPad.reads)
  await p.waitForFunction(n=>menuPad.reads>n+2,polls)
  // Cold menu with no controller; ordinary Controls did not select Gamepad.
  await click('settings');await phase('settings');await click('controlsTab')
  assert(await id('padControls').isHidden())
  assert.deepEqual(await count(),hiddenCounts)
  await click('close');await phase('menu')
  await connect('Xbox Controller')
  assert.deepEqual(await count(),hiddenCounts)
  await click('openGarage');await phase('garage')
  await id('revEngine').locator('small').filter({hasText:/^X ·/}).waitFor()
  await button(2,true)
  await p.waitForFunction(()=>document.querySelector('#revEngine').classList.contains('running'))
  await button(2,false)
  await connect(null)
  await connect('DualSense Wireless Controller')
  await id('revEngine').locator('small').filter({hasText:/^Square ·/}).waitFor()
  assert.deepEqual(await count(),hiddenCounts,'Garage/controller labels must not mount the editor')
  await click('leaveGarage');await phase('menu')
  await click('arcade');await phase('drive')
  const standard=await cameraOn(10)
  await button(0,true)
  try{await p.waitForFunction(()=>highwayReport().metres>2&&highwayReport().speed>0)}finally{await button(0,false)}
  const moved=await p.evaluate(()=>highwayReport().metres)
  await connect(null);await connect('Generic USB Controller','')
  const generic=await cameraOn(22)
  assert.deepEqual(await count(),hiddenCounts,'Standard and raw bindings must work before Gamepad UI')
  console.error('Cold gamepad polling, Garage labels, throttle and both persisted camera bindings work')

  await click('pause');await phase('pause');await click('controlsTab')
  await id('padControls').waitFor()
  const controlTab=p.locator('#controlDevices [aria-controls="padControls"]')
  assert.equal(await controlTab.getAttribute('aria-pressed'),'true','Connected controller auto-selects Gamepad in Controls')
  const firstOpen=await count();assert.deepEqual(firstOpen,fullCounts)
  const panel=id('padSetup'),select=panel.locator(':scope > label select').nth(3)
  const rawDetails=panel.locator('details'),raw=rawDetails.locator('select').nth(10)
  await rawDetails.locator('summary').click()
  assert.equal(await select.evaluate(el=>el.selectedIndex),10)
  assert.equal(await raw.inputValue(),'22')
  await select.evaluate(el=>{menuPad.editor=el;el.focus()})
  await button(15,true);await button(15,false) // D-pad right uses the same select change path
  assert(await select.evaluate(el=>document.activeElement===el),'Control retains focus during remapping')
  assert.equal(await select.evaluate(el=>el.selectedIndex),11)
  assert.equal((await read()).padKeys[3],11)
  await raw.selectOption('23')
  assert.equal((await read()).rawPad[10],23)
  await connect(null);await connect('Xbox Controller')
  await rawDetails.waitFor({state:'hidden'})
  assert.equal(await select.locator('option').first().textContent(),'A')
  await connect('DualSense Wireless Controller') // Different device ID in the same slot.
  await p.waitForFunction(()=>document.querySelector('#padSetup select option').textContent==='Cross')
  assert(await select.evaluate(el=>menuPad.editor===el),'Reconnecting never reconstructs the editor')
  assert.deepEqual(await count(),fullCounts)
  const edited=await read()
  assert.equal(edited.padKeys[3],11);assert.equal(edited.rawPad[10],23)
  await click('home');await phase('menu')
  await p.reload();await boot()
  const reloadedBefore=await count();assert.deepEqual(reloadedBefore,hiddenCounts)
  // No connected hardware after reload: open the same editor explicitly.
  await click('settings');await phase('settings');await click('controlsTab')
  assert(await id('padControls').isHidden())
  await controlTab.click();await id('padControls').waitFor()
  assert.deepEqual(await count(),fullCounts)
  assert.equal(await select.evaluate(el=>el.selectedIndex),11)
  await rawDetails.locator('summary').click();assert.equal(await raw.inputValue(),'23')
  await panel.getByRole('button',{name:'Reset bindings'}).click()
  const reset=await read()
  assert.equal(reset.padVersion,2)
  assert.deepEqual(reset.padKeys,padDefaults)
  assert.deepEqual(reset.rawPad,Array.from({length:20},(_,i)=>i<16?i:i+16))
  assert.equal(await select.evaluate(el=>el.selectedIndex),padDefaults[3])
  assert.equal(await raw.inputValue(),'10')
  await click('close');await phase('menu')
  await click('settings');await click('controlsTab');await controlTab.click()
  assert.deepEqual(await count(),fullCounts,'Revisiting does not duplicate controls')
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({mode:eager?'baseline':'candidate',browser:browser.version(),startup,firstOpen,reloadedBefore,
    controllerPollingBeforeEditor:true,garageLabels:['Xbox X','DualSense Square'],standard,generic,metres:moved,
    focusPreserved:true,edited:{camera:edited.padKeys[3],raw:edited.rawPad[10]},
    reset:{camera:reset.padKeys[3],raw:reset.rawPad[10]},reconnect:true}))
}finally{await browser?.close();await server.close()}
