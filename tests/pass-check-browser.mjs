// Port the shipping touch chooser and result controller into a tiny DOM so
// graphics-driver load cannot hide a synchronous input replay. For a control:
// CHROMIUM_EXECUTABLE=... node tests/pass-check-browser.mjs ../old --baseline
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import {Drift} from '../src/drift.js'
import {followRoad} from './pilot.js'
import {startPass,activatePass,stepPass,passCommand,encodePass,formatTime} from '../src/touge-run.js'
const root=resolve(process.argv[2]||'.'),baseline=process.argv.includes('--baseline')
const g=new Drift(668,0)
startPass(g,'attack',1)
activatePass(g,{throttle:1})
while(!g.pass.finished){
  assert(g.pass.ticks<24000)
  g.step(1/120,passCommand(g,followRoad(g,g.course.curvature,15)))
  stepPass(g)
}
const tape=encodePass(g)
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false},
  plugins:[{name:'pass-controls-fixture',configureServer(s){s.middlewares.use((req,res,next)=>{
    if(req.url!=='/fixture')return next()
    res.setHeader('content-type','text/html')
    res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><div id="veil"></div><div id="hud"></div><div id="academyMenu"><div class="heading"><b id="academyClose"></b></div></div><div id="angleMeter"><i></i></div>')
  })}}]})
