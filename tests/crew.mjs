import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

import { localDirectory } from './local-directory.js'

// The optional local directory replaces public signalling only.
const attach=process.argv.includes('--local')?localDirectory():null
const url=process.argv.slice(2).find(a=>!a.startsWith('--'))??'http://127.0.0.1:5183/'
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
  const p=await browser.newPage({viewport:{width,height},hasTouch:true,deviceScaleFactor:1})
  if(attach)await attach(p)
  p.setDefaultTimeout(45000)
  p.on('pageerror',()=>issues.push(name+' page error'))
  p.on('console',m=>{if(m.type()==='error')issues.push(name+' console error')})
  try{await p.goto(url)}catch{throw new Error('Could not open Highway')}
  await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  await tap(p,'online')
  await stage(p,'room')
  await p.locator('#nick').fill(name)
  return p
}

const names=['Nori','Hana','Vega','Rain']
const pages=[]
const all=fn=>Promise.all(pages.map(fn))
const visible=(p,selector)=>p.locator(selector).waitFor({state:'visible'})
try{
  const host=await phone(names[0],896,414)
  pages.push(host)
  await tap(host,'ruleToggle')
  await host.locator(arcade).tap()
  assert.equal(await host.locator('#collisions').count(),0)
  await tap(host,'lanHost')
  for(let i=1;i<=3;i++){
    const p=await phone(names[i],i===2?414:896,i===2?896:414)
    pages.push(p)
    await tap(p,'driverToggle')
    await tap(p,'roomCar')
    for(let n=0;n<i;n++)await tap(p,'prev')
    await shot(p,'car'+i)
    await tap(p,'select')
    await tap(p,'lanRefresh')
    await visible(p,'#lanRefresh.refreshing')
    await p.locator('#nearbyRooms button').filter({hasText:'Nori'}).tap()
    await host.locator(i>1?'#extraJoin':'#lanRequest').filter({hasText:names[i]}).waitFor({state:'visible'})
    await tap(host,i>1?'acceptGuest':'lanAccept')
    await visible(p,'#matchActions')
    await all(p=>p.waitForFunction(i=>document.querySelector('#readyState').textContent==='Ready 0/'+i,i))
    console.log('Joined',i+1)
  }
  await all(async(p,i)=>{if(i)await tap(p,'readyRace')})
  await all(p=>p.locator('#readyState').filter({hasText:'3/3'}).waitFor({state:'visible'}))
  await shot(host,'ready')
  await tap(host,'readyRace')
  await all(p=>stage(p,'drive'))
  await all(p=>p.waitForFunction(()=>highwayReport().drivers===4&&document.querySelector('#count').hidden))
  await all(async(p,i)=>{
    const state=await report(p)
    assert.equal(state.x,[-1.9,1.9,-5.7,5.7][i])
    assert.equal(await p.locator('#roster .roster-row:visible').count(),4)
  })
  await shot(host,'grid')
  await tap(host,'meet')
  await tap(host,'meetNext')
  await shot(host,'meet')
  await tap(host,'meetAngle')
  await shot(host,'group')
  await tap(host,'meetHorn')
  await tap(host,'meetRoll')
  await all(p=>p.waitForFunction(()=>highwayReport().convoyAt>0))
  await pages[2].keyboard.down('w')
  await visible(host,'#warp')
  await pages[2].keyboard.up('w')
  await pages[2].keyboard.down('s')
  await pages[2].waitForFunction(()=>highwayReport().speed===0)
  await pages[2].keyboard.up('s')
  await tap(pages[2],'rear')
  await pages[2].waitForFunction(()=>highwayReport().lookBack)
  await shot(pages[2],'rear')
  await tap(pages[2],'rear')
  await pages[2].waitForFunction(()=>!highwayReport().lookBack)
  await shot(host,'catch')
  await tap(host,'warp')
  await host.waitForFunction(()=>highwayReport().warps===1)
  const caught=await report(host)
  assert(caught.skipped>120&&caught.speed===0&&caught.score===0)
  await all(async(p,i)=>{if(i)await p.waitForFunction(()=>highwayReport().remote>120)})
  await shot(host,'together')
  await tap(pages[1],'warp')
  await pages[1].waitForFunction(()=>highwayReport().warps===1)
  assert.equal((await report(pages[1])).score,0)
  await tap(pages[3],'pause')
  await stage(pages[3],'pause')
  await all(async(p,i)=>{if(i!==3)await p.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().pausedDrivers===1)})
  const parked=await report(pages[3])
  assert(parked.ghostPause)
  await host.waitForFunction(t=>highwayReport().rideTime>t+.5,(await report(host)).rideTime)
  assert.equal((await report(pages[3])).metres,parked.metres)
  await tap(host,'pause')
  await pages[2].waitForFunction(()=>highwayReport().pausedDrivers===2)
  await tap(pages[3],'resume')
  await pages[1].waitForFunction(()=>highwayReport().pausedDrivers===1)
  await stage(host,'pause')
  await tap(host,'home')
  await all(p=>stage(p,'room'))
  await tap(pages[1],'disconnect')
  await host.locator('#readyState').filter({hasText:'0/2'}).waitFor({state:'visible'})
  await tap(host,'disconnect')
  await all(p=>visible(p,'#lanPanel'))
  assert.deepEqual(issues,[])
  console.log('Four drivers, manual refresh, all ready, rear camera, catch up, relays, independent ghost pause and departure passed')
}catch(e){
  await all(async(p,i)=>{await shot(p,'failure'+i).catch(()=>{})})
  console.log(issues)
  throw e
}finally{await Promise.all(browsers.map(b=>b.close()))}
