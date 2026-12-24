// Build first; optional argument selects another built checkout for baseline A/B.
// Real landscape touches, production UI and rendered hero, not just saved settings.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const root=process.argv[2]?resolve(process.argv[2]):fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    if(!localStorage.getItem('highway.afterglow.v1')){
      const tunes=[];tunes[28]={kit:0,rim:0,coat:0xd19cc4}
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({variant:28,tunes,quickMode:'solo',quality:'eco',muted:true,
        smooth:true,garageBodyLooks:{28:[{id:'000000000000000000000001',name:'Old street',kit:85}]}}))
    }
    const scenes=[]
    window.__THREE_DEVTOOLS__=new EventTarget()
    window.__THREE_DEVTOOLS__.addEventListener('observe',({detail})=>{if(detail.isScene)scenes.push(detail)})
    window.readGarageHero=()=>{
      for(const scene of scenes){
        const car=scene.children.find(n=>n.visible&&n.userData.customize&&n.userData.paint?.getHex()===0xd19cc4)
        if(scene.visible&&car)return {angle:car.rotation.y,kit:car.userData.kit}
      }
    }
  })
  const p=await context.newPage(),errors=[];p.setDefaultTimeout(25000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  const el=id=>p.locator('#'+id),tap=id=>el(id).tap()
  // Wait beyond the idle menu cadence, then check the actual hero on two browser frames.
  async function pose(){
    await p.waitForTimeout(170)
    return p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(window.readGarageHero())))))
  }
  await p.goto(addr);await tap('openGarage');await tap('garageBody')
  const factory=await pose();assert.equal(factory.kit,0)
  const cdp=await context.newCDPSession(p)
  const start=await p.evaluate(()=>{
    for(let y=innerHeight*.45;y<innerHeight*.8;y+=8)for(let x=innerWidth*.62;x<innerWidth*.85;x+=8)
      if([0,24,48,72,96].every(dx=>document.elementFromPoint(x+dx,y)?.id==='garage'))return {x,y}
  })
  assert.ok(start,'No free strip of showroom for native orbit gesture')
  const finger=(type,dx)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:start.x+dx,y:start.y,id:1}]})
  async function orbit(steps){
    const before=(await pose()).angle
    await finger('touchStart',steps[0])
    try{for(const dx of steps.slice(1))await finger('touchMove',dx)}
    finally{await finger('touchEnd',steps.at(-1))}
    const after=(await pose()).angle
    assert.ok(Math.abs(after-before)>.6,'The touch must turn the rendered car')
    return after
  }
  const swipeRight=[0,24,48,72],swipeLeft=[72,48,24,0]
  const part=(group,choice)=>el('bodyParts').locator('[role=group][aria-label="'+group+'"] button[data-part="'+choice+'"]').tap()
  let chosen=factory.angle,checks=0
  async function at(label,angle,kit){
    const row=await pose()
    assert.ok(row&&Math.abs(row.angle-angle)<1e-5,label+': heading '+row?.angle+' expected '+angle)
    if(kit!=null)assert.equal(row.kit,kit,label)
    checks++
  }
  const same=(label,kit)=>at(label,chosen,kit)
  await part('Front',1);await at('First changed Front focuses without a prior drag',2.26,1)
  await tap('garageFinish');await at('Automatic inspection angle survives Finish',2.26,1)
  await tap('garageBody');await at('Returning to Body keeps that angle',2.26,1)
  chosen=await orbit(swipeLeft)
  await part('Front',1);await same('No-op in the current category',1)
  await part('Skirts',0);await same('No-op in another category does not focus or re-arm',1)
  await part('Front',2);await same('Same-category swap preserves the new manual orbit',2)

  await tap('garageTuning')
  await p.locator('#tunePanel [data-page=adjust]').tap()
  const range=el('tuneFine-balance'),value=await range.inputValue()
  await range.press('ArrowRight')
  assert.notEqual(await range.inputValue(),value,'The actual tuning range must change')
  await same('Tuning adjustment preserves orbit',2)
  await tap('garageBody')
  await part('Front',3);await same('Tuning does not re-arm the same body category',3)
  await part('Skirts',1);await at('First changed Skirts focuses once',1.105,7)
  chosen=await orbit(swipeRight)
  await part('Skirts',2);await same('Subsequent Skirts part preserves orbit',11)
  await part('Front',1);await at('Returning to a different changed category focuses again',2.26,9)
  chosen=await orbit(swipeLeft)
  await tap('bodySignature');await same('Whole signature',0x1f000)
  await tap('bodyStock');await same('Stock',0);await tap('bodyStock');await same('Restore',0x1f000)
  await tap('bodyLooksToggle');await el('bodyLookSelect').selectOption({label:'Old street'});await same('Preview',85)
  await tap('bodyLookApply');await same('Apply saved look',85)
  await tap('garageTuning');await same('Tuning',85);await tap('garageFinish');await same('Finish',85)
  await el('wheels').locator('button').nth(1).tap();await same('Wheel finish',85)
  await tap('garageBody');await same('Back to parts',85)
  await tap('garageVinyl');await p.locator('#vinylLab [data-do=cancel]').tap();await same('Exit vinyl',85)
  await tap('select');const menu=await pose();assert.ok(Math.abs(menu.angle-chosen)>.6,'Home must not inherit garage orbit')
  assert.deepEqual(errors,[]);console.log(JSON.stringify({factory:factory.angle,selected:chosen,retained:checks,home:menu.angle,errors}))
}finally{await browser?.close();await server.close()}
