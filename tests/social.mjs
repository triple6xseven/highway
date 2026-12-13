import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

// Independent browser profiles. Run without other Highway sessions on the
// same gateway so the "1 online" count is deterministic.
const url=process.argv[2]||'http://127.0.0.1:5183/'
const options=process.platform==='win32'?
  {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:
  {args:['--enable-unsafe-swiftshader']}
await mkdir('.local',{recursive:true})
const browsers=[],issues=[]
const shot=(p,name)=>p.screenshot({path:'.local/social-'+name+'.png',scale:'css'})
const tap=(p,id)=>p.locator('#'+id).tap()
const button=(p,label)=>p.getByText(label,{exact:true})
const visible=(p,selector)=>p.locator(selector).waitFor({state:'visible'})
const loaded=p=>p.waitForFunction(()=>window.highwayReport?.().draws>0)
const phase=(p,value)=>p.waitForFunction(v=>highwayReport().phase===v,value,{timeout:85000})
const oneOnline=(p,id)=>p.locator('#'+id).filter({hasText:'1 online'}).waitFor({state:'visible'})
const score=(p,value)=>p.locator('#statsToggle').filter({hasText:value+' MMR'}).waitFor({state:'visible'})
async function phone(name,width,height){
  const b=await chromium.launch(options)
  browsers.push(b)
  const p=await b.newPage({viewport:{width,height},hasTouch:true,deviceScaleFactor:2})
  p.setDefaultTimeout(40000)
  p.on('pageerror',()=>issues.push(name+' page error'))
  p.on('console',m=>{if(m.type()==='error')issues.push(name+' console error')})
  await p.goto(url)
  await loaded(p)
  await tap(p,'online')
  await p.locator('#nick').fill(name)
  return p
}

try{
  const a=await phone('Nimble',896,414)
  await tap(a,'ghostOpen')
  await tap(a,'ghostGo')
  await a.waitForFunction(()=>highwayReport().trial)
  assert.equal(await a.locator('#ghostHud b').textContent(),'0:00.000')
  await a.keyboard.down('Shift')
  await phase(a,'results')
  await a.keyboard.up('Shift')
  assert.equal(await a.locator('#resultsTitle').textContent(),'Personal best')
  const time=await a.locator('#standings .you b').textContent()
  await tap(a,'back')
  await phase(a,'room')
  await score(a,1000)
  console.log('Recorded a personal ghost with unchanged rating')

  const b=await phone('Breeze',414,896)
  const both=fn=>Promise.all([a,b].map(p=>fn(p)))
  async function reload(){
    await both(async p=>{
      await p.reload()
      await loaded(p)
      await oneOnline(p,'menuOnline')
      await shot(p,p===a?'menu':'portrait')
      await tap(p,'online')
      await oneOnline(p,'lanOnline')
    })
  }
  async function approve(host,nick){
    await host.locator('#lanRequest').filter({hasText:nick}).waitFor({state:'visible'})
    await tap(host,'lanAccept')
    await both(p=>visible(p,'#matchActions'))
  }
  async function invite(){
    await both(p=>button(p,'Invite').waitFor({state:'visible'}))
    await button(b,'Invite').tap()
    await button(a,'Accept invite').tap()
    await approve(b,'Nimble')
    await both(p=>button(p,'✓ Friends').waitFor({state:'visible'}))
  }
  async function leave(){
    await tap(a,'disconnect')
    await both(p=>visible(p,'#lanPanel'))
  }
  await both(p=>oneOnline(p,'lanOnline'))
  await tap(a,'lanHost')
  await tap(b,'lanRefresh')
  await b.locator('#nearbyRooms button').filter({hasText:'Nimble'}).tap()
  await approve(a,'Breeze')
  await button(a,'+ Add friend').tap()
  await button(b,'Accept friend').tap()
  await both(p=>button(p,'✓ Friends').waitFor({state:'visible'}))
  await leave()
  await reload()

  // The receiving phone can replay the shared best after the room is gone.
  await tap(b,'ghostOpen')
  const first=b.locator('#ghostRows button').first()
  assert.equal(await first.locator('span').textContent(),'Nimble')
  assert.equal(await first.locator('strong').textContent(),time)
  assert.equal(await first.getAttribute('aria-pressed'),'true')
  await shot(b,'leaderboard')
  await tap(b,'ghostGo')
  await b.waitForFunction(()=>highwayReport().trial&&highwayReport().ghost)
  await b.keyboard.down('w')
  await b.waitForFunction(()=>highwayReport().metres>20)
  await b.keyboard.up('w')
  await b.locator('#ghostHud span').filter({hasText:'behind'}).waitFor({state:'visible'})
  await shot(b,'replay')
  await tap(b,'pause')
  await tap(b,'home')
  await phase(b,'room')
  await score(b,1000)
  console.log('Verified presence, friendship and replay on the other phone after reload')

  await invite()
  await b.locator('[data-len="1000"]').tap()
  if(await b.locator('#traffic b').textContent()==='On')await tap(b,'traffic')
  await both(p=>p.waitForFunction(()=>document.querySelector('#traffic b').textContent==='Off'))
  await both(p=>visible(p,'#readyState:not(.live)'))
  assert(await b.locator('#readyRace').isDisabled())
  await tap(a,'readyRace')
  await both(p=>visible(p,'#readyRace.live'))
  await both(async p=>assert.equal(await p.locator('#readyState').textContent(),'Ready 1/1'))
  await shot(b,'ready')
  const before=await a.evaluate(()=>localStorage.getItem('highway.afterglow.v1.duos'))
  assert(before)
  await tap(b,'readyRace')
  await both(p=>phase(p,'drive'))
  await b.keyboard.down('Shift')
  await a.keyboard.down('s')
  await both(p=>phase(p,'results'))
  await b.keyboard.up('Shift')
  await a.keyboard.up('s')
  assert.equal(await b.locator('#resultsTitle').textContent(),'Victory')
  assert.match(await b.locator('#ratingChange').textContent(),/1020 MMR.*\+20/)
  assert.match(await a.locator('#ratingChange').textContent(),/980 MMR.*-20/)
  await tap(a,'retry')
  await both(p=>phase(p,'room'))
  await leave()
  await reload()
  await score(a,980)
  await score(b,1020)
  console.log('Verified invitation, consent, readiness and persisted ratings')

  // Restore one stale copy in the isolated guest profile. Reconnecting
  // repairs the missing result while the winner keeps exactly one win.
  await a.evaluate(old=>localStorage.setItem('highway.afterglow.v1.duos',old),before)
  await a.reload()
  await loaded(a)
  await tap(a,'online')
  await score(a,1000)
  await invite()
  await score(a,980)
  await score(b,1020)
  await both(p=>tap(p,'statsToggle'))
  assert.match(await b.locator('#duoStats .duoTotal').textContent(),/1 W\s+\/\s+0 L/)
  assert.match(await a.locator('#duoStats .duoTotal').textContent(),/0 W\s+\/\s+1 L/)
  await shot(a,'synced')
  assert.deepEqual(issues,[])
  console.log('Repaired stale guest history without duplicate wins')
}finally{
  await Promise.all(browsers.map(b=>b.close()))
}
