// npm run build && node tests/city-vista-map-live.mjs [--shots=.local/scenic-map] [--expect-previews]
// A local packaged game only. No account, production network, or phone FPS claim.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {elevation} from '../src/city/atlas.js'

const root=fileURLToPath(new URL('../',import.meta.url))
const shots=process.argv.find(s=>s.startsWith('--shots='))?.slice(8)
const expectPreviews=process.argv.includes('--expect-previews')
const expected=process.argv.find(s=>s.startsWith('--expect='))?.slice(9)
const cases=[
  {id:'windglass',name:'Windglass Reach',heading:'Northbound',zone:2,x:846,z:-921,arrival:'translate(1926 159) rotate(0)'},
  {id:'copper',name:'Copper Canopy',heading:'Southbound',zone:5,x:837,z:256,arrival:'translate(1917 1336) rotate(180)'},
  {id:'moonchalk',name:'Moonchalk Basin',heading:'Southbound',zone:8,x:717,z:743,arrival:'translate(1797 1823) rotate(180)'}
]
if(shots)await mkdir(shots,{recursive:true})
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [addr]=server.resolvedUrls.local,origin=new URL(addr).origin
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:
    {args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  const previews=new Set(),errors=[]
  await context.route('**/*',r=>{
    const url=new URL(r.request().url())
    if(url.origin!==origin)return r.abort('blockedbyclient')
    if(/vista-(windglass|copper|moonchalk).*\.webp$/.test(url.pathname))previews.add(url.pathname)
    return r.continue()
  })
  await context.routeWebSocket('**/*',s=>s.close())
  await context.addInitScript((altitude)=>{
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      control:'touch',weather:'clear',view:'chase',
      cityPark:{x:360,z:0,altitude,azimuth:Math.PI/2,spot:'glass',ridge:0},
      graphics:{target:'30',adaptiveQuality:false,resolution:60,effects:'low',shadows:'off',reflections:'simple'}}))
  },elevation(360,0))
  const page=await context.newPage()
  page.setDefaultTimeout(45000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',message=>{
    if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push(message.text())
  })
  const el=id=>page.locator('#'+id),tap=id=>el(id).tap()
  const pin=id=>page.locator('[data-vista-pin="'+id+'"]')
  const field=id=>page.locator('[data-vista-field="'+id+'"]')
  const district=id=>page.locator('#districtGrid > [data-zone="'+id+'"]')
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{polling:100})
  const report=()=>page.evaluate(()=>{const r=highwayReport()
    return {phase:r.phase,city:r.city,hits:r.hits,speed:r.speed,warps:r.warps}
  })
  await page.goto(addr,{waitUntil:'domcontentloaded'})
  await wait(()=>window.highwayReport?.().draws>0)
  const loaded=await page.evaluate(()=>highwayReport().build)
  assert.match(loaded,/^(?:local|[0-9a-f]{10})$/)
  if(expected)assert.equal(loaded,expected)
  await tap('city')
  await wait(()=>highwayReport().phase==='drive'&&!!highwayReport().city)
  console.log('Vista map: City ready')
  await tap('cityStop')
  assert(await el('mapVistaFields').isVisible())
  assert.equal(await el('mapView').getAttribute('aria-pressed'),'true')
  assert.equal(previews.size,0,'No scenic photo is fetched before selection')
  for(const {id,name} of cases)assert(await pin(id).isVisible()&&(await pin(id).getAttribute('aria-label'))===name)
  async function selected(v){
    for(const c of cases)assert.equal(await pin(c.id).getAttribute('aria-pressed'),String(v.id===c.id))
    assert(await field(v.id).evaluate(g=>g.classList.contains('isSelected')))
    assert.equal(await page.locator('[data-vista-entry="'+v.id+'"]').getAttribute('transform'),v.arrival)
    assert.equal(await page.locator('#mapSites [data-spot="'+v.id+'"]').getAttribute('aria-pressed'),'true')
    assert.match(await el('mapVistaEntry').textContent(),new RegExp(v.heading+' street entry'))
    assert(await el('mapVistaEntry').isVisible()&&await el('mapTarget').isHidden())
    assert(await el('markSpot').isVisible()&&await el('spotRecords').isHidden())
    if(expectPreviews){
      await el('mapVistaPreview').scrollIntoViewIfNeeded()
      await wait(()=>{const i=document.getElementById('mapVistaPreview');return !i.hidden&&i.complete&&i.naturalWidth>0})
      assert.match(await el('mapVistaPreview').getAttribute('alt'),new RegExp(v.name))
      assert.deepEqual(await el('mapVistaPreview').evaluate(i=>[i.naturalWidth,i.naturalHeight]),[400,160])
    }else if(await el('mapVistaPreview').isHidden()){
      assert.equal(await el('mapVistaPreview').getAttribute('src'),null,'No broken URL for an absent photo')
    }
  }

  // Native keyboard focus and activation do not teleport or start a run.
  await district(8).focus()
  await page.keyboard.press('Tab')
  assert(await pin('windglass').evaluate(b=>b===document.activeElement))
  const before=await report()
  await page.keyboard.press('Enter')
  await selected(cases[0])
  assert(await pin('windglass').evaluate(b=>b===document.activeElement))
  const keyboard=await report()
  assert.equal(keyboard.warps,before.warps)
  assert.equal(keyboard.city.spot,before.city.spot)
  assert(keyboard.city.map)
  await pin('copper').focus()
  await page.keyboard.press('Space')
  await selected(cases[1])

  for(const [w,h] of [[896,414],[844,390],[568,320],[480,270],[414,896],[320,568]]){
    await page.setViewportSize({width:w,height:h})
    await el('districtGrid').scrollIntoViewIfNeeded()
    const bad=await el('districtGrid').evaluate(g=>{
      const chart=g.getBoundingClientRect()
      const inside=(r)=>r.left>=chart.left-.6&&r.top>=chart.top-.6&&r.right<=chart.right+.6&&r.bottom<=chart.bottom+.6
      const center=(el)=>{const b=el.getBoundingClientRect();return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)}
      return [...g.querySelectorAll(':scope > [data-zone], [data-vista-pin]')].flatMap(b=>{
        const target=center(b)
        const r=b.getBoundingClientRect()
        return r.width>0&&r.height>0&&inside(r)&&b.contains(target)?[]:[b.dataset.zone??b.dataset.vistaPin]
      })
    })
    assert.deepEqual(bad,[],w+'×'+h+' hidden or colliding map controls')
    console.log('Vista map: checking '+w+'×'+h)
    await district(8).tap()
    assert.equal(await district(8).getAttribute('aria-pressed'),'true')
    assert(await el('basilicaMapRoute').isVisible())
    await pin('moonchalk').tap()
    await selected(cases[2])
    assert(await el('basilicaMapRoute').isHidden(),'No unrelated bypass arrow on a vista card')
    if(shots&&(w===896||w===414)){
      await el('districtGrid').scrollIntoViewIfNeeded()
      await page.screenshot({path:path.join(shots,'city-vistas-'+w+'x'+h+'.png'),scale:'css',animations:'disabled'})
    }
  }
  for(const tab of ['passView','pinView','bookView','weatherView']){
    await tap(tab)
    assert(await el('mapVistaFields').isHidden()&&await el('mapVistaPins').isHidden())
    assert(await el('mapVistaEntry').isHidden())
    assert.equal(await page.locator('#mapSites [data-scenic]:visible').count(),0)
    if(tab==='pinView')assert.equal(await page.locator('#mapSites [aria-pressed=true][data-scenic]').count(),0)
    await tap('mapView')
    assert(await el('mapVistaFields').isVisible()&&await el('mapVistaPins').isVisible())
  }

  // A scenic street route is independent of score challenges, parking and warps.
  // This approach must take the signed South bypass around Skyglass.
  await tap('allowEvents')
  await pin('copper').tap()
  const guideStart=await report()
  assert.equal(guideStart.city.x,360)
  assert.equal(guideStart.city.z,0)
  assert.equal(await el('markSpot').textContent(),'Show street route')
  await tap('markSpot')
  await wait(()=>!document.getElementById('spotHint').hidden&&
    document.getElementById('spotHint').textContent.includes('Copper Canopy')&&
    document.getElementById('spotHint').textContent.includes('Turn left at junction'))
  assert(await el('cityRadar').isVisible())
  const guided=await report()
  assert.equal(guided.city.x,guideStart.city.x)
  assert.equal(guided.city.z,guideStart.city.z)
  assert.equal(guided.warps,guideStart.warps)
  assert.deepEqual(guided.city.discovered,guideStart.city.discovered)
  assert.equal(guided.city.target,'')
  await tap('cityStop')
  assert.equal(await pin('copper').getAttribute('aria-pressed'),'true')
  assert(await el('scenicStreetRoute').isVisible())
  assert.match(await page.locator('#scenicStreetRoute path').first().getAttribute('d'),/^M1440 1080L1440 1200M1440 1200L1920 1200/)
  assert.equal(await el('markSpot').textContent(),'Clear route')
  await tap('markSpot')
  await wait(()=>document.getElementById('spotHint').hidden)
  await tap('cityStop')
  await tap('allowEvents')

  // Select the real pinned views and enter with the existing Go now flow.
  for(const [i,v] of cases.entries()){
    console.log('Vista map: Go now → '+v.name)
    if(i)await tap('cityStop')
    await pin(v.id).tap()
    await selected(v)
    const pre=await report()
    await tap('travelSpot')
    await wait(({x,z,name})=>{const r=highwayReport();return r.phase==='drive'&&r.city&&!r.city.map&&
      Math.abs(r.city.x-x)<.25&&Math.abs(r.city.z-z)<.25&&r.city.target===''&&
      document.querySelector('#cityStop>span')?.textContent===name},v)
    const post=await report()
    assert.equal(post.city.target,'')
    assert.deepEqual(post.city.discovered,pre.city.discovered)
    assert.equal(post.hits,pre.hits)
    assert(!post.city.pass&&!post.city.daily)
  }
  // At the actual Moonchalk street entry, the navigation cue clears by
  // proximity rather than turning a scenic drive into a scored gate.
  await tap('cityStop')
  await pin('moonchalk').tap()
  await tap('markSpot')
  await wait(()=>document.getElementById('notice').textContent==='Arrived · Moonchalk Basin')
  assert.equal((await report()).city.target,'')
  // Last Light temporarily replaces Explore with a competitive map. Scenic
  // pins must not cover the arena or accept touch / focus during that mode.
  await tap('cityStop')
  await tap('lightOpen')
  await wait(()=>!document.getElementById('lightMinimap').hidden)
  await tap('lightMinimap')
  await wait(()=>document.getElementById('cityMap').classList.contains('heatMap'))
  assert(await el('mapVistaFields').isHidden()&&await el('mapVistaPins').isHidden())
  assert.equal(await page.locator('[data-vista-pin]:visible,#mapSites [data-scenic]:visible').count(),0)
  assert(await el('travelSpot').isDisabled())
  await tap('lightOpen')
  await tap('cityStop')
  assert(await el('mapVistaFields').isVisible()&&await el('mapVistaPins').isVisible())
  if(expectPreviews)assert.equal(previews.size,3)
  assert.deepEqual(errors,[])
  console.log(loaded+': 3 City vista pins, road-entry guides, six responsive maps, keyboard and native Go now verified'+
    (expectPreviews?' with actual photos.':'.'))
}finally{
  await browser?.close()
  await server.close()
}
