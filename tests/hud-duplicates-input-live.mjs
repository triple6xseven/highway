// Trusted browser contacts against the actual game input adapter and
// alias lifecycle. No WebGL / frame-rate dependencies; run after integration.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await createServer({root,configFile:false,logLevel:'error',appType:'custom',
  cacheDir:resolve(root,'.local/hud-alias-contact-vite'),optimizeDeps:{noDiscovery:true},
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen()
  const origin='http://127.0.0.1:'+server.httpServer.address().port
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
  const ctx=await browser.newContext({hasTouch:true,viewport:{width:800,height:400},serviceWorkers:'block'})
  const page=await ctx.newPage(),errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.route('**/*',r=>{
    const url=r.request().url()
    if(url===origin+'/')return r.fulfill({contentType:'text/html',body:
      '<style>*{touch-action:none}body{margin:0}#hud{width:750px;height:370px}button{position:absolute;width:100px;height:55px}.placed{position:fixed;left:var(--control-x);top:var(--control-y)}</style>'+
      '<main id="hud"><i id="thumbGuide"></i><i id="stick" hidden></i>'+
      '<button id="gas" style="left:0;top:0">Gas</button><button id="brake" style="left:110px;top:0">Brake</button>'+
      '<button id="switchView" style="left:220px;top:0">Camera</button><button id="autoDrive" style="left:330px;top:0">Gas lock</button></main>'})
    return new URL(url).origin===origin?r.continue():r.abort('blockedbyclient')
  })
  // Test style positioning on aliases overrides their authored left/top.
  await page.goto(origin+'/')
  await page.addStyleTag({content:'.placed{left:var(--control-x)!important;top:var(--control-y)!important}'})
  await page.evaluate(async()=>{
    const {createInput}=await import('/src/input.js')
    const {createHudCopies}=await import('/src/hud-control-instances.js')
    const {gasLock}=await import('/src/gas-lock.js')
    const hud=document.querySelector('#hud'),get=id=>document.getElementById(id)
    let playing=true
    window.qa=createInput(()=>playing,()=>{},()=>{},()=>({x:0,v:0}),()=>'touch',()=>false,()=>false,()=>'sport')
    window.hits=0;window.locked=false
    get('switchView').onclick=()=>hits++
    gasLock(get('autoDrive'),()=>locked,()=>{locked=!locked})
    const aliases=createHudCopies(hud,get),retire=()=>{}
    window.all={'gas--copy-1':[.12,.25],'brake--copy-1':[.25,.25],'switchView--copy-1':[.4,.25],'autoDrive--copy-1':[.55,.25]}
    window.applyAliases=row=>{
      for(const b of aliases.sync(row,retire)){
        const [x,y]=row[b.id]
        b.style.setProperty('--control-x',Math.round(x*800)+'px')
        b.style.setProperty('--control-y',Math.round(y*400)+'px')
      }
    }
    applyAliases(all)
    window.events=[]
    for(const name of ['pointerdown','pointerup','pointercancel'])document.addEventListener(name,e=>{
      if(e.isTrusted)events.push([name,e.target.id,e.pointerId])
    },true)
  })
  const read=()=>page.evaluate(()=>({...qa.sample(1/60)}))
  const session=await ctx.newCDPSession(page)
  const point=async(id,pointer)=>{
    const b=await page.locator('#'+id).boundingBox()
    assert(b,'real visible '+id)
    return {id:pointer,x:b.x+b.width/2,y:b.y+b.height/2}
  }
  const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
  const gas=await point('gas',1),gasCopy=await point('gas--copy-1',2),brakeCopy=await point('brake--copy-1',3)
  await touch('touchStart',gasCopy)
  assert.equal((await read()).throttle,1,'RED missing copy binding')
  await touch('touchStart',gasCopy,gas)
  assert.equal((await read()).throttle,1)
  await touch('touchEnd',gasCopy)
  assert.equal((await read()).throttle,1,'one of two accelerator owners remains')
  await touch('touchEnd')
  assert.equal((await read()).throttle,0)
  await touch('touchStart',gasCopy,brakeCopy)
  assert.equal((await read()).throttle,1);assert.equal((await read()).brake,1)
  await touch('touchCancel')
  assert.equal((await read()).throttle,0);assert.equal((await read()).brake,0)

  // A reflow retains the node, while removal retires only that owner.
  await touch('touchStart',gasCopy)
  assert.equal((await read()).throttle,1)
  await page.evaluate(()=>applyAliases(all))
  assert.equal((await read()).throttle,1)
  await touch('touchStart',gasCopy,gas)
  await page.evaluate(()=>{const draft={...all};delete draft['gas--copy-1'];applyAliases(draft)})
  assert.equal((await read()).throttle,1,'removing one alias did not release another live accelerator')
  await touch('touchEnd')
  assert.equal((await read()).throttle,0)
  await page.evaluate(()=>applyAliases(all))
  await touch('touchStart',gasCopy)
  assert.equal((await read()).throttle,1)
  await page.evaluate(()=>{document.getElementById('gas').hidden=true})
  await page.waitForFunction(()=>document.getElementById('gas--copy-1').hidden)
  assert.equal((await read()).throttle,0,'hidden action retires alias')
  await touch('touchEnd')
  await page.evaluate(()=>{document.getElementById('gas').hidden=false})
  await page.waitForFunction(()=>!document.getElementById('gas--copy-1').hidden)
  await touch('touchStart',gasCopy)
  assert.equal((await read()).throttle,1,'live action after show binds again')
  await touch('touchEnd')
  assert.equal((await read()).throttle,0)

  // A second finger can activate a discrete command while gas is held;
  // no delayed compatibility click should double-execute it.
  const camera=await point('switchView--copy-1',4)
  await touch('touchStart',gas)
  await touch('touchStart',gas,camera)
  await touch('touchEnd',camera)
  assert.equal(await page.evaluate(()=>hits),1)
  assert.equal((await read()).throttle,1)
  await touch('touchEnd')
  assert.equal((await read()).throttle,0)
  const lock=await point('autoDrive--copy-1',5)
  await touch('touchStart',lock)
  await touch('touchMove',{...lock,y:lock.y-45})
  await touch('touchEnd')
  assert.equal(await page.evaluate(()=>locked),true)
  // Rebinding a retired alias does not add a second toggle listener.
  await page.evaluate(()=>{document.getElementById('autoDrive').hidden=true})
  await page.waitForFunction(()=>document.getElementById('autoDrive--copy-1').hidden)
  await page.evaluate(()=>{document.getElementById('autoDrive').hidden=false})
  await page.waitForFunction(()=>!document.getElementById('autoDrive--copy-1').hidden)
  await page.touchscreen.tap(lock.x,lock.y)
  assert.equal(await page.evaluate(()=>locked),false)
  const events=await page.evaluate(()=>window.events)
  assert(events.some(([kind,id])=>kind==='pointerdown'&&id==='gas--copy-1'))
  assert(events.some(([kind,id])=>kind==='pointerdown'&&id==='brake--copy-1'))
  assert.deepEqual(errors,[])
  console.log('HUD_COPY_CONTACT_PASS trusted gas alias OR, brake, cancellation, reflow, individual retirement, hidden/shown, discrete touch, gas-lock swipe')
}finally{
  await Promise.all([browser?.close(),server.close()])
}
