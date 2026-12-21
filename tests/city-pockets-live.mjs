// npm run build && node tests/city-pockets-live.mjs [--shots=.local/pockets]
// From a detached acceptance checkout: add --root=/path/to/game --build
// Optional --expect=<build-id> checks the displayed release. All interactions
// use the shipping City UI. Desktop Chromium timings are not phone FPS data.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {mkdir,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {build,preview} from 'vite'
import {angle,street,wrap} from '../src/city/atlas.js'

const home=fileURLToPath(new URL('../',import.meta.url))
const flag=k=>process.argv.find(s=>s.startsWith('--'+k+'='))?.slice(k.length+3)
const root=path.resolve(flag('root')??home),shot=flag('shots')
const photos=shot&&path.resolve(shot)
const cases=[
  {id:'windglass',title:'Windglass Reach',zone:2,parent:'Signal East',anchor:'solstice',x:846,z:-921,azimuth:0,help:/survey fins/i},
  {id:'copper',title:'Copper Canopy',zone:5,parent:'Glassline',anchor:'giant',x:837,z:256,azimuth:Math.PI,help:/terraced roadside/i},
  {id:'moonchalk',title:'Moonchalk Basin',zone:8,parent:'Night Basilica',anchor:'astral',x:717,z:743,azimuth:Math.PI,help:/mineral terraces/i}
]
const land={width:896,height:414},portrait={width:414,height:896}
const preferences='highway.afterglow.v1'
let dist='dist',expected=flag('expect')
if(process.argv.includes('--build')){
  const sha=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim()
  process.env.GITHUB_SHA=sha
  expected??=sha.slice(0,10)
  dist=path.join(home,'.local','city-pockets-'+sha.slice(0,10))
  await build({root,configFile:path.join(root,'vite.config.js'),build:{outDir:dist,emptyOutDir:true},logLevel:'error'})
}
if(photos)await mkdir(photos,{recursive:true})
const server=await preview({root,base:'/highway/',logLevel:'error',build:{outDir:dist},preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [addr]=server.resolvedUrls.local
  const url=new URL(addr),nonce=randomUUID()
  url.searchParams.set('city-pockets-live',nonce)
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:
    {args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:land,deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===url.origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript(({nonce,preferences})=>{
    if(new URL(location.href).searchParams.get('city-pockets-live')!==nonce)return
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    if(!localStorage.getItem(preferences))localStorage.setItem(preferences,JSON.stringify({
      quickMode:'solo',quality:'high',muted:true,view:'chase',control:'touch',weather:'clear',
      graphics:{adaptiveQuality:false,resolution:65,target:'60',aa:'fxaa',effects:'low',shadows:'near',reflections:'simple'}
    }))
  },{nonce,preferences})
  const page=await context.newPage()
  const cdp=await context.newCDPSession(page)
  const errors=[]
  page.setDefaultTimeout(45000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',message=>{
    if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push(message.text())
  })
  const el=id=>page.locator('#'+id),tap=id=>el(id).tap()
  const wait=(fn,arg,timeout)=>page.waitForFunction(fn,arg,{polling:70,timeout})
  const report=()=>page.evaluate(()=>{
    const r=highwayReport()
    return {phase:r.phase,city:r.city,hits:r.hits,speed:r.speed,steer:r.steer,air:r.air,yaw:r.physics?.yaw,
      control:r.control,view:r.view,resolution:r.resolution,weather:r.weather.mode,
      draws:r.draws,triangles:r.triangles,resident:r.cityResident,cityBytes:r.cityStream.liveBytes,
      ticks:r.ticks,openLAN:r.openLAN,lost:r.lost}
  })
  const note=()=>el('cityStop').locator(':scope > span')
  const readExploration=()=>page.evaluate(()=>(localStorage.getItem('highway.city.explore1')??'').split('|').filter(Boolean))
  const readParking=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key))?.cityPark,preferences)
  const near=(a,b)=>Math.abs(wrap(a-b))<.25
  const facing=(a,b)=>Number.isFinite(a)&&Math.abs(angle(a-b))<.045
  async function ready(){
    await wait(()=>window.highwayReport?.().draws>0)
  }
  async function city(){
    await tap('city')
    await wait(()=>{
      const r=highwayReport()
      return r.phase==='drive'&&!!r.city&&!r.city.pass&&!r.openLAN&&r.draws>0
    })
  }
  async function arrived(v){
    await wait(({x,z,anchor,title})=>{
      const r=highwayReport(),label=document.querySelector('#cityStop > span')
      return r.phase==='drive'&&r.city&&!r.city.map&&!r.city.pass&&r.city.spot===anchor&&r.city.hangarRide===0&&
        Math.abs(r.city.x-x)<.25&&Math.abs(r.city.z-z)<.25&&r.speed<.2&&label?.textContent===title
    },v,22000).catch(async e=>{throw new Error(v.title+' did not arrive: '+JSON.stringify(await report()),{cause:e})})
    const r=await report()
    assert(facing(r.yaw,v.azimuth),v.title+' facing differs: '+r.yaw)
    assert.equal(r.view,'chase')
    assert.equal(r.control,'touch')
    assert(!r.lost&&!r.city.airborne&&r.draws>0&&r.triangles>0&&r.resident>0)
    return r
  }
  async function choose(v){
    await tap('cityStop')
    assert(await el('cityMap').isVisible())
    if(await el('mapView').getAttribute('aria-pressed')!=='true')await tap('mapView')
    const district=page.locator('#districtGrid [data-zone="'+v.zone+'"]')
    await district.tap()
    assert.equal(await district.getAttribute('aria-pressed'),'true')
    assert((await el('districtName').textContent()).startsWith(v.parent+' · '))
    const row=page.locator('#mapSites [data-spot="'+v.id+'"]')
    assert.equal(await row.textContent(),'◈ '+v.title)
    await row.tap()
    assert.equal(await row.getAttribute('aria-pressed'),'true')
    assert.match(await el('siteTip').textContent(),v.help)
    assert(await el('spotRecords').isHidden())
    assert(await el('markSpot').isVisible())
    assert.equal(await el('markSpot').textContent(),'Show street route')
    assert.equal(await el('travelSpot').textContent(),'Go now')
    const from=await report()
    await tap('travelSpot')
    assert(await el('cityMap').isHidden())
    const r=await arrived(v)
    assert.equal(r.city.target,'',v.title+' unexpectedly started its parking anchor challenge')
    assert.deepEqual(r.city.discovered,from.city.discovered,v.title+' completed a challenge on arrival')
    await wait(title=>(localStorage.getItem('highway.city.explore1')??'').split('|').includes(title),v.title,10000)
    return r
  }
  async function safeHUD(v){
    assert(await note().isVisible())
    assert.equal(await note().textContent(),v.title)
    const b=await note().evaluate(n=>{
      const r=n.getBoundingClientRect(),owner=n.closest('#cityStop').getBoundingClientRect()
      return {viewport:[innerWidth,innerHeight],rect:[r.x,r.y,r.width,r.height],clipped:n.scrollWidth>n.clientWidth+1,
        within:r.width>0&&r.height>0&&r.left>=0&&r.top>=0&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5&&r.right<=owner.right+.5}
    })
    assert(b.within&&!b.clipped,v.title+' clipped HUD label: '+JSON.stringify(b))
    return b
  }
  async function capture(v,orientation){
    const hud=await safeHUD(v)
    const r=await arrived(v)
    assert.equal(r.weather,'clear')
    if(photos)await page.screenshot({path:path.join(photos,v.id+'-'+orientation+'.png'),scale:'css',animations:'disabled'})
    return {orientation,hud,resolution:r.resolution,draws:r.draws,triangles:r.triangles,resident:r.resident,tileBytes:r.cityBytes}
  }
  async function assertParking(v){
    await tap('pause')
    await wait(()=>highwayReport().phase==='pause')
    const p=await readParking(),r=await report()
    assert.equal(p?.spot,v.anchor)
    assert.equal(p?.vista,v.id)
    assert(near(p.x,v.x)&&near(p.z,v.z)&&facing(p.azimuth,v.azimuth)&&Math.abs(p.altitude-r.city.y)<.05,
      v.title+' wrong saved ordinary parking pose: '+JSON.stringify(p))
    assert(!p.ridge)
    await tap('resume')
    await arrived(v)
  }
  async function held(id,body){
    const box=await el(id).boundingBox()
    assert(box&&box.width>0&&box.height>0)
    const x=box.x+box.width/2,y=box.y+box.height/2
    assert(await el(id).evaluate((b,{x,y})=>b.contains(document.elementFromPoint(x,y)),{x,y}),id+' is not touch accessible')
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]})
    try{return await body()}
    finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  }
  async function touchRoad(v){
    const start=await report(),sign=v.azimuth?-1:1
    const straight=await held('gas',async()=>{
      await wait(({z,sign})=>{
        const r=highwayReport()
        return r.phase==='drive'&&r.city&&!r.city.map&&sign*(z-r.city.z)>13&&r.speed>6
      },{z:v.z,sign},12000)
      return report()
    })
    const steered=await held('left',async()=>{
      await wait(yaw=>{
        const r=highwayReport(),d=r.physics?.yaw-yaw
        return r.phase==='drive'&&r.speed>2&&r.steer<-.075&&Math.atan2(Math.sin(d),Math.cos(d))<-.016
      },straight.yaw,8000)
      return report()
    })
    for(const r of [straight,steered]){
      assert.equal(r.city.spot,v.anchor)
      assert.equal(r.hits,start.hits,v.title+' unexpectedly hit a solid')
      assert.equal(r.city.breaks,start.city.breaks,v.title+' unexpectedly hit a prop')
      assert(!r.city.pass&&r.air<.3&&street(r.city.x,r.city.z)<11,v.title+' left the paved avenue')
    }
    return {forward:sign*wrap(v.z-straight.city.z),steer:steered.steer,yawChange:angle(steered.yaw-straight.yaw),
      speed:steered.speed,roadOffset:street(steered.city.x,steered.city.z),addedHits:steered.hits-start.hits}
  }
  await page.goto(url.href,{waitUntil:'domcontentloaded'})
  await ready()
  const loaded=await page.evaluate(()=>highwayReport().build)
  if(expected)assert.equal(loaded,expected)
  await city()
  const rows=[]
  for(const v of cases){
    await choose(v)
    await assertParking(v)
    const scenes=[await capture(v,'landscape')]
    if(v.id==='windglass'){
      await page.setViewportSize(portrait)
      await wait(()=>innerHeight>innerWidth&&highwayReport().resolution[1]>highwayReport().resolution[0])
      scenes.push(await capture(v,'portrait'))
    }
    const driving=await touchRoad(v)
    if(v.id==='windglass'){
      await page.setViewportSize(land)
      await wait(()=>innerWidth>innerHeight&&highwayReport().resolution[0]>highwayReport().resolution[1])
    }
    rows.push({id:v.id,scenes,driving})
    if(photos)await writeFile(path.join(photos,'report.json'),JSON.stringify({loaded,rows},null,2))
    console.log(v.title+' '+JSON.stringify({scenes,driving}))
  }
  const saved=await readExploration()
  for(const v of cases)assert(saved.includes(v.title),v.title+' missing from saved exploration')
  // Verify a new real solo City session restores the same authored pose,
  // not the legacy anchor's own spawn address (or a challenge checkpoint).
  const final=cases.at(-1)
  await choose(final)
  await tap('pause')
  await tap('home')
  await wait(()=>highwayReport().phase==='menu')
  await city()
  assert.equal((await arrived(final)).city.target,'','Restored vista armed a legacy objective')
  await tap('cityStop')
  assert.equal(await page.locator('#mapSites [data-spot="'+final.id+'"]').getAttribute('aria-pressed'),'true')
  await tap('leaveMap')
  const copper=cases[1]
  const edgeStart=await choose(copper)
  // The headless browser can coast many metres between a screenshot and
  // the next Playwright call. Capture actual label changes in-page instead.
  await page.evaluate(()=>{
    const label=document.querySelector('#cityStop > span')
    const samples=[]
    const read=()=>{
      const name=label.textContent
      if(samples.length>=12||samples.at(-1)?.name===name)return
      const {city,speed}=highwayReport()
      samples.push({name,z:city.z,speed})
    }
    const observer=new MutationObserver(read)
    read()
    observer.observe(label,{childList:true,characterData:true,subtree:true})
    window.__pocketBoundary=()=>{observer.disconnect();return samples}
  })
  const edgeEnd=await held('gas',async()=>{
    await wait(()=>highwayReport().city?.z>=375,undefined,24000)
    return report()
  })
  const crossing=await page.evaluate(()=>window.__pocketBoundary())
  const expectedNames=['Copper Canopy','Glassline','Night Basilica']
  assert.deepEqual(crossing.slice(0,3).map(row=>row.name),expectedNames)
  assert(crossing[1].z>=330&&crossing[1].z<363&&crossing[2].z>=355&&crossing[2].z<376)
  assert(edgeEnd.city.z>=375&&street(edgeEnd.city.x,edgeEnd.city.z)<10.64&&!edgeEnd.city.pass&&!edgeEnd.lost)
  assert.equal(edgeEnd.hits,edgeStart.hits)
  assert.equal(edgeEnd.city.breaks,edgeStart.city.breaks)
  if(photos)await page.screenshot({path:path.join(photos,'copper-approach-exit.png'),scale:'css',animations:'disabled'})
  if(photos)await writeFile(path.join(photos,'report.json'),JSON.stringify({loaded,rows,crossing},null,2))
  console.log('Copper boundary '+JSON.stringify(crossing))
  assert.deepEqual(errors,[])
  console.log(loaded+': 3 Explore vistas, persisted positions/facing/names, touch driving and both orientations verified.')
}finally{
  await browser?.close()
  await server.close()
}
