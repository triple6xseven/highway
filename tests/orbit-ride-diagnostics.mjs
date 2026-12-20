import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {fileURLToPath} from 'node:url'
import {elevation} from '../src/city/atlas.js'
import {endpoint,columns,spikeColumns,version} from '../diagnostics/format.js'

// Actual built game, settled Orbit hold and an explicit, mocked Upload. Never contacts the inbox.
const root=process.argv.find(s=>s.startsWith('--root='))?.slice(7)??fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-webgl','--enable-unsafe-swiftshader',
  '--use-angle=swiftshader','--disable-dev-shm-usage','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
try{
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const ctx=await browser.newContext({...phone,viewport:{width:720,height:340},deviceScaleFactor:1,serviceWorkers:'block'})
  const bodies=[]
  const cors={'access-control-allow-origin':origin,'access-control-allow-methods':'POST','access-control-allow-headers':'Content-Type'}
  await ctx.route('**/*',r=>{
    const req=r.request()
    if(req.url()===endpoint){
      if(req.method()==='OPTIONS')return r.fulfill({status:204,headers:cors})
      assert.equal(req.method(),'POST')
      bodies.push(req.postData())
      return r.fulfill({status:200,headers:cors,json:{stored:true,serial:72}})
    }
    return new URL(req.url()).origin===origin?r.continue():r.abort('blockedbyclient')
  })
  await ctx.routeWebSocket('**/*',s=>s.close())
  await ctx.addInitScript(cityPark=>{
    window.reportNetwork=false
    Object.defineProperty(navigator,'onLine',{get:()=>window.reportNetwork})
    window.heldHitchAt=null
    document.addEventListener('click',event=>{
      if(event.target.id==='serverRecord'&&window.rideStart===undefined)window.rideStart=performance.now()
    },true)
    Object.defineProperty(navigator,'getGamepads',{value:()=>{
      if(window.triggerCityHitch){
        window.triggerCityHitch=false
        const start=performance.now()
        while(performance.now()-start<550){}
        window.heldHitchAt=performance.now()-window.rideStart
      }
      return []
    }})
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.capture=text}}})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      variant:0,view:'chase',control:'touch',handling:'sport',weather:'clear',cityPark,cityChallenges:false,showLeader:false,
      graphics:{adaptiveQuality:false,target:'30'}}))
    localStorage.setItem('highway.city.orbit1','1')
    localStorage.setItem('highway.afterglow.ride-tools.v1','1')
  },{x:-120,z:147,altitude:elevation(-120,147),azimuth:Math.PI,spot:'orbital',ridge:0,climb:0})
  const p=await ctx.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(45000)
  const el=id=>p.locator('#'+id),tap=id=>el(id).tap()
  await p.goto(url);await p.waitForFunction(()=>window.highwayReport?.().draws>0)
  await tap('city');await p.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  await tap('pause');await tap('helpTab');await tap('serverRecord');await tap('resume')
  await p.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().draws>0)
  await tap('cityStop');await tap('passView');await p.locator('#passList [data-pass="orbital-gauntlet"]').tap()
  await tap('passSummit');await p.waitForFunction(()=>highwayReport().phase==='orbit')
  const before=await p.evaluate(()=>performance.now()-window.rideStart)
  assert(Number.isFinite(before))
  await p.waitForTimeout(2800)
  const beforeReturn=await p.evaluate(()=>performance.now()-window.rideStart)
  await p.getByRole('button',{name:'Return to City',exact:true}).tap()
  await p.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().draws>0)
  const resumed=await p.evaluate(()=>performance.now()-window.rideStart)
  await p.waitForTimeout(450)
  await p.evaluate(()=>{window.triggerCityHitch=true})
  const hitch=await (await p.waitForFunction(()=>window.heldHitchAt)).jsonValue()
  await p.waitForTimeout(550)
  await tap('pause');await tap('helpTab');await tap('serverRecord');await tap('serverRideDetail')
  const clip=await p.evaluate(()=>JSON.parse(window.capture.split('\n').slice(1).join('\n')))
  assert.equal(bodies.length,0)
  await p.evaluate(()=>window.reportNetwork=true)
  await tap('serverSend');await p.waitForFunction(()=>document.querySelector('#serverRideStatus').textContent.includes('Log #72 saved'))
  assert.equal(bodies.length,1)
  const [meta,windows,spikes]=bodies[0].split('\n').map(JSON.parse)
  const w=(r,n)=>r[columns.indexOf(n)],get=(r,n)=>r[spikeColumns.indexOf(n)]
  const midpoint=(before+beforeReturn)/2
  const coveredOrbit=windows.some(r=>w(r,'ms')-w(r,'windowMs')<=midpoint&&w(r,'ms')>=midpoint)
  const resumedHitchGap=spikes.find(r=>get(r,'ms')>=hitch-100&&get(r,'gap10')>=4900)
  const localHitch=clip.spans.find(r=>r.drawAtMs>=hitch-100&&r.drawGapMs>=490)
  const crossing=gaps=>gaps.some(([end,gap])=>end-gap<=midpoint&&end>=midpoint)
  const wireCrossing=crossing(spikes.map(r=>[get(r,'ms'),get(r,'gap10')/10]))
  const localCrossing=crossing(clip.spans.map(r=>[r.drawAtMs,r.drawGapMs]))
  const result={build:meta[2],orbitHoldMs:Math.round(beforeReturn-before),resumedMs:Math.round(resumed),
    actualCityGapMs:resumedHitchGap?get(resumedHitchGap,'gap10')/10:null,localCityGapMs:localHitch?.drawGapMs??null,
    coveredOrbit,wireCrossing,localCrossing,windows:windows.length,wireVersion:meta[0],errors}
  console.log(JSON.stringify(result))
  assert.equal(meta[0],version)
  assert.equal(coveredOrbit,false,'No City coverage window is allowed to include the middle of the Orbit hold')
  assert.equal(wireCrossing,false,'The upload may not report a City hitch across Orbit')
  assert.equal(localCrossing,false,'Clipboard stages may not report a City hitch across Orbit')
  assert(resumedHitchGap&&localHitch,'Both reports should keep a real City delay after the handoff')
  assert.deepEqual(errors,[])
}finally{await Promise.all([browser.close(),server.close()])}
