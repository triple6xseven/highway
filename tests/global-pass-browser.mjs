// Two independent browser profiles, the real board callbacks + vehicle solver,
// and the production records handler backed by isolated, in-memory storage.
// Intercept every external request: never post test scores to the live service.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {boardKey,records,recordsRoute} from '../bridge/leaderboard.js'
import {officialReflexResult} from '../src/reflex-official-results.js'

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
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const [url]=server.resolvedUrls.local,fixture=url+'global-standings-fixture'
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--disable-dev-shm-usage']})
  async function driver(mode,legacy=false){
    const context=await browser.newContext({serviceWorkers:'block'})
    await context.route('**/*',async r=>{
      const u=new URL(r.request().url()),method=r.request().method()
      if(u.href===fixture)return r.fulfill({contentType:'text/html',body:'<div id="hud"></div><button id="showLeader"></button><button id="pace-time"></button><button id="pace-drift"></button>'})
      if(u.origin===new URL(url).origin)return r.continue()
      if(!u.pathname.startsWith('/records-v1/'))return r.abort()
      if(legacy)u.searchParams.delete('official') // Simulate older clients / a rolling Worker deployment.
      const headers={...r.request().headers(),Origin:'https://triple6xseven.github.io'}
      // Node Headers merges duplicate case variants. Use exactly one test origin.
      delete headers.origin
      const req=new Request(u.href,{method,headers,...method==='POST'&&{body:r.request().postDataBuffer()}})
      const result=await recordsRoute(req,service,u)
      traffic.push({method,path:u.pathname,ghost:u.searchParams.get('ghost'),status:result.status})
      return r.fulfill({status:result.status,headers:{...Object.fromEntries(result.headers),'access-control-allow-origin':'*'},
        body:Buffer.from(await result.arrayBuffer())})
    })
    const page=await context.newPage()
    page.setDefaultTimeout(30000)
    await page.goto(fixture)
    await page.evaluate(async mode=>{
      const {passBoards}=await import('/src/pass-boards.js')
      const {Drift}=await import('/src/drift.js')
      const {startPass,activatePass,stepPass}=await import('/src/touge-run.js')
      const {followRoad}=await import('/tests/pilot.js')
      const {stepSeconds}=await import('/src/physics/version.js')
      let g=new Drift(668,1)
      if(!startPass(g,'practice',1,{index:14}))throw Error('Missing fixture route')
      window.board=passBoards({quickMode:mode,nick:'Fixture Driver',showLeader:false},()=>g,()=>{},null,
        clip=>window.played={name:clip.leader.name,time:clip.duration,kind:clip.kind,index:clip.index,car:clip.leader.car,official:!!clip.official})
      window.finish=()=>{
        activatePass(g,{throttle:.6})
        for(let n=0;n<17000&&!board.run?.result;n++){
          g.step(stepSeconds,followRoad(g,g.course.curvature,22))
          board.tick(g)
          stepPass(g)
        }
        if(!board.run?.result?.valid)throw Error('Physics did not finish a valid run')
        return board.run.result.time
      }
      window.openBoard=(index,city=false)=>{
        board.close()
        if(city)g={city:true,handling:'sport',weather:{mode:'clear'}}
        board.open(index)
      }
    },mode)
    return page
  }
  const route='/records-v1/descent2/clear/standard/14/layout2'
  const first=await driver('global'),time=await first.evaluate(()=>finish())
  for(let i=0;i<200&&!traffic.some(t=>t.ghost==='put');i++)await new Promise(r=>setTimeout(r,15))
  assert.deepEqual(traffic.filter(t=>t.method==='POST').map(t=>[t.path,t.ghost,t.status]),[[route,null,200],[route,'put',200]])
  console.log('First browser: real finish and leading community film uploaded.')
  const viewer=await driver('global')
  await viewer.evaluate(()=>openBoard(14))
  assert.equal(await viewer.locator('#descentScope').inputValue(),'all')
  await viewer.locator('#descentBoard ol').getByText('Fixture Driver',{exact:true}).waitFor()
  const ai=officialReflexResult('descent2','clear','standard',14,'time')
  const aiLeads=ai.time<time
  await viewer.locator('#watchRank').click()
  await viewer.waitForFunction(()=>window.played)
  const clip=await viewer.evaluate(()=>played)
  assert.deepEqual([clip.name,clip.time,clip.kind,clip.index,clip.official],aiLeads?
    ['ReflexCore',ai.time,'descent2',14,true]:['Fixture Driver',time,'descent2',14,false])
  console.log('Second browser: Watch #1 replay matches the actual ranked winner.')
  const old=await driver('global',true)
  await old.evaluate(()=>openBoard(14))
  await old.locator('#watchRank').click()
  await old.waitForFunction(()=>window.played)
  const human=await old.evaluate(()=>played)
  assert.deepEqual([human.name,human.time,human.kind,human.index,human.official],['Fixture Driver',time,'descent2',14,false])
  console.log('Legacy boards still return and replay the unchanged leading community film.')
  await viewer.locator('#descentScope').selectOption('local')
  assert.equal(await viewer.locator('#descentBoard ol').getByText('Fixture Driver',{exact:true}).count(),0)
  console.log('Independent Local PB verified; checking native City routes.')
  await viewer.evaluate(()=>openBoard(10,true))
  await viewer.locator('#descentBoard [data-dir="-1"]').click()
  await viewer.waitForFunction(()=>!document.querySelector('#descentBoard ol').textContent.includes('Checking'))
  assert(traffic.some(t=>t.path==='/records-v1/ridgeUp2/clear/standard/10/layout2'&&t.status===200))
  assert.equal(await viewer.locator('#descentBoard ol').getByText('Fixture Driver',{exact:true}).count(),0)
  await viewer.evaluate(()=>openBoard(14,true))
  assert.equal(await viewer.locator('#descentBoard').isVisible(),true)
  await viewer.locator('#descentBoard [data-dir="1"]').click()
  await viewer.waitForFunction(()=>!document.querySelector('#descentBoard ol').textContent.includes('Checking'))
  assert(traffic.some(t=>t.path==='/records-v1/ridgeDown2/clear/standard/14/layout2'&&t.status===200))
  assert.equal(await viewer.locator('#descentBoard ol').getByText('Fixture Driver',{exact:true}).count(),0,'native City board cannot read the standalone winning row')
  console.log('Global: a physically completed unpaired Orbital run is ranked, Watch #1 follows the actual winner, and the City board and Local PB remain separate.')
}finally{await browser?.close();await server.close()}
