import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

// Independent mobile sessions use the real Wi-Fi directory and data channel.
// Only the UI and read-only driving counters are used to coordinate the cars.
const url=process.argv[2]||'http://127.0.0.1:5183/'
const options=process.platform==='win32'?
  {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:
  {args:['--enable-unsafe-swiftshader']}
await mkdir('.local',{recursive:true})
const shot=(p,name)=>p.screenshot({path:'.local/ride-'+name+'.png',scale:'css'})
const browsers=[],issues=[]
const tap=(p,id)=>p.locator('#'+id).tap()
const report=p=>p.evaluate(()=>highwayReport())
const stage=(p,phase)=>p.waitForFunction(next=>highwayReport().phase===next,phase)
const arcade='[data-len="-2"]'
async function phone(name,width,height){
  const browser=await chromium.launch(options)
  browsers.push(browser)
  const p=await browser.newPage({viewport:{width,height},hasTouch:true,deviceScaleFactor:3})
  p.setDefaultTimeout(25000)
  p.on('pageerror',()=>issues.push(name+' page error'))
  p.on('console',m=>{if(m.type()==='error')issues.push(name+' console error')})
  try{await p.goto(url)}catch{throw new Error('Could not open Highway')}
  await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  if(name==='Vela'){
    await tap(p,'settings')
    await tap(p,'controlsTab')
    await tap(p,'controls [data-value=thumb]')
    await tap(p,'close')
  }
  await tap(p,'online')
  await stage(p,'room')
  await p.locator('#nick').fill(name)
  return p
}

try{
  const [host,guest]=await Promise.all([phone('Vela',896,414),phone('Riko',414,896)])
  const both=fn=>Promise.all([host,guest].map(p=>fn(p)))
  const stages=phase=>both(p=>stage(p,phase))
  await tap(host,'ruleToggle')
  await host.locator(arcade).tap()
  await tap(host,'lanHost')
  await guest.locator('#nearbyRooms button').filter({hasText:'Vela'}).filter({hasText:'Free Roam'}).tap()
  await host.locator('#lanRequest').filter({hasText:'Riko'}).waitFor({state:'visible'})
  await tap(host,'lanAccept')
  await both(p=>p.locator('#matchActions').waitFor({state:'visible'}))
  assert(await guest.locator('#ruleBox').evaluate(el=>el.inert))
  await tap(guest,'driverToggle')
  await guest.locator('[data-hero="1"]').tap()
  await tap(guest,'roomCar')
  await stage(guest,'garage')
  await tap(guest,'next')
  await tap(guest,'stripes')
  await tap(guest,'select')
  await stage(guest,'room')
  await host.locator('#opponent').filter({hasText:'Kaido'}).waitFor({state:'visible'})

  async function rule(id,label){
    const value=host.locator('#'+id+' b')
    await value.waitFor({state:'visible'})
    if(await value.textContent()!==label)await tap(host,id)
    await both(p=>p.waitForFunction(([id,label])=>
      document.querySelector('#'+id+' b').textContent===label,[id,label]))
  }
  async function start(traffic=false){
    await host.locator(arcade).tap()
    await both(p=>p.locator(arcade+'[aria-pressed=true]').waitFor({state:'visible'}))
    await rule('traffic',traffic?'On':'Off')
    await both(async p=>{
      assert.equal(await p.locator('#collisions').count(),0)
      assert.equal(await p.locator('#traffic').isDisabled(),p===guest)
    })
    await tap(guest,'readyRace')
    await host.locator('#readyRace:enabled').waitFor({state:'visible'})
    assert.equal(await host.locator('#readyRace').textContent(),'Start ride')
    if(traffic)await shot(host,'room')
    await tap(host,'readyRace')
    await stages('drive')
    await both(async p=>{
      await p.locator('#count').waitFor({state:'visible'})
      await p.locator('#count').waitFor({state:'hidden'})
      const state=await report(p)
      assert(state.arcade&&state.duel)
      assert.equal(state.collisions,true)
      assert.equal(state.trafficEnabled,traffic)
      assert.equal(state.speed,0)
      assert.equal(state.metres,0)
      assert.equal(state.contacts,0)
      assert.equal(state.x,p===host?-1.9:1.9)
      assert.equal(await p.locator('.duel-life:visible').count(),0)
    })
  }

  // Put the host in the guest's lane, well before the first ramp. Release
  // steering early to account for lateral momentum and brake to a full stop.
  async function park(){
    await host.keyboard.down('d')
    await host.keyboard.down('w')
    await host.waitForFunction(()=>highwayReport().x>.88)
    await host.keyboard.up('d')
    await Promise.all([
      host.waitForFunction(()=>highwayReport().metres>20),
      guest.waitForFunction(()=>highwayReport().remoteSpeed>2)
    ])
    await host.keyboard.up('w')
    await host.keyboard.down('s')
    await host.waitForFunction(()=>highwayReport().speed===0)
    await host.keyboard.up('s')
    const parked=await report(host)
    assert(Math.abs(parked.x-1.9)<1&&parked.metres<80)
    await guest.waitForFunction(({x,metres})=>{
      const g=highwayReport()
      return Math.abs(g.remote-metres)<.2&&Math.abs(g.remoteX-x)<.1&&g.remoteSpeed<.05
    },{x:parked.x,metres:parked.metres})
    const waiting=await report(guest)
    assert.equal(waiting.speed,0)
    assert.equal(waiting.metres,0)
    assert.equal(waiting.contacts,0)
    await guest.keyboard.down('w')
  }

  await start()
  await park()
  await tap(host,'pause')
  await guest.waitForFunction(()=>highwayReport().pausedDrivers===1)
  await guest.waitForFunction(()=>{
    const g=highwayReport()
    return Math.abs(g.x-g.remoteX)<1.1&&Math.abs(g.metres-g.remote)<3
  })
  await guest.waitForFunction(()=>highwayReport().metres>highwayReport().remote+7)
  await guest.keyboard.up('w')
  await host.waitForFunction(()=>highwayReport().remote>highwayReport().metres+5)
  await both(async p=>{
    const state=await report(p)
    assert.equal(state.phase,p===host?'pause':'drive')
    assert.equal(state.contacts,0)
    assert.equal(state.shield,0)
  })
  await tap(host,'resume')
  await tap(guest,'pause')
  await guest.waitForFunction(()=>highwayReport().ghostPause)
  await host.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().pausedDrivers===1)
  const frozen=await report(guest)
  await host.waitForFunction(t=>highwayReport().rideTime>t+.3,(await report(host)).rideTime)
  assert.equal((await report(guest)).metres,frozen.metres)
  await tap(guest,'home')
  await stages('room')
  console.log('Arcade LAN passed parking, ghost pass, ghost pause and lobby')

  await start()
  await park()
  await both(p=>p.waitForFunction(()=>highwayReport().contacts>0))
  await guest.keyboard.up('w')
  await both(async p=>{
    const state=await report(p)
    assert.equal(state.phase,'drive')
    assert(state.arcade&&state.duel&&state.collisions)
    assert.equal(await p.locator('.duel-life:visible').count(),0)
  })
  await tap(host,'pause')
  await guest.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().pausedDrivers===1)
  await tap(host,'home')
  await stages('room')
  console.log('Arcade LAN passed nonlethal contact on both screens')

  // Only the driver on the brakes should stop, even with live traffic.
  await start(true)
  await shot(host,'start')
  // Drive and brake with a single pointer on the thumb pad.
  await host.mouse.move(612,317)
  await host.mouse.down()
  await host.mouse.move(612,285)
  await guest.waitForFunction(()=>highwayReport().remote>150)
  await host.mouse.move(612,355)
  await host.waitForFunction(()=>highwayReport().speed===0)
  await host.mouse.up()
  assert((await report(host)).jumps>=1)
  await both(p=>p.locator('#rival[data-state=Parked]').waitFor({state:'visible'}))
  assert.match(await host.locator('#rival strong').textContent(),/m behind$/)
  assert.match(await guest.locator('#rival strong').textContent(),/m ahead$/)
  assert.equal((await report(guest)).metres,0)
  const parked=await report(host)
  await shot(guest,'gap')
  await guest.keyboard.down('w')
  await guest.waitForFunction(()=>highwayReport().metres>highwayReport().remote+20)
  await guest.keyboard.up('w')
  await host.locator('#rival strong').filter({hasText:'ahead'}).waitFor({state:'visible'})
  assert.equal((await report(host)).metres,parked.metres)
  await shot(host,'reunion')
  await tap(guest,'pause')
  await host.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().pausedDrivers===1)
  await tap(guest,'home')
  await stages('room')
  await tap(guest,'disconnect')
  await both(p=>p.locator('#lanPanel').waitFor({state:'visible'}))
  assert.deepEqual(issues,[])
  console.log('Arcade LAN passed parking in traffic, gap reversal, reunion and disconnect')
}finally{
  await Promise.all(browsers.map(b=>b.close()))
}
