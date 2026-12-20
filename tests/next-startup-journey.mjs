// Build both checkouts. Run in this checkout with an installed Chromium:
// node tests/next-startup-journey.mjs <baseline> <candidate> --city-module=view-
// The page-critical network sample excludes background SW precache.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'

const home=fileURLToPath(new URL('../',import.meta.url))
const roots=process.argv.slice(2).filter(s=>!s.startsWith('--'))
const pairs=(roots.length?roots:[home]).map(root=>resolve(root))
const reps=Number(process.argv.find(s=>s.startsWith('--rounds='))?.split('=')[1]??2)
const modes=process.argv.find(s=>s.startsWith('--modes='))?.split('=')[1]?.split(',')??['arcade','city','offline-city']
const deferred=process.argv.find(s=>s.startsWith('--city-module='))?.split('=')[1]
const idleMs=Number(process.argv.find(s=>s.startsWith('--unplayed-ms='))?.split('=')[1]??'1700')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
  args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
const servers=[]
const round=n=>Math.round(n*10)/10
const results=[]
const pathKey=url=>new URL(url, 'http://example.invalid').pathname.split('/').pop()
async function run(base,mode,index){
 const url=servers[base].resolvedUrls.local[0],origin=new URL(url).origin,offline=mode==='offline-city'
 const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,
   serviceWorkers:offline?'allow':'block'})
 try{
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(offline=>{
    Object.defineProperty(navigator,'onLine',{value:!offline})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    const storage='highway.afterglow.v1'
    if(!localStorage.getItem(storage)){
      localStorage.setItem(storage,JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
       control:'touch',view:'chase',handling:'sport',weather:'clear',variant:0,nick:'Fixture',cityChallenges:false,thumbDefaultsRevision:20,
       cityPark:{x:480,z:940,altitude:0,azimuth:0,spot:'keep',ridge:0,climb:0},
       graphics:{adaptiveQuality:false,target:'30'}}))
      localStorage.setItem('highway.reflex.r1','10'.repeat(25))
      localStorage.setItem('highway.city.explore1','canyon|ridge2|Night Basilica')
    }
    const marks=window.bootProbe={longTasks:[]}
    try{new PerformanceObserver(list=>{for(const r of list.getEntries())marks.longTasks.push([r.startTime,r.duration])}).observe({type:'longtask',buffered:true})}catch{}
    const at=(name)=>{marks[name]??=performance.now()}
    const ready=()=>{
      const city=document.querySelector('#city'), arcade=document.querySelector('#arcade'), report=window.highwayReport?.()
      if(city&&!city.disabled&&arcade&&!arcade.disabled)at('buttons')
      if(marks.buttons&&report?.phase==='menu'&&report.draws>0)at('menu')
      const mode=marks.firstMode
      if(mode&&report?.phase==='drive'&&report.draws>0&&report.triangles>1000&&(
        mode==='city'?!!report.city&&report.cityResident>0:
        mode==='arcade'&&report.arcade
      ))at('drive')
      if(!marks.drive)requestAnimationFrame(ready)
    }
    document.addEventListener('DOMContentLoaded',()=>at('dcl'),{once:true})
    document.addEventListener('click',e=>{
      const id=e.target.closest('button')?.id
      if(['city','arcade'].includes(id)){marks.firstMode=id;at('pick')}
    },true)
    requestAnimationFrame(ready)
  },offline)
  const p=await context.newPage(),errs=[],reqLog=[]
  p.setDefaultTimeout(75000)
  p.on('pageerror',e=>errs.push(e.message))
  p.on('console',e=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(e.text()))errs.push(e.text())})
  p.on('response',e=>{if(e.request().resourceType()==='script')reqLog.push({path:pathKey(e.url()),cache:e.fromServiceWorker(),status:e.status()})})
  await p.goto(url,{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>window.bootProbe?.menu>0)
  let sw=false,cacheCount=null
  if(offline){
    await p.waitForFunction(async()=> (await navigator.serviceWorker.getRegistration())?.active?.state==='activated')
    cacheCount=await p.evaluate(async()=>{
      const {scope}=await navigator.serviceWorker.ready
      const names=(await caches.keys()).filter(n=>n.startsWith('highway:'+scope+':'))
      if(names.length!==1)return -names.length
      return (await (await caches.open(names[0])).keys()).length
    })
    assert(cacheCount>=40,'Did not install the full offline asset bundle: '+cacheCount)
    await context.setOffline(true)
    reqLog.length=0
    const handle=await p.reload({waitUntil:'domcontentloaded'})
    assert(handle?.ok()&&handle.fromServiceWorker(),'Offline menu document must be supplied by PWA cache')
    sw=true
    await p.waitForFunction(()=>!!navigator.serviceWorker.controller&&window.bootProbe?.menu>0)
  }
  const menu=await p.evaluate(()=>{
    const r=highwayReport()
    return {build:r.build,phase:r.phase,quickMode:r.quickMode,control:r.control,view:r.view,draws:r.draws,
      gameButtons:['start','arcade','city','downhill','explore','events','settings'].map(id=>{
        const el=document.getElementById(id)
        return [id,!el?.disabled,!!el?.getClientRects().length]
      }),saved:[localStorage.getItem('highway.reflex.r1'),localStorage.getItem('highway.city.explore1')],
      update:document.getElementById('buildStatus').hidden}
  })
  assert.equal(menu.phase,'menu');assert.equal(menu.quickMode,'solo');assert.equal(menu.update,true)
  assert.equal(menu.saved[0],'10'.repeat(25))
  assert.equal(menu.saved[1],'canyon|ridge2|Night Basilica')
  assert(menu.gameButtons.every(a=>a[1]&&(['start','explore'].includes(a[0])||a[2])),JSON.stringify(menu.gameButtons))
  const ride=mode==='arcade'?'arcade':'city'
  if(idleMs>0)await p.waitForTimeout(idleMs)
  await p.locator('#'+ride).tap()
  await p.waitForFunction(()=>window.bootProbe?.drive>0)
  const raw=await p.evaluate(()=>{
    const b=window.bootProbe,n=performance.getEntriesByType('navigation')[0]
    const resources=performance.getEntriesByType('resource').map(e=>[new URL(e.name).pathname,e.startTime,e.responseEnd,e.transferSize,e.encodedBodySize,e.decodedBodySize,e.initiatorType])
    const r=highwayReport()
    return {b,dcl:n.domContentLoadedEventEnd,resources,drive:{phase:r.phase,arcade:r.arcade,city:r.city?.spot??null,
      lost:r.lost,quickMode:r.quickMode,openLAN:r.openLAN,resident:r.cityResident,draws:r.draws,view:r.view,hits:r.hits,
      x:r.city?.x??r.x,z:r.city?.z??null,metres:r.metres,webgl2:!!document.querySelector('#canvas').getContext('webgl2')}}
  })
  assert.equal(raw.drive.lost,false)
  assert.equal(raw.drive.openLAN,false)
  assert.equal(raw.drive.quickMode,'solo')
  assert.equal(raw.drive.webgl2,true)
  if(ride==='city')assert.equal(raw.drive.city,'keep')
  else assert.equal(raw.drive.arcade,true)
  await p.keyboard.down('ArrowUp')
  try{
    await p.waitForFunction(({ride,first})=>{
      const r=highwayReport()
      return r.speed>1&&(ride==='city'?r.city.z<first.z-8:r.metres>first.metres+8)
    },{ride,first:raw.drive})
    await p.keyboard.down('ArrowLeft')
    try{
      await p.waitForFunction(({ride, first})=>{const r=highwayReport();return (ride==='city'?r.city.x:r.x)<first.x-.18},{ride,first:raw.drive})
    }finally{await p.keyboard.up('ArrowLeft')}
  }finally{await p.keyboard.up('ArrowUp')}
  const drove=await p.evaluate(()=>{const r=highwayReport();return {x:r.city?.x??r.x,z:r.city?.z??null,metres:r.metres,speed:r.speed,hits:r.hits,lost:r.lost,mode:r.phase}})
  assert.equal(drove.lost,false)
  assert.equal(drove.hits,raw.drive.hits)
  assert.equal(drove.mode,'drive')
  assert.deepEqual(errs,[])
  const traffic=until=>Object.fromEntries(['all','js','css','wasm'].map(k=>{
    const rows=raw.resources.filter(([path,,end])=>end<until&&(k==='all'||path.endsWith('.'+k)))
    return [k,{count:rows.length,transferBytes:rows.reduce((s,r)=>s+r[3],0),encodedBytes:rows.reduce((s,r)=>s+r[4],0),decodedBytes:rows.reduce((s,r)=>s+r[5],0)}]
  }))
  const order=raw.resources.filter(([path])=>path.endsWith('.js')).sort((a,b)=>a[1]-b[1]).map(([path,start,end,transfer,encoded,decoded,initiator])=>{
    return {asset:pathKey(path),initiator,requested:start<=raw.b.buttons?'before-menu':start<=raw.b.pick?'menu':'drive',
      completed:end<=raw.b.buttons?'before-menu':end<=raw.b.pick?'menu':'drive',transfer,encoded,decoded,start:round(start),end:round(end)}
  })
  if(offline)assert(reqLog.length>0&&reqLog.every(x=>x.cache&&x.status===200),JSON.stringify(reqLog))
  if(deferred&&base===pairs.length-1){
    const lazy=order.filter(x=>x.asset.startsWith(deferred))
    if(ride==='arcade')assert.deepEqual(lazy,[],'Unplayed menu or first Arcade requested City visuals')
    else{
      assert.equal(lazy.length,1,JSON.stringify(order))
      assert.equal(lazy[0].requested,'drive','Before a real City click the City module must not be requested')
      if(offline)assert(reqLog.some(x=>x.path===lazy[0].asset&&x.cache&&x.status===200),JSON.stringify(reqLog))
    }
  }
  const receipt={index,mode,build:menu.build,phase:raw.drive,drove,unplayedMs:idleMs,dcl:round(raw.dcl),buttons:round(raw.b.buttons),menu:round(raw.b.menu),
    drive:round(raw.b.drive),clickToDrive:round(raw.b.drive-raw.b.pick),menuTraffic:traffic(raw.b.buttons),
    firstRenderedMenuTraffic:traffic(raw.b.menu),driveTraffic:traffic(raw.b.drive),reqLog,order,sw,cacheCount}
  results.push(receipt)
  console.log(JSON.stringify(receipt))
 }finally{await context.close()}
}
try{
 for(const root of pairs)servers.push(await preview({root,base:'/highway/',configFile:false,logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}}))
 for(let i=0;i<reps;i++)for(const [m,mode] of modes.entries())for(let r=0;r<pairs.length;r++)await run((i+m)%2===0?r:pairs.length-1-r,mode,i)
 const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)]
 for(const build of new Set(results.map(r=>r.build))){
  const rr=results.filter(r=>r.build===build)
  const cc=rr.filter(x=>!x.sw)
  console.log(JSON.stringify({summary:build,samples:rr.length,medianColdMenuMs:median(cc.map(r=>r.menu)),medianColdDclMs:median(cc.map(r=>r.dcl)),
    cases:rr.map(r=>({mode:r.mode,sw:r.sw,menuJs:r.menuTraffic.js,driveJs:r.driveTraffic.js,assets:r.order.map(o=>[o.asset,o.requested,o.completed]),clickToDrive:r.clickToDrive}))}))
 }
}catch(err){
 console.error(err.stack)
 process.exitCode=1
}finally{
 await browser.close()
 for(const server of servers)await server.close()
}
