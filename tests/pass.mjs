import { chromium,webkit } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { tougeCourse } from '../src/touge-track.js'

await mkdir('.local',{recursive:true})
const url=process.argv[2]||'http://127.0.0.1:5183/'
const engine=process.argv[3]||'chromium'
const browser=engine==='webkit'?await webkit.launch():await chromium.launch(process.platform==='win32'?
  {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:{args:['--enable-unsafe-swiftshader']})
const p=await browser.newPage({hasTouch:true,viewport:{width:896,height:414},deviceScaleFactor:1})
const errors=[]
p.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
p.on('console',m=>{if(/Shader Error|INVALID_OPERATION/.test(m.text()))errors.push(m.text())})
const tap=id=>p.locator('#'+id).tap()
const report=()=>p.evaluate(()=>highwayReport())
const shot=name=>p.screenshot({path:'.local/'+engine+'-pass-'+name+'.png'})
const load=()=>p.waitForFunction(()=>window.highwayReport?.().draws>0)
try{
  await p.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    // Drive the real game through a single pointer at a controlled render
    // cadence. No test hooks into the simulation or writes to saved state.
    const raf=window.requestAnimationFrame.bind(window)
    let stamp=-1,time=0
    addEventListener('pointerdown',e=>{window.finger=e.pointerId},true)
    window.requestAnimationFrame=fn=>raf(t=>{
      if(stamp!==t){
        time+=window.pilot?300:stamp<0?t:Math.min(t-stamp,100)
        stamp=t
        if(window.pilot)window.pilot()
      }
      fn(time)
    })
  })
  await p.goto(url)
  await load()
  await tap('settings')
  await tap('handlingMode [data-value="classic"]')
  await tap('close')
  await tap('events')
  await tap('explore')
  await tap('choosePass')
  await tap('passEvents [data-event="attack"]')
  await shot('menu')
  await tap('startPass')
  assert.equal((await report()).world,'Midnight Touge')
  assert.equal((await report()).speed,0)
  await shot('gate')
  await p.mouse.move(441,258)
  await p.mouse.down()
  await p.evaluate(k=>{
    window.pilot=()=>{
      const v=highwayReport()
      if(v.phase!=='drive'){window.pilot=null;return}
      const {speed,x,metres,physics:d}=v
      const turn=k[Math.min(k.length-1,Math.floor(metres+5))]*speed*speed-.92*x-2.9*speed*Math.tan(d.heading)
      const angle=turn*2.68/Math.max(100,speed**2)
      const scale=.86*(1-.91*speed**2/(135+speed**2))
      const steering=(angle+(d.slip+.13*d.yawRate)*.65)/(.5934*scale)
      const gas=Math.min(.93,Math.max(0,.13+.5*(15-speed)))
      const brake=Math.min(.5,Math.max(0,.3*(speed-15.25)))
      const axis=(value,pow)=>Math.abs(value)<.02?0:Math.sign(value)*(.048+.952*Math.min(1,Math.abs(value)**pow))
      const e=new PointerEvent('pointermove',{pointerId:window.finger,buttons:1,bubbles:true,
        clientX:441+62.4*axis(steering,1/1.3),clientY:258-55.2*axis(gas-brake,1)})
      document.getElementById('hud').dispatchEvent(e)
    }
  },Array.from({length:2401},(_,i)=>tougeCourse(1).curvature(i)))
  await p.waitForFunction(()=>highwayReport().metres>635,undefined,{timeout:60000})
  await shot('bridge')
  await p.waitForFunction(()=>highwayReport().metres>975,undefined,{timeout:30000})
  await shot('tunnel')
  await p.waitForFunction(()=>highwayReport().phase==='passResult',undefined,{timeout:60000})
  await p.mouse.up()
  const finish=await report()
  await shot('complete')
  assert.equal(finish.hits,0)
  assert(finish.course.finished)
  await p.waitForFunction(()=>document.querySelector('#passBest').textContent.includes('Ghost saved'))
  await tap('passRetry')
  assert.equal((await report()).ghost,true)
  await tap('pause')
  await tap('home')
  await tap('passDirection [data-side="-1"]')
  await tap('passEvents [data-event="slide"]')
  await tap('startPass')
  await tap('switchView')
  await p.keyboard.down('w')
  await p.waitForFunction(()=>highwayReport().metres>14)
  await p.keyboard.up('w')
  const uphill=await report()
  assert.equal(uphill.course.direction,-1)
  assert.equal(uphill.ghost,false)
  assert(uphill.course.grade>0)
  await shot('cockpit')
  await tap('pause')
  await tap('home')
  await tap('leavePass')
  await tap('drift')
  assert.equal((await report()).course,null)
  assert.equal((await report()).handling,'classic')
  assert.deepEqual(errors,[])
  console.log(engine,'Time Attack, verified ghost, uphill cockpit and original Drift passed',finish.metres,finish.hits,finish.ticks)
}catch(e){
  await shot('failed')
  console.error(await p.evaluate(()=>{const v=window.highwayReport?.();return [v?.phase,v?.course,v?.metres,v?.speed,v?.hits,v?.interruptions]}))
  throw e
}finally{await browser.close()}
