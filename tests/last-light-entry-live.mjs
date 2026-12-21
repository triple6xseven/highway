// The actual City arena and HUD, with a controllable host: no relay or GPU required.
// node tests/last-light-entry-live.mjs [CHROMIUM_EXECUTABLE via env]
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const fixture=`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/src/style.css"><section id="hud" class="city"></section>
<button id="lightMode"><i>On</i></button><button id="lightSolo"><small></small></button>
<dialog id="cityMap"><div id="mapBody"><div id="districtGrid"></div><div id="mapAside">
<div id="gamesDock"></div><button id="dailyRide"></button><button id="markSpot"></button>
<button id="travelSpot"></button></div></div></dialog>
<script type="module">
import {City} from '/src/city/drive.js'
import {lightHud,gamesDock} from '/src/city/light-hud.js'
document.getElementById('gamesDock').insertAdjacentHTML('beforeend',gamesDock)
const g=new City(1,1,'sport'),a=g.arena, panel=document.querySelector('dialog'), link={remoteSeat:0}
g.time=10
const notices=[],saved={lightBots:false},sent=[]
let canSend=true,seq=0
g.match={id:'local',host:false,seat:1,drivers:[],send:m=>{sent.push(m);return canSend}}
const ui=lightHud({panel,game:()=>g,saved,save:()=>{},radio:{chord:()=>{}},
  open:()=>panel.showModal(),close:()=>panel.close(),notify:m=>notices.push(m)})
const draw=()=>ui.update(g,true)
window.fixture={g,a,ui,notices,sent,open(){panel.showModal();draw()},draw,
  sendOK(ok){canSend=ok},grid(mask){a.receive(g,{op:'state',seq:++seq,phase:'grid',bots:false,mask,left:80},link,0);draw()}}
window.fixture.open()
</script>`
const server=await createServer({base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0},
  plugins:[{name:'last-light-entry-fixture',configureServer(s){s.middlewares.use('/last-light-fixture',(_,r)=>{
    r.setHeader('content-type','text/html');r.end(fixture)
  })}}]})
let browser
try{
  await server.listen()
  const addr=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--disable-dev-shm-usage']})
  for(const [width,height] of [[896,414],[667,375]]){
    const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.goto(new URL('/last-light-fixture',addr).href)
    await p.waitForFunction(()=>window.fixture)
    const sel=id=>p.locator('#'+id),txt=id=>sel(id).innerText()
    assert.match(await txt('lightOpen'),/Request to join/i)
    await sel('lightOpen').tap()
    await p.evaluate(()=>fixture.draw())
    assert.equal(await sel('cityMap').isVisible(),false)
    assert.match(await txt('lightTask'),/Waiting for host/i)
    assert.equal(await p.evaluate(()=>fixture.a.entered),false)
    assert.ok(await sel('lightJoin').isHidden())
    await p.evaluate(()=>fixture.open())
    assert.ok(await sel('lightOpen').isDisabled())
    assert.match(await txt('lightOpen'),/Waiting for host/i)
    await p.evaluate(()=>{fixture.g.time+=4.01;fixture.draw();fixture.draw()})
    assert.equal(await p.evaluate(()=>fixture.notices.filter(s=>s.includes('not confirmed')).length),1)
    assert.ok(await sel('lightOpen').isEnabled())

    // A real travel changes the warp counter before the host reply. A late
    // acknowledgement is no longer an entry and the UI must not keep waiting.
    await sel('lightOpen').tap()
    await p.evaluate(()=>{fixture.draw();fixture.g.travel('glass');fixture.draw();fixture.grid(3)})
    assert.equal(await p.evaluate(()=>fixture.a.entered),false)
    assert.match(await p.evaluate(()=>fixture.notices.at(-1)),/cancelled.*changed location/i)
    assert.ok(await sel('lightBar').isHidden())
    await p.evaluate(()=>fixture.open())
    await p.evaluate(()=>fixture.sendOK(false))
    await sel('lightOpen').tap()
    assert.ok(await sel('cityMap').isVisible())
    assert.match(await p.evaluate(()=>fixture.notices.at(-1)),/not sent/i)
    assert.ok(await sel('lightBar').isHidden())
    await p.evaluate(()=>{fixture.sendOK(true);fixture.g.time+=4.01;cityMap.close();fixture.grid(1)})
    assert.match(await txt('lightTask'),/keep driving to skip/i)
    assert.ok(await sel('lightJoin').isEnabled())
    await sel('lightJoin').tap()
    await p.evaluate(()=>fixture.draw())
    assert.match(await txt('lightTask'),/waiting for host/i)
    await p.evaluate(()=>fixture.grid(3))
    assert.ok(await sel('lightJoin').isHidden())
    assert.match(await txt('lightTask'),/2 drivers ready/i)
    assert.match(await txt('lightField'),/To start/i)
    assert.ok(await p.evaluate(()=>fixture.a.hold&&fixture.a.active))
    const clipped=await sel('lightTask').evaluate(e=>Array.from(e.children).filter(el=>el.clientWidth+1<el.scrollWidth).map(el=>el.textContent))
    assert.deepEqual(clipped,[],`grid text clipped at ${width}x${height}`)
    await p.evaluate(()=>fixture.open())
    assert.match(await txt('lightRules'),/held on the grid until the countdown ends/i)
    assert.match(await txt('lightBack'),/^back to hud$/i)
    await sel('lightBack').tap()
    assert.ok(await sel('cityMap').isHidden())
    assert.equal(await p.evaluate(()=>fixture.sent.length),4)
    assert.deepEqual(errors,[])
    console.log(`${width}×${height}: sent, unconfirmed, travel cancelled, unsent, invited, joined, held, map, back`)
    await p.close()
  }
}finally{await browser?.close();await server.close()}
