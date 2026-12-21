// node tests/lobby-lifecycle.mjs
// Test the real browser dialog: close events are queued by the browser,
// not fired synchronously by the show's callers.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const server=await createServer({root,appType:'custom',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
server.middlewares.use('/__lobby_lifecycle',(_req,res)=>{
  res.setHeader('content-type','text/html')
  res.end(`<!doctype html>
    <button id="partyInvite"><i></i><b></b></button>
    <div id="friendHome"><div id="friendBar"></div><span id="friendNext"></span></div>
    <section id="ridePanel" hidden></section>
    <button id="roomProfile" hidden></button><button id="waitingProfile" hidden></button>
    <section id="lanRequest" hidden></section><section id="extraJoin" hidden></section>
    <script type="module">
    import {installLobby} from '/src/lobby-profile.js'
    const repeat=window.setInterval.bind(window),clear=window.clearInterval.bind(window)
    const own=new Set()
    let ticks=0,closeEvents=0,lastDraw
    window.setInterval=(work,delay,...args)=>{
      if(delay!==600)return repeat(work,delay,...args)
      const id=repeat((...values)=>{ticks++;work(...values)},delay,...args)
      own.add(id)
      lastDraw=work
      return id
    }
    window.clearInterval=id=>{own.delete(id);clear(id)}
    const self={nick:'Driver',variant:0,hero:0}
    const room={profile:{self,totals:{rating:1000,wins:0,losses:0,draws:0},host:true,seat:0,capacity:4,
      members:[],online:false,network:'Global',canInvite:false,busy:false,preparing:false}}
    const lobby=installLobby({room,friends:{refresh(){}},enter(){},phase:()=>'menu',
      saved:{quickMode:'solo'},game:()=>({}),park(){},openMap(){},onEdit(){}})
    const dialog=document.querySelector('#driverProfile')
    dialog.addEventListener('close',()=>closeEvents++)
    document.querySelector('#partyInvite').onclick=lobby.show
    window.timingEdge=edge=>{
      if(edge==='hidden'||edge==='visible'){
        Object.defineProperty(document,'hidden',{configurable:true,value:edge==='hidden'})
        document.dispatchEvent(new Event('visibilitychange'))
      }else window.dispatchEvent(new PageTransitionEvent(edge,{persisted:true}))
    }
    window.setRating=n=>{room.profile.totals.rating=n}
    // A callback already dispatched before a hide must also be harmless.
    window.deliverLateDraw=()=>lastDraw()
    window.lobbyState=()=>({open:dialog.open,ids:[...own],ticks,closeEvents,
      rating:document.querySelector('#driverRating').textContent,
      social:document.querySelector('#friendBar').parentElement.id})
    </script>`)
})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]+'__lobby_lifecycle'
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto(url)
  await page.waitForFunction(()=>window.lobbyState)
  const read=()=>page.evaluate(()=>lobbyState())
  const open=page.locator('#partyInvite'),close=page.locator('#driverClose')
  await open.click()
  const first=await read()
  assert.equal(first.ids.length,1)
  await page.evaluate(()=>{
    document.querySelector('#driverClose').click()
    document.querySelector('#partyInvite').click()
  })
  const second=await read()
  assert.equal(second.open,true)
  assert.equal(second.ids.length,1,'closing and reopening in the same task must replace, not add a refresh interval')
  assert.notDeepEqual(second.ids,first.ids)
  await page.waitForFunction(()=>lobbyState().closeEvents===1)
  const afterOldClose=await read()
  assert.deepEqual(afterOldClose.ids,second.ids,'an old native close event cannot cancel the reopened dialog')
  assert.equal(afterOldClose.social,'profileSocial')

  await page.evaluate(()=>{
    document.querySelector('#driverProfile').close()
    document.querySelector('#partyInvite').click()
  })
  const afterNativeReopen=await read()
  assert.equal(afterNativeReopen.ids.length,1)
  await page.waitForFunction(()=>lobbyState().closeEvents===2)
  await page.waitForFunction(t=>lobbyState().ticks>t,afterNativeReopen.ticks)
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>!lobbyState().open&&lobbyState().closeEvents===3)
  const stopped=await read()
  assert.deepEqual(stopped.ids,[])
  assert.equal(stopped.social,'friendHome')

  await open.click()
  assert.equal((await read()).ids.length,1)
  await close.click()
  await page.waitForFunction(()=>lobbyState().closeEvents===4)
  assert.deepEqual((await read()).ids,[])
  // The dialog stays open; only the refresh work parks. Exercise both
  // orderings of the independent visibility and BFCache signals.
  await open.click()
  for(const [a,b,c,d] of [
    ['hidden','pagehide','visible','pageshow'],['pagehide','hidden','pageshow','visible']
  ]){
    const parked=await page.evaluate(([a,b,c])=>{
      const before=lobbyState()
      setRating(before.rating.startsWith('2000')?3000:2000)
      timingEdge(a)
      const first=lobbyState()
      timingEdge(b)
      timingEdge(c)
      deliverLateDraw()
      return {before,first,partial:lobbyState()}
    },[a,b,c])
    assert.deepEqual(parked.first.ids,[],'first suspend signal releases the interval')
    assert.deepEqual(parked.partial.ids,[],'partial wake cannot rearm')
    assert.equal(parked.partial.rating,parked.before.rating,'straggling callback cannot update hidden DOM')
    assert.equal(parked.partial.open,true)
    assert.equal(parked.partial.social,'profileSocial')
    const woke=await page.evaluate(d=>{
      timingEdge(d);const first=lobbyState()
      timingEdge('visible');timingEdge('pageshow')
      return {first,again:lobbyState()}
    },d)
    assert.equal(woke.first.ids.length,1)
    assert.deepEqual(woke.again.ids,woke.first.ids,'duplicate wake must not replace timer')
    assert.notEqual(woke.first.rating,parked.before.rating,'resume reflects room changes immediately')
  }
  await page.evaluate(()=>{
    timingEdge('hidden');document.querySelector('#driverProfile').close()
    timingEdge('visible')
  })
  await page.waitForFunction(()=>lobbyState().closeEvents===5)
  assert.deepEqual((await read()).ids,[],'closed while backgrounded: do not restart')
  assert.deepEqual(errors,[])
  console.log('Lobby: one visible refresh, zero hidden refreshes; BFCache, stale callback/close, Escape and Close pass.')
}finally{
  await browser?.close()
  await server.close()
}
