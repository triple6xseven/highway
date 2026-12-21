// CHROMIUM_EXECUTABLE may point at a compatible stock browser.
// All score writes go only to a freshly created, in-memory worker store.
// Standings and replay use their shipped DOM; ghost appearance uses real Three meshes.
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
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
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
        <canvas id="canvas"></canvas><div id="dash"></div>
        <section id="options"><button id="close"></button></section>
        <section id="results"><footer></footer></section><section id="passResult"><footer></footer></section>
        <section id="lessonResult"><footer></footer></section>
        <script type="module">
          import {passBoards} from '/src/pass-boards.js';
          import {instantReplay} from '/src/replay/ui.js';
          import {ghostAppearance} from '/tests/reflex-ghost-appearance.js';
          const g={handling:'sport',weather:{mode:'clear'}};
          const playback=instantReplay({},()=>({format(){},draw(scene){
            const car=scene.player;
            window.sampled={s:car.s,x:car.x,yaw:car.yaw,variant:car.variant,
              angle:car.recordedRack.angle,front:car.recordedRack.frontSpin,rear:car.recordedRack.rearSpin};
          }}),()=>{},{unlock(){},tick(){},debris(){}});
          window.drawPlayback=()=>playback.draw(0,true);
          const board=passBoards({quickMode:'global',nick:'Fixture Viewer',showLeader:false},()=>g,()=>{},null,
            clip=>{
              board.close();
              window.trace=clip;
              window.played={name:clip.leader.name,time:clip.duration,kind:clip.kind,index:clip.index,
                metric:clip.key,car:clip.leader.car,points:clip.points,official:!!(clip.official||clip.reference)};
              playback.watch(clip);
            },()=>{},()=>{window.ghostPrefsSaved=(window.ghostPrefsSaved??0)+1});
          window.inspectGhost=()=>ghostAppearance(window.trace);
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
    page.on('console',message=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push(message.text())})
    await page.goto(fixture)
    return {page,context,errors}
  }
  const rowStyle=node=>node.evaluate(li=>{
    const css=n=>{const s=getComputedStyle(n);return [s.color,s.backgroundColor,s.fontWeight,s.fontFamily]};
    return {shape:[...li.children].map(c=>c.tagName),class:li.className,styles:[li,li.firstChild,li.querySelector('b'),li.lastChild].map(css)}
  })
  const ai=await newViewer(),rows=ai.page.locator('#descentBoard ol li')
  await rows.first().getByText('ReflexCore',{exact:true}).waitFor()
  assert.equal(await ai.page.locator('#descentScope').inputValue(),'all')
  assert.equal(await rows.first().locator('i').innerText(),'01')
  assert.equal(await ai.page.locator('.rivalRank,.aiBadge,.watchRankedRival,#passReference,#rivalLiveResult').count(),0)
  const reflexStyle=await rowStyle(rows.first())
  const watch=ai.page.locator('#watchRank')
  assert.match(await watch.innerText(),/Watch #1/)
  const race=ai.page.locator('#raceRank'),ghostAction=await race.innerText()
  assert.match(ghostAction,/Show time ghost/i)
  await race.tap()
  assert.equal(await race.getAttribute('aria-pressed'),'true')
  assert.match(await race.innerText(),/Hide time ghost/i)
  await race.tap()
  assert.equal(await race.getAttribute('aria-pressed'),'false')
  assert.equal(await race.innerText(),ghostAction)
  assert.equal(await ai.page.evaluate(()=>ghostPrefsSaved),2)
  await watch.tap()
  await ai.page.locator('#cinema').waitFor({state:'visible'})
  const readFilm=page=>page.locator('#filmLeader small').innerText()
  const reflexLabel=await readFilm(ai.page)
  assert.equal(reflexLabel,'#1 · DOWNHILL')
  const reflexClip=await ai.page.evaluate(()=>played)
  assert.equal(reflexClip.name,'ReflexCore')
  assert.equal(reflexClip.index,3)
  assert.equal(reflexClip.kind,'descent2')
  assert(reflexClip.official)
  assert(!traffic.some(t=>t.ghost),'ReflexCore uses the shipped matching recording, not an uploaded player film')
  assert(traffic.some(t=>t.official==='1'&&t.status===200))
  const appearance=await ai.page.evaluate(()=>inspectGhost())
  const {attr:reflexAttr,name:reflexName,...rest}=appearance.official,{attr:humanAttr,name:humanName,...humanAppearance}=appearance.human
  assert(appearance.samePixels,'only the projected driver name differs; the recorded ghost car pixels must match')
  assert.deepEqual(rest,humanAppearance)
  assert(rest.visible&&rest.transparent&&rest.draws>0&&rest.painted>0,'renderer comparison must include actual painted car pixels')
  assert.equal(reflexName,'ReflexCore')
  assert.equal(humanName,'Circuit Driver')
  assert.equal(reflexAttr,'Time world record · ReflexCore')
  assert.equal(humanAttr,'Time world record · Circuit Driver')
  const from=await ai.page.evaluate(()=>sampled)
  await ai.page.locator('#filmTime').evaluate(n=>{n.value='3';n.dispatchEvent(new Event('input'))})
  const to=await ai.page.evaluate(()=>{drawPlayback();return sampled})
  assert.equal(to.variant,from.variant)
  assert.notEqual(to.s,from.s,'seeking must display the recorded position at a new time')
  assert.notEqual(to.front,from.front,'seeking must display the recorded wheel rotation')
  await ai.page.locator('#filmExit').tap()
  await ai.page.evaluate(()=>{window.played=null;openBoard()})
  await ai.page.locator('#descentBoard [data-sort="drift"]').tap()
  assert.match(await rows.first().innerText(),/ReflexCore/)
  await watch.tap()
  await ai.page.locator('#cinema').waitFor({state:'visible'})
  const driftClip=await ai.page.evaluate(()=>played)
  assert.equal(await readFilm(ai.page),'#1 · DOWNHILL · DRIFT')
  assert.equal(driftClip.metric,'drift')
  assert(driftClip.points>0&&driftClip.official)
  await ai.page.locator('#filmExit').tap()
  await ai.page.evaluate(()=>openBoard())
  await ai.page.locator('#descentScope').selectOption('local')
  assert.equal(await rows.getByText('ReflexCore',{exact:true}).count(),0)
  assert.deepEqual(ai.errors,[])
  await ai.context.close()
  console.log('Ordinary ReflexCore rank, time/drift replay and exact recorded pose. Same ghost pixels and label style as another driver.')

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
  assert.deepEqual(await rowStyle(nextRows.first()),reflexStyle,'same #1 rank row and CSS for ReflexCore and another driver')
  assert.equal(await nextRows.nth(1).locator('i').innerText(),'02')
  assert.match(await nextRows.nth(1).innerText(),/ReflexCore/)
  assert.equal(await nextRows.nth(1).getByRole('button').count(),0,'no exceptional row control')
  assert.equal(await player.page.locator('#raceRank').innerText(),ghostAction)
  await player.page.locator('#watchRank').tap()
  await player.page.locator('#cinema').waitFor({state:'visible'})
  const humanClip=await player.page.evaluate(()=>played)
  assert.equal(await readFilm(player.page),reflexLabel)
  assert.equal(humanClip.name,'Circuit Driver')
  assert.equal(humanClip.time,r.time)
  assert.equal(humanClip.index,3)
  assert(!humanClip.official)
  assert(traffic.some(t=>t.ghost==='time'&&t.method==='GET'&&t.status===200))
  assert.deepEqual(player.errors,[])
  console.log('Faster driver takes the same rank, Watch #1 control and replay title; ReflexCore is an ordinary #2 row.')
}finally{await browser?.close();await server.close()}
