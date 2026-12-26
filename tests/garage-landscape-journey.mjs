// Build first. Disposable offline mobile profile. No real player, radio, or external requests.
// node tests/garage-landscape-journey.mjs [built checkout] [screenshot directory]
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {preview} from 'vite'
import {chromium,devices} from 'playwright'
const root=process.argv[2]?resolve(process.argv[2]):fileURLToPath(new URL('../',import.meta.url))
const out=process.argv[3]
if(out)await mkdir(out,{recursive:true})
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:667,height:375},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    if(!localStorage.getItem('highway.afterglow.v1')){
      const tunes=[];tunes[0]={paint:0,rim:2,stripe:true,coat:0xf9aa44}
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({variant:0,tunes,muted:true,music:false,smooth:true,quickMode:'solo',quality:'eco',best:4321}))
    }
    // Read the submitted transform and projection. An unchanged saved part index,
    // a stale angle target, or a headless DOM-only view cannot satisfy this oracle.
    window.__THREE_DEVTOOLS__=new EventTarget()
    window.__THREE_DEVTOOLS__.addEventListener('observe',({detail:s})=>{
      if(!s.isScene)return
      const prior=s.onAfterRender
      s.onAfterRender=function(renderer,scene,camera){
        prior.apply(this,arguments)
        const car=scene.children.find(c=>c.visible&&c.userData?.paint?.getHex()===0xf9aa44&&typeof c.userData.customize==='function')
        if(!car)return
        window.__garageFrame={n:(window.__garageFrame?.n??0)+1,yaw:car.rotation.y,kit:car.userData.kit,view:[...camera.matrixWorldInverse.elements,...camera.projectionMatrix.elements]}
      }
    })
  })
  const p=await context.newPage();p.setDefaultTimeout(30000)
  const issues=[],errors=[],info={}
  p.on('pageerror',e=>errors.push(String(e)))
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|WebGL context lost/i.test(m.text()))errors.push(m.text())})
  const check=(v,description)=>{if(!v)issues.push(description)}
  const l=s=>p.locator(s)
  async function tap(s){
    const t=l(s)
    await t.scrollIntoViewIfNeeded()
    const {x,y,hit}=await t.evaluate(e=>{
      const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
      return {x,y,hit:e.contains(document.elementFromPoint(x,y))}
    })
    assert.ok(hit,'obstructed '+s+' at '+x+','+y)
    const token=await t.evaluate(e=>{
      const token=(window.__journeyInput??0)+1;window.__journeyInput=token
      e.addEventListener('click',()=>{window.__journeyClick=token},{once:true,passive:true})
      return token
    })
    await p.touchscreen.tap(x,y)
    try{await p.waitForFunction(t=>window.__journeyClick===t,token,{timeout:3500})}
    catch(e){throw Error('No native click at '+s+' '+x+','+y,{cause:e})}
  }
  async function afterFrames(){
    const n=await p.evaluate(()=>window.__garageFrame.n)
    await p.waitForFunction(a=>window.__garageFrame.n>=a+2,n)
    return p.evaluate(()=>window.__garageFrame)
  }
  async function dimensions(){return p.evaluate(()=>{
    const b=document.querySelector('#arcade'),r=document.createRange(),can=document.querySelector('#canvas')
    r.selectNodeContents(b.querySelector('b'))
    return {text:r.getBoundingClientRect().height,card:b.getBoundingClientRect().height,icon:document.querySelector('#sound svg').getBoundingClientRect().height,canvas:[can.width,can.height]}
  })}
  const profile=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')))
  const shot=async n=>{if(out)await p.screenshot({path:out+'/'+n+'.png',timeout:15000})}
  const angle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
  await p.goto(url);try{await p.waitForFunction(()=>window.__garageFrame?.n>1)}catch(e){console.error('boot',await p.evaluate(()=>({game:typeof window.highwayReport,ctx:document.querySelector('#canvas')?.getContext('webgl2')?.isContextLost?.(),frame:window.__garageFrame?.n})),errors);throw e}
  info.default=await dimensions()
  await tap('#settings');await tap('#viewTab')
  const compact='#interfaceScale'
  async function pickScale(n){
    const slider=l(compact)
    await slider.scrollIntoViewIfNeeded()
    const b=await slider.boundingBox(),pad=Math.min(16,b.width*.08)
    await p.touchscreen.tap(b.x+(n===80?2:n===110?b.width-2:pad+(b.width-2*pad)*(n-80)/30),b.y+b.height/2)
    await p.waitForFunction(n=>Number(document.getElementById('interfaceScale').value)===n,n)
  }
  const hasScale=await l(compact).count()
  check(hasScale,'View has no combined 80% interface size option')
  if(hasScale){
    await pickScale(80);await p.waitForFunction(()=>Number(JSON.parse(localStorage.getItem('highway.afterglow.v1')).interfaceScale)===80)
    await shot('view-80')
  }
  await tap('#close')
  info.compact=await dimensions();console.log('Menu geometry',JSON.stringify({normal:info.default,compact:info.compact}))
  if(hasScale){
    check(info.compact.text<info.default.text-.5,'menu text bounds did not shrink')
    check(info.compact.card<info.default.card-.5||info.compact.icon<info.default.icon-.5,'neither menu cards nor toolbar icons shrank')
    assert.deepEqual(info.compact.canvas,info.default.canvas,'sizing the UI must not change game render resolution')
    await p.reload();await p.waitForFunction(()=>window.__garageFrame?.n>1)
    assert.deepEqual(await dimensions(),info.compact,'compact layout did not survive reload')
  }
  await tap('#openGarage');await tap('#garageBody')
  const cdp=await context.newCDPSession(p)
  const [x,y,dx]=await p.evaluate(()=>{
    const w=innerWidth,h=innerHeight,ok=(x,y)=>document.elementFromPoint(x,y)?.id==='garage'
    for(const dy of [.4,.55,.3,.7])for(let x=w*.48;x<w*.90;x+=8){
      if(ok(x,h*dy)&&ok(x+100,h*dy))return [x,h*dy,100]
    }
    return []
  });assert.ok(dx,'no free car area for a thumb drag')
  const initial=await afterFrames()
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
  for(let i=1;i<=5;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/5,y}]})
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  const aimed=await afterFrames();check(angle(initial.yaw,aimed.yaw)>.5,'actual thumb drag failed to rotate drawn car')
  const groups=l('#bodyParts [role=group]')
  info.rows=await groups.evaluateAll(nodes=>nodes.filter(n=>!!n.getClientRects().length).map(n=>n.getAttribute('aria-label')))
  check(info.rows.length===5&&await l('#bodySlot:visible').count()===0,'not all five part categories are directly available')
  console.log('Garage initial',JSON.stringify({rows:info.rows,initial:initial.yaw,aimed:aimed.yaw}));const fits=[]
  for(const [idx,name,part] of [[0,'Front',1],[4,'Wing',3],[1,'Skirts',2]]){
    // Diagnostic fallback executes the old workflow as well and records all
    // shortcomings, while the all-rows check above still makes old builds fail.
    if(await l('#bodySlot:visible').count())await l('#bodySlot').selectOption(String(idx))
    const row='#bodyParts [role="group"][aria-label="'+name+'"]',option=row+' button[data-part="'+part+'"]'
    const before=(await profile()).tunes[0].kit||0
    await tap(option)
    await p.waitForFunction(([selector,prior])=>{
      const saved=JSON.parse(localStorage.getItem('highway.afterglow.v1'))
      return document.querySelector(selector)?.getAttribute('aria-pressed')==='true'&&(saved.tunes[0].kit||0)!==prior
    },[option,before])
    const frame=await afterFrames(),saved=(await profile()).tunes[0].kit
    assert.notEqual(saved,before);assert.equal(frame.kit,saved,'rendered part must match persisted part')
    assert.equal(await l(option).getAttribute('aria-pressed'),'true')
    fits.push({slot:name,kit:saved,orbitDelta:angle(aimed.yaw,frame.yaw)});console.log('Fit',name,saved,'orbit delta',fits.at(-1).orbitDelta)
    check(angle(aimed.yaw,frame.yaw)<1e-5,'manual angle changed fitting '+name)
    check(frame.view.every((v,i)=>Math.abs(v-aimed.view[i])<1e-5),'garage projection changed fitting '+name)
  }
  info.fits=fits;info.dragRadians=angle(initial.yaw,aimed.yaw)
  await shot('fitted')
  const kit=(await profile()).tunes[0].kit
  await tap('#bodyStock');assert.equal((await afterFrames()).kit,0)
  await tap('#bodyStock');assert.equal((await afterFrames()).kit,kit)
  await tap('#garageTuning');await tap('.setupNav [data-page=parts]')
  const quickFit=await l('#tunePart-engine button[data-value="2"]').count()
  check(quickFit,'Tuning Parts does not offer a direct engine fit')
  if(quickFit){
    for(const [part,val] of [['engine','2'],['compound','drift']]){
      await tap('#tunePart-'+part+' button[data-value="'+val+'"]')
      const row=(await profile()).tuning[0].parts
      assert.equal(String(row[part]),val);assert.equal((await profile()).tunes[0].kit,kit)
      const frame=await afterFrames()
      check(angle(aimed.yaw,frame.yaw)<1e-5,'manual angle changed on Tuning Parts '+part)
    }
  }
  await tap('#garageBody')
  const vinylArrow=await l('#garageVinyl').evaluate(e=>getComputedStyle(e,'::after').content)
  check(!vinylArrow.includes('↗'),'Vinyl label generates emoji-capable external arrow')
  await tap('#garageVinyl');await l('#vinylLab[open]').waitFor()
  await tap('#vinylLab [data-do=stickers]');await tap('#vinylLab [data-do=text]')
  for(const action of ['raise','lower']){
    const b=l('#vinylLab [data-do='+action+']')
    check(!/[↑↓]/u.test(await b.textContent()),'Vinyl '+action+' relies on text-arrow glyph')
    assert.match(await b.getAttribute('aria-label'),/layer/i)
  }
  await shot('vinyl')
  await tap('#vinylLab [data-do=cancel]');await tap('#vinylLab [data-do=cancel]')
  await tap('#select');await p.reload();await p.waitForFunction(()=>window.__garageFrame?.n>1)
  assert.equal((await profile()).tunes[0].kit,kit);assert.equal((await profile()).best,4321)
  if(hasScale){
    await tap('#settings');await tap('#viewTab');await pickScale(100);await tap('#close')
    assert.deepEqual(await dimensions(),info.default,'100% did not restore original menu and render size')
  }
  console.log('Landscape garage journey:',JSON.stringify(info))
  assert.deepEqual(errors,[]);assert.deepEqual(issues,[])
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r))}