await server.listen()
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-dev-shm-usage']})
  const page=await browser.newPage({...devices['iPhone 13'],isMobile:true,hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
  await page.goto(new URL('/fixture',server.resolvedUrls.local[0]).href)
  const open=await page.evaluate(async tape=>{
    const [{installTouge},lib,{Drift}]=await Promise.all(['/src/touge-ui.js','/src/touge-run.js','/src/drift.js'].map(u=>import(u)))
    const key=lib.tougeKey('attack',1,0),saved={variant:0,tunes:[{paint:1}],handling:'sport'}
    const finished=new Drift(668,0),packet=lib.decodePass(tape,1)
    lib.startPass(finished,'attack',1);lib.activatePass(finished,{throttle:1})
    for(let i=0;i<packet.ticks;i++){
      const bytes=packet.bytes,j=i*5
      const input={steer:(bytes[j]-127)/127,throttle:bytes[j+1]/255,brake:bytes[j+2]/255,handbrake:bytes[j+3]/255,nitro:!!bytes[j+4]}
      finished.step(1/120,lib.passCommand(finished,input));lib.stepPass(finished)
    }
    const driver={saved,key,finished,lib,steps:0}
    globalThis.fixture=driver
    const step=Drift.prototype.step
    Drift.prototype.step=function(...args){driver.steps++;return step.apply(this,args)}
    driver.ui=installTouge(saved,{launch(event,side,json){
      const car=new Drift(668,0);lib.startPass(car,event,side,{},json)
      driver.launch={side,ghost:!!car.ghost};driver.ui.show('drive',car)
    },menu(){driver.ui.show('touge',new Drift(668,0))}})
    localStorage.setItem(key,tape)
    document.querySelector('[data-event=attack]').click()
    const before=performance.now()
    driver.ui.show('touge',new Drift(668,0))
    return {duration:performance.now()-before,steps:driver.steps,label:document.querySelector('[data-event=attack] strong').textContent}
  },tape)
  const ready=()=>page.waitForFunction(()=>!document.getElementById('startPass').disabled&&
    /^\d:/.test(document.querySelector('[data-event=attack] strong').textContent))
  if(!baseline){
    assert.equal(open.steps,0);assert.equal(open.label,'Checking…')
    const canceled=await page.evaluate(async()=>{
      document.querySelector('[data-side="-1"]').click()
      const at=fixture.steps
      await new Promise(r=>setTimeout(r,40))
      return [fixture.steps-at,document.querySelector('[data-event=attack] strong').textContent]
    })
    assert.deepEqual(canceled,[0,'—'])
    await page.evaluate(()=>document.querySelector('[data-side="1"]').click())
  }else assert.equal(open.steps,g.pass.ticks)
  await ready()
  await page.evaluate(()=>document.getElementById('startPass').click())
  assert.deepEqual(await page.evaluate(()=>fixture.launch),{side:1,ghost:true})
  const finish=await page.evaluate(()=>{
    const f=fixture
    f.steps=0
    const before=performance.now()
    f.ui.show('passResult',f.finished)
    return {duration:performance.now()-before,steps:f.steps,label:document.getElementById('passBest').textContent}
  })
  if(!baseline){assert.equal(finish.steps,0);assert.equal(finish.label,'Checking run…')}
  else assert.equal(finish.steps,g.pass.ticks)
  await page.waitForFunction(()=>document.getElementById('passBest').textContent.includes('Ghost saved')&&!document.getElementById('passRetry').disabled)
  const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem(fixture.key)))
  assert.equal(stored.profile.paint,1);assert.equal(stored.ticks,g.pass.ticks)
  await page.evaluate(()=>document.getElementById('passRetry').click())
  assert.deepEqual(await page.evaluate(()=>fixture.launch),{side:1,ghost:true})
  if(!baseline){
    // Leave before the first verification task: saving a real finish on
    // pagehide must not wait for a timer the OS can decide not to run.
    const receipt=await page.evaluate(()=>{
      const f=fixture
      f.saved.tunes[0].paint=2
      f.finished.pass={...f.finished.pass}
      f.ui.show('passResult',f.finished)
      window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))
      window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
      return [document.getElementById('passBest').textContent,JSON.parse(localStorage.getItem(f.key)).profile.paint]
    })
    assert.deepEqual(receipt,['New best  ·  Ghost saved',2])
    const newer=await page.evaluate(async()=>{
      const f=fixture,key=f.key
      f.saved.tunes[0].paint=3;f.finished.pass={...f.finished.pass}
      f.ui.show('passResult',f.finished)
      const other=JSON.stringify({...JSON.parse(localStorage.getItem(key)),other:true})
      localStorage.setItem(key,other)
      await new Promise(resolve=>{
        const el=document.getElementById('passBest')
        const observer=new MutationObserver(()=>{observer.disconnect();resolve()})
        observer.observe(el,{childList:true})
      })
      return [localStorage.getItem(key)===other,document.getElementById('passBest').textContent]
    })
    assert.deepEqual(newer,[true,'Best changed in another tab'])
    const repeated=await page.evaluate(()=>{
      const f=fixture,stored=localStorage.getItem(f.key)
      const base=JSON.parse(stored)
      f.finished.pass={...f.finished.pass,target:{ticks:base.ticks,expectedHits:base.hits}}
      f.ui.show('passResult',f.finished);window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))
      const equal=[document.getElementById('passBest').textContent,localStorage.getItem(f.key)===stored]
      window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
      f.finished.pass={...f.finished.pass,target:null};f.finished.hits++
      f.ui.show('passResult',f.finished);window.dispatchEvent(new PageTransitionEvent('pagehide'))
      return [equal,document.getElementById('passBest').textContent,localStorage.getItem(f.key)===stored]
    })
    assert.deepEqual(repeated,[['Best  ·  '+formatTime(g.pass.ticks+240*g.hits),true],'Could not verify this run',true])

  }
  if(!baseline){
    // Fresh document and real saved inputs. Drain only the verifier's zero-delay
    // tasks explicitly: even callbacks delivered late by a browser must be inert.
    await page.reload()
    const life=await page.evaluate(async tape=>{
      const [{installTouge},{tougeKey},{Drift}]=await Promise.all(
        ['/src/touge-ui.js','/src/touge-run.js','/src/drift.js'].map(u=>import(u)))
      const key=tougeKey('attack',1,0),saved={variant:0,tunes:[{}],handling:'sport'}
      const ui=installTouge(saved,{}),g=new Drift(668,0),tasks=[]
      const native=window.setTimeout,step=Drift.prototype.step
      let steps=0,hidden=false
      Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden})
      const visibility=value=>{
        hidden=value
        document.dispatchEvent(new Event('visibilitychange'))
      }
      const transition=(type,persisted)=>window.dispatchEvent(new PageTransitionEvent(type,{persisted}))
      const drain=async(limit=2500)=>{
        for(let i=0;tasks.length&&i<limit;i++){
          tasks.shift()()
          await Promise.resolve()
        }
        await Promise.resolve()
      }
      window.setTimeout=(fn,ms,...a)=>ms===0?(tasks.push(()=>fn(...a)),0):native(fn,ms,...a)
      Drift.prototype.step=function(...args){steps++;return step.apply(this,args)}
      try{
        localStorage.setItem(key,tape)
        ui.show('touge',g)
        await drain(1)
        const partial=steps
        transition('pagehide',true)
        visibility(true)
        await drain()
        const hiddenSteps=steps-partial
        visibility(false) // visible before restoration must not restart the check
        await drain()
        const beforeRestore=steps-partial-hiddenSteps
        transition('pageshow',true)
        await drain()
        const afterRestore=steps-partial-hiddenSteps-beforeRestore
        const title=document.querySelector('[data-event=attack] strong').textContent
        // New immutable input defeats the successful-read cache each time.
        localStorage.setItem(key,tape+' ')
        transition('pagehide',true)
        visibility(true)
        transition('pageshow',true) // opposite ordering: still hidden
        const prior=steps
        await drain()
        const earlyRestore=steps-prior
        visibility(false)
        await drain()
        const afterVisible=steps-prior-earlyRestore
        localStorage.setItem(key,tape+'  ')
        transition('pagehide',false)
        visibility(true);visibility(false)
        transition('pageshow',false);transition('pageshow',true)
        const terminalStart=steps
        await drain()
        return {partial,hiddenSteps,beforeRestore,afterRestore,title,earlyRestore,afterVisible,terminal:steps-terminalStart}
      }finally{Drift.prototype.step=step;window.setTimeout=native;delete document.hidden}
    },tape)
    console.log(JSON.stringify({chooserLifecycle:life}))
    assert(life.partial>0&&life.partial<g.pass.ticks)
    assert.equal(life.hiddenSteps,0)
    assert.equal(life.beforeRestore,0)
    assert.equal(life.afterRestore,g.pass.ticks)
    assert.match(life.title,/^\d:/)
    assert.equal(life.earlyRestore,0)
    assert.equal(life.afterVisible,g.pass.ticks)
    assert.equal(life.terminal,0)
  }
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({baseline,cpuThrottle:4,ticks:g.pass.ticks,open,finish,errors}))
}finally{await browser?.close();await server.close()}
