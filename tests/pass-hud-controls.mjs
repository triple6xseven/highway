import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'

// Use real pass scoring and rendered HUD elements, with scripted road samples.
const server=await createServer({logLevel:'error',cacheDir:'.local/pass-hud-vite',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch(process.platform==='win32'?{channel:'chromium'}:{})
  const ctx=await browser.newContext({...devices['iPhone 11 Pro Max landscape'],deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await ctx.route('**/pass-hud-fixture',r=>r.fulfill({contentType:'text/html',body:
    '<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/src/style.css"><div id="hud" class="passRoad"></div><button id="showLeader"></button><button id="pace-time"></button><button id="pace-drift"></button><input id="nick">'}))
  const p=await ctx.newPage()
  await p.goto(url+'pass-hud-fixture')
  const rows=await p.evaluate(async()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    const {passBoards}=await import('/src/pass-boards.js')
    const {cityMountainRoutes,mountainRoutes,tougeLength}=await import('/src/mountain-contract.js')
    const {selectPass}=await import('/src/touge-track.js')
    const {climbByIndex,crest}=await import('/src/city/climbs.js')
    const {ridgePoint}=await import('/src/city/ridge-road.js')
    let g,reads=0
    const board=passBoards({nick:'Driver',quickMode:'solo',showLeader:false},()=>g,()=>{})
    const get=id=>document.getElementById(id)
    const chip=get('descentChip'),ranks=get('passRanks'),retry=get('restartClimb'),ghost=get('passGhost')
    for(const [el,key] of [[ranks,'hidden'],[retry,'hidden'],[ghost,'hidden'],[chip,'title']]){
      const {get,set}=Object.getOwnPropertyDescriptor(HTMLElement.prototype,key)
      Object.defineProperty(el,key,{get(){reads++;return get.call(this)},set(value){set.call(this,value)}})
    }
    const snap=()=>({
      hidden:chip.hidden,title:chip.title,rank:ranks.hidden,retry:retry.hidden,ghost:ghost.hidden,
      digits:chip.firstElementChild.firstElementChild.textContent,
      headline:chip.firstElementChild.lastElementChild.textContent
    })
    const rows=[]
    for(const city of [false,true])for(const route of (city?cityMountainRoutes:mountainRoutes)){
      selectPass(route.index)
      let player={s:0,slip:0,variant:0}
      if(city){
        player={...ridgePoint(climbByIndex(route.index),crest),...player,mx:0,mz:0}
        player.azimuth+=Math.PI
      }
      g={city,time:0,hits:0,handling:'sport',warps:0,course:city?null:{direction:1},pass:{event:'practice'},
        player,resetChain(){}}
      const sample=s=>{
        g.time+=.02
        if(city)player.climb=crest-s
        else player.s=s
        board.tick(g)
      }
      board.tick(g);board.render(g)
      const ready=snap()
      reads=0
      for(let s=1;s<=90;s++){sample(s);board.render(g)}
      const rideReads=reads,ongoing=snap()
      g.lookBack=true;board.render(g)
      const hidden=snap()
      g.lookBack=false;board.render(g)
      const restored=snap()
      let finish=null,handOff=null,finishReads=0,expired=null
      if(city){
        for(let s=91;s<=tougeLength;s++)sample(s)
        finish=board.run.result
        player.ridge=0
        board.tick(g);board.render(g)
        handOff=snap()
        reads=0
        for(let i=0;i<90;i++){g.time+=.02;board.tick(g);board.render(g)}
        finishReads=reads
        g.time+=5;board.tick(g);board.render(g);expired=snap()
      }
      rows.push({ready,ongoing,hidden,restored,finish,handOff,expired,rideReads,finishReads,city,route})
    }
    return rows
  })
  assert.equal(rows.length,25)
  for(const row of rows){
    const {route,city,ready,ongoing,hidden,restored,finish,handOff,expired}=row
    const name=route.name+(city?' (City)':' (standalone)')
    assert.deepEqual([ready.hidden,ready.rank,ready.retry,ready.ghost,ready.title],[false,false,false,!route.shared,''],name)
    assert.equal(ready.digits,'0:00.0',name)
    if(route.name!=='Foxfire Steps'||city)assert.equal(ongoing.headline,'↓ 97% LEFT',name)
    assert.deepEqual([hidden.hidden,hidden.rank,hidden.retry,hidden.ghost],[true,true,true,true],name)
    assert.deepEqual(restored,ongoing,name)
    if(city){
      assert.ok(finish?.valid,name)
      assert.deepEqual([handOff.hidden,handOff.rank,handOff.retry,handOff.ghost,handOff.title],[false,true,true,true,route.name],name)
      assert.equal(handOff.headline,'↓ NEW PB',name)
      assert.equal(expired.hidden,true,name)
    }
  }
  const reads=rows.reduce((n,r)=>n+r.rideReads+r.finishReads,0)
  assert.equal(reads,0,'avoid DOM reads on unchanged controls over 2,250 drive and 990 receipt frames')
  console.log('Every native and standalone route; ready, moving, hide/restore, City receipt/expiry; static control reads:',reads)
}finally{await browser?.close();await server.close()}
