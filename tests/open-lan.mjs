import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import { courseLength } from '../src/drift-track.js'

// Two independent profiles, real LAN discovery and a real data channel.
// Pass --lap to keep Free Drift running through the usual duel finish.
const url=process.argv.slice(2).find(arg=>!arg.startsWith('--'))||'http://127.0.0.1:5183/'
const fullLap=process.argv.includes('--lap')
const options=process.platform==='win32'?
  {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:
  {args:['--enable-unsafe-swiftshader']}
await mkdir('.local',{recursive:true})
const browsers=[],pages=[],issues=[]
const tag=randomBytes(3).toString('hex')
const hostName='Nori'+tag,guestName='Yuki'+tag
const tap=(p,id)=>p.locator('#'+id).tap()
const visible=(p,selector)=>p.locator(selector).waitFor({state:'visible'})
const stage=(p,phase)=>p.waitForFunction(next=>highwayReport().phase===next,phase)
const report=p=>p.evaluate(()=>highwayReport())
const shot=(p,name)=>p.screenshot({path:'.local/open-lan-'+name+'.png',scale:'css'})

async function phone(name,width,height){
  const browser=await chromium.launch(options)
  browsers.push(browser)
  const p=await browser.newPage({viewport:{width,height},hasTouch:true,deviceScaleFactor:1})
  pages.push(p)
  p.setDefaultTimeout(45000)
  p.on('pageerror',error=>{
    if(!issues.length)console.error(error.stack)
    if(issues.length<3)issues.push(name+' page error '+error.message)
  })
  p.on('console',m=>{if(m.type()==='error')issues.push(name+' console error')})
  await p.goto(url)
  await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  await tap(p,'online')
  await stage(p,'room')
  await p.locator('#nick').fill(name)
  return p
}

try{
  const host=await phone(hostName,896,414)
  const guest=await phone(guestName,414,896)
  const both=fn=>Promise.all([host,guest].map(p=>fn(p)))
  const stages=phase=>both(p=>stage(p,phase))
  async function join(mode){
    const drift=mode==='Free Drift'
    await tap(guest,'lanRefresh')
    const room=guest.locator('#nearbyRooms button').filter({hasText:hostName}).filter({hasText:mode})
    await room.waitFor({state:'visible'})
    const before=await report(host)
    assert.equal(before.phase,'drive')
    assert.equal(before.openLAN,true)
    await room.tap()
    // Open rides let a guest join in place. No acceptance or ready step.
    await both(p=>p.waitForFunction(nick=>{
      const s=highwayReport()
      return s.phase==='drive'&&s.openLAN===true&&s.duel===true&&s.drivers===2&&s.peer===nick&&s.remote>0
    },p===host?guestName:hostName))
    const [a,b]=await both(report)
    assert(a.metres>=before.metres,'Host restarted when a guest joined')
    for(const state of [a,b])assert.equal(state.drift,drift)
    if(!drift){
      assert(a.arcade&&b.arcade)
      assert(Math.abs(a.metres-b.metres)<65,'Guest joined too far from the host')
      assert(Math.abs(b.remote-a.metres)<35,'Guest did not receive the current host pose')
      assert(Math.abs(a.remote-b.metres)<35,'Host did not receive the current guest pose')
    }
  }
  async function disconnect(){
    await tap(host,'disconnect')
    await both(p=>visible(p,'#lanPanel'))
  }

  await tap(host,'ruleToggle')
  await tap(host,'format [data-len="-2"]')
  await tap(host,'startOpen')
  await stage(host,'drive')
  await host.keyboard.down('w')
  try{await host.waitForFunction(()=>highwayReport().metres>75)}
  finally{await host.keyboard.up('w')}
  await join('Free Roam')
  await shot(host,'rolling')
  const where=(await report(host)).metres
  await tap(guest,'rideSocial')
  await tap(guest,'rideLeave')
  await stage(guest,'room')
  await host.waitForFunction(()=>highwayReport().drivers===1&&highwayReport().openLAN)
  assert((await report(host)).metres>=where)
  await join('Free Roam')
  console.log('The vacant seat reopened while the host kept driving')
  console.log('Guest joined a moving Free Roam session without restarting the host')

  await both(p=>tap(p,'rideSocial'))
  await both(p=>visible(p,'#ridePanel'))
  await host.locator('#ridePanel').getByText('+ Add friend',{exact:true}).tap()
  await guest.locator('#ridePanel').getByText('Accept friend',{exact:true}).tap()
  await both(p=>visible(p,'#rideMessage'))
  async function message(sender,receiver,text){
    await sender.locator('#rideMessage').fill(text)
    await tap(sender,'rideSend')
    await receiver.locator('#rideLog li').filter({hasText:text}).waitFor({state:'visible'})
  }
  await message(host,guest,'Ready for a sprint?')
  await message(guest,host,'Meet you at the line!')
  await shot(guest,'friends')
  await host.locator('#rideDuels button[data-length="1000"]').tap()
  await tap(guest,'rideAccept')
  await stages('room')
  await both(p=>visible(p,'#format [data-len="1000"][aria-pressed=true]'))
  await tap(guest,'readyRace')
  await visible(host,'#readyRace:enabled')
  await tap(host,'readyRace')
  await stages('drive')
  await both(p=>p.waitForFunction(()=>{
    const s=highwayReport()
    return s.phase==='drive'&&s.duel&&s.openLAN===false&&s.drivers===2&&!s.arcade&&!s.drift&&s.metres>5&&s.remote>0
  }))
  await tap(host,'pause')
  await stage(host,'pause')
  await guest.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().pausedDrivers===1)
  await tap(host,'home')
  await stages('room')
  await disconnect()
  console.log('Friendship, two-way messages, accepted 1 km challenge and normal duel passed')

  if(!await host.locator('#ruleBox').isVisible())await tap(host,'ruleToggle')
  await tap(host,'format [data-len="-1"]')
  await tap(host,'startOpen')
  await stage(host,'drive')
  await join('Free Drift')
  await both(p=>p.waitForFunction(distance=>{
    const s=highwayReport()
    return s.phase==='drive'&&s.openLAN&&s.drift&&s.duel&&s.drivers===2&&s.metres>distance&&s.remote>distance
  },fullLap?courseLength+15:25,{timeout:fullLap?300000:45000}))
  await shot(guest,'drift')
  await tap(host,'rideSocial')
  await tap(host,'rideLobby')
  await stages('room')
  await both(p=>visible(p,'#matchActions'))
  await disconnect()
  assert.deepEqual(issues,[])
  console.log('Free Drift, shared return to lobby and disconnect passed',fullLap?'after a full lap':'')
}catch(error){
  await Promise.all(pages.map((p,i)=>shot(p,'failure'+i).catch(()=>{})))
  if(issues.length)console.error(issues)
  throw error
}finally{
  await Promise.all(browsers.map(b=>b.close()))
}
