// npm run build && node tests/city-relic-upgrade.mjs
// Upgrading an existing profile, not a physical phone test. Block all
// off-origin requests: this check must not submit scores or diagnostics.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {preview} from 'vite'
import {installConnectedFrameClock} from './connected-frame-clock.js'

const server=await preview({base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const context=await browser.newContext({viewport:{width:960,height:540},serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(installConnectedFrameClock)
  await context.addInitScript(()=>{
    // Observe the actual application write, after delegating to the real
    // storage. Never seed the new ledger, move the car, or award a relic.
    window.pickupWitness=null
    const store=Storage.prototype.setItem
    Storage.prototype.setItem=function(key,value){
      const result=store.call(this,key,value)
      if(key==='highway.reflex.r2'&&typeof value==='string'&&value[60]==='1'&&!pickupWitness){
        try{
          const r=window.highwayReport()
          window.pickupWitness={phase:r.phase,x:r.city?.x,z:r.city?.z,y:r.city?.y,v:r.speed,ticks:r.ticks,
            interruptions:r.interruptions,throttle:r.physics?.throttle,brake:r.physics?.brake,
            hits:r.hits,warps:r.warps,ledger:this.getItem(key)}
        }catch(error){window.pickupWitness={error:String(error)}}
      }
      return result
    }
    if(localStorage.getItem('highway.reflex.r1')===null){
      localStorage.setItem('highway.reflex.r1','10'.repeat(25))
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
        cityPark:{x:7,z:-141,altitude:0,azimuth:0,spot:'orbital',ridge:0,climb:0}}))
    }
  })
  const page=await context.newPage()
  page.setDefaultTimeout(45000)
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto(addr)
  const ready=()=>page.waitForFunction(()=>window.highwayReport?.().draws>0,null,{timeout:60000})
  const read=()=>page.locator('#explorer span:first-child b').innerText()
  await ready()
  await page.locator('#partyInvite').click()
  assert.equal(await read(),'25 / 70')
  assert.equal(await page.evaluate(()=>localStorage.getItem('highway.reflex.r2')),null)
  await page.locator('#driverClose').click()
  await page.locator('#city').click()
  await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  await page.waitForFunction(()=>document.querySelector('#relicCount').textContent.includes('45 left'))
  const sample=()=>page.evaluate(()=>{
    const r=highwayReport()
    return {phase:r.phase,x:r.city?.x,z:r.city?.z,v:r.speed,ticks:r.ticks,interruptions:r.interruptions,
      hits:r.hits,warps:r.warps,throttle:r.physics?.throttle,brake:r.physics?.brake,
      fps:r.fps,callbackFps:r.callbackFps,focus:document.hasFocus(),hidden:document.hidden,
      ledger:localStorage.getItem('highway.reflex.r2'),pickup:window.pickupWitness}
  })
  // This is a finite collection/storage fixture, not a graphics benchmark.
  // A slow software GPU can provide <2 callbacks/s; the real game's >500ms
  // interruption guard then steps only one tick per callback. Feed a valid
  // bounded 100ms timestamp interval for this one drive (12 physics ticks)
  // while all original rAF callbacks, keyboard input, collisions and GL
  // submissions still run. Keep the existing 30s wall timeout.
  await page.evaluate(()=>connectedFrameClock.fixed(true,100))
  const initial=await sample()
  assert.equal(initial.phase,'drive');assert.equal(initial.x,7);assert.equal(initial.z,-141)
  assert.equal(initial.v,0);assert.equal(initial.ledger,null)
  await page.keyboard.down('ArrowUp')
  try{
    await page.waitForFunction(()=>localStorage.getItem('highway.reflex.r2')?.[60]==='1',null,{timeout:30000})
  }catch(error){console.error(JSON.stringify({initial,boundary:await sample()}));throw error}
  finally{
    await page.keyboard.up('ArrowUp')
    await page.evaluate(()=>connectedFrameClock.fixed(false))
  }
  const picked=await page.evaluate(()=>window.pickupWitness)
  const expected='10'.repeat(25)+'0'.repeat(10)+'1'+'0'.repeat(9)
  assert(picked&&!picked.error,JSON.stringify(picked))
  assert.equal(picked.phase,'drive');assert.equal(picked.ledger,expected)
  assert.equal(picked.warps,initial.warps);assert.equal(picked.hits,initial.hits)
  assert.equal(picked.interruptions,initial.interruptions)
  assert(picked.ticks-initial.ticks>=200&&picked.ticks-initial.ticks<=400,JSON.stringify(picked))
  assert(Math.abs(picked.x-7)<.1&&picked.z<=-158.6&&picked.z>=-165&&picked.v>8&&picked.throttle>.9&&!picked.brake,JSON.stringify(picked))
  console.log(JSON.stringify({fixtureClockMs:100,initial,picked}))
  await page.waitForFunction(()=>document.querySelector('#relicCount').textContent.includes('44 left'))
  await page.reload();await ready()
  await page.locator('#partyInvite').click()
  assert.equal(await read(),'26 / 70')
  assert.equal(await page.evaluate(()=>localStorage.getItem('highway.reflex.r1')),'10'.repeat(25))
  assert.equal(await page.evaluate(()=>localStorage.getItem('highway.reflex.r2')),expected)
  assert.deepEqual(errors,[])
  console.log('Lobby 25/70 → Solo City 45 left → drive and collect → 44 left → reload Lobby 26/70; original 50-bit save intact.')
}finally{
  await browser?.close()
  await new Promise(resolve=>server.httpServer.close(resolve))
}
