// CHROMIUM_EXECUTABLE may point at a compatible stock browser.
// All score writes go only to a freshly created, in-memory worker store.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'
import {boardKey,records,recordsRoute} from '../bridge/leaderboard.js'
import {PassRecorder} from '../src/leader-recorder.js'
import {PassRun} from '../src/pass-run.js'
import {stepSeconds} from '../src/physics/version.js'

const base='https://highway-link.triple6xseven.workers.dev',root=fileURLToPath(new URL('../',import.meta.url))
const route='/records-v1/descent2/clear/standard/3',speed=32
const stores=new Map(),traffic=[]
const service={getByName(key){
  if(!stores.has(key)){
    const map=new Map(),storage={
      get:k=>Array.isArray(k)?new Map(k.filter(i=>map.has(i)).map(i=>[i,structuredClone(map.get(i))])):structuredClone(map.get(k)),
      put:(k,v)=>map.set(k,structuredClone(v)),delete:k=>map.delete(k),transaction:f=>f(storage)
    }
    stores.set(key,{fetch:req=>{const b=boardKey(new URL(req.url));return records(storage,req,b.kind,b)}})
  }
  return stores.get(key)
}}
async function local(req){
  const u=new URL(req.url),result=await recordsRoute(req,service,u)
  traffic.push({method:req.method,path:u.pathname,official:u.searchParams.get('official'),ghost:u.searchParams.get('ghost'),status:result.status})
  return result
}
function timedFinish(){
  const g={time:0,hits:0,handling:'sport',player:{s:0,x:1,v:speed,yaw:.1,variant:1,slip:0},resetChain(){}}
  let finish
  const run=new PassRun((r,bytes)=>{finish={r,bytes}},new PassRecorder())
  run.bind(g,3)
  for(let n=0;n<16000&&!finish;n++){
    g.time+=stepSeconds
    g.player.s+=speed*stepSeconds
    run.tick(g)
  }
  assert(finish?.r.valid,'valid test finish, never sent to any external server')
  return {...finish,r:{...finish.r,weather:'clear',name:'Circuit Driver'}}
}
const server=await createServer({root,configFile:false,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const [url]=server.resolvedUrls.local,fixture=url+'official-rank-fixture'
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-dev-shm-usage']})
  const {defaultBrowserType,screen,...phone}=devices['iPhone 11 Pro Max landscape']
  async function newViewer(){
    const context=await browser.newContext({...phone,screen:{width:896,height:414},viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
    const errors=[]
    await context.route('**/*',async r=>{
      const u=new URL(r.request().url()),method=r.request().method()
      if(u.href===fixture)return r.fulfill({contentType:'text/html',body:`<!doctype html>
        <meta name="viewport" content="width=device-width, initial-scale=1"><base href="/">
        <link rel="stylesheet" href="/src/pass-boards.css"><style>:root{--l:12px;--r:12px;--t:12px;--b:12px}*{box-sizing:border-box}</style><div id="hud"></div>
        <button id="showLeader"></button><button id="pace-time"></button><button id="pace-drift"></button>
        <script type="module">
          import {passBoards} from '/src/pass-boards.js';
          const g={handling:'sport',weather:{mode:'clear'}};
          const board=passBoards({quickMode:'global',nick:'Circuit Driver',showLeader:false},()=>g,()=>{},null,
            clip=>{
              board.close();
              window.played={name:clip.leader.name,time:clip.duration,kind:clip.kind,index:clip.index,
                metric:clip.key,car:clip.leader.car,points:clip.points,official:!!(clip.official||clip.reference)};
            });
          window.openBoard=()=>board.open(3);
          openBoard();
        </script>`})
      if(u.origin===new URL(url).origin)return r.continue()
      if(u.origin!==base||!u.pathname.startsWith('/records-v1/'))return r.abort()
      const headers={...r.request().headers(),Origin:'https://triple6xseven.github.io'}
      delete headers.origin
      const req=new Request(u.href,{method,headers,...method==='POST'&&{body:r.request().postDataBuffer()}})
      const result=await local(req)
      return r.fulfill({status:result.status,headers:{...Object.fromEntries(result.headers),'access-control-allow-origin':'*'},body:Buffer.from(await result.arrayBuffer())})
    })
    await context.routeWebSocket('**/*',socket=>socket.close())
    const page=await context.newPage()
    page.on('pageerror',error=>errors.push(error.message))
    await page.goto(fixture)
    return {page,context,errors}
  }
  const ai=await newViewer(),rows=ai.page.locator('#descentBoard ol li')
  await rows.first().locator('.aiBadge').waitFor()
  assert.equal(await ai.page.locator('#descentScope').inputValue(),'all')
  assert.equal(await rows.first().locator('i').innerText(),'01')
  assert.match(await rows.first().innerText(),/ReflexCore/)
  assert.match(await rows.first().locator('.aiBadge').innerText(),/^AI$/i)
  assert.equal(await ai.page.locator('#passReference').isVisible(),false,'one ranked AI row, not a duplicate result')
  const box=await rows.first().locator('.aiBadge').boundingBox()
  assert(box.width>0&&box.x>=0&&box.x+box.width<=896)
  const watch=ai.page.locator('#watchRank')
  assert.match(await watch.innerText(),/Watch #1/)
  await watch.click()
  await ai.page.waitForFunction(()=>window.played)
  const reflexClip=await ai.page.evaluate(()=>played)
  assert.equal(reflexClip.name,'ReflexCore')
  assert.equal(reflexClip.index,3)
  assert.equal(reflexClip.kind,'descent2')
  assert(reflexClip.official)
  assert(!traffic.some(t=>t.ghost),'AI uses the shipped matching recording, not an uploaded player film')
  assert(traffic.some(t=>t.official==='1'&&t.status===200))
  await ai.page.evaluate(()=>{window.played=null;openBoard()})
  await ai.page.locator('#descentBoard [data-sort="drift"]').click()
  assert.match(await rows.first().innerText(),/ReflexCore/)
  await watch.click()
  await ai.page.waitForFunction(()=>window.played)
  const driftClip=await ai.page.evaluate(()=>played)
  assert.equal(driftClip.metric,'drift')
  assert(driftClip.points>0&&driftClip.official)
  await ai.page.evaluate(()=>openBoard())
  await ai.page.locator('#descentScope').selectOption('local')
  await ai.page.locator('#passReference').waitFor({state:'visible'})
  assert.equal(await ai.page.locator('#descentBoard ol .rivalRank').count(),0)
  assert.deepEqual(ai.errors,[])
  await ai.context.close()
  console.log('Official ReflexCore #1 watches the exact winning Time and Drift recordings; Local stays separate.')

  const {r,bytes}=timedFinish()
  assert(r.time<reflexClip.time,'fixture must beat the real ReflexCore time')
  const write=await local(new Request(base+route+'?scope=all&group=handling&capture=1&official=1',{
    method:'POST',headers:{Origin:'https://triple6xseven.github.io','Content-Type':'application/json'},body:JSON.stringify(r)
  }))
  assert.equal(write.status,200)
  const {grant}=await write.json()
  assert(grant,'winning human may upload a film')
  const upload=await local(new Request(base+route+'?ghost=put',{
    method:'POST',headers:{Origin:'https://triple6xseven.github.io','X-Run':grant,'Content-Type':'application/octet-stream'},body:bytes
  }))
  assert.equal(upload.status,200)
  const player=await newViewer(),nextRows=player.page.locator('#descentBoard ol li')
  await nextRows.first().getByText('Circuit Driver',{exact:true}).waitFor()
  assert.equal(await nextRows.first().locator('i').innerText(),'01')
  assert.equal(await nextRows.first().locator('.aiBadge').count(),0)
  assert.equal(await nextRows.nth(1).locator('i').innerText(),'02')
  assert.match(await nextRows.nth(1).innerText(),/ReflexCore/)
  assert.equal(await nextRows.nth(1).locator('.aiBadge').count(),1)
  await player.page.locator('#watchRank').click()
  await player.page.waitForFunction(()=>window.played)
  const humanClip=await player.page.evaluate(()=>played)
  assert.equal(humanClip.name,'Circuit Driver')
  assert.equal(humanClip.time,r.time)
  assert.equal(humanClip.index,3)
  assert(!humanClip.official)
  assert(traffic.some(t=>t.ghost==='time'&&t.method==='GET'&&t.status===200))
  await player.page.setViewportSize({width:320,height:568})
  await player.page.evaluate(()=>{window.played=null;openBoard()})
  const lowerWatch=player.page.locator('#descentBoard .rivalRank .watchRankedRival')
  await lowerWatch.waitFor()
  assert(await lowerWatch.evaluate(button=>button.getBoundingClientRect().right<=button.parentElement.getBoundingClientRect().right),
    'lower-ranked Watch remains fully visible in a narrow layout')
  await lowerWatch.click()
  await player.page.waitForFunction(()=>window.played)
  assert.deepEqual(await player.page.evaluate(()=>played),reflexClip)
  assert.deepEqual(player.errors,[])
  console.log('A faster player takes #1 and Watch #1; the #2 row still watches the same ReflexCore recording.')
}finally{await browser?.close();await server.close()}
