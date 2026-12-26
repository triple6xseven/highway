// Production HTML, real touch steering/acceleration and visible map controls.
// Each fixture parks near the entrance for real discovery, then on a
// public street for route guidance. It never writes the new discovery ID.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {climbs} from '../src/city/climbs.js'
import {elevation} from '../src/city/atlas.js'
import {mouthHeight} from '../src/city/ridge-road.js'
import {createPassStreetApproach,passStreetEntry} from '../src/city/pass-street-guide.js'
import {scenicRouteSvg} from '../src/city/scenic-route.js'

const root=fileURLToPath(new URL('../',import.meta.url)),legacy=climbs.slice(0,8).map(g=>g.id)
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
let browser
try{
  browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  const cases=process.argv.includes('--kestrel-apron')?climbs.filter(g=>g.id==='ridge9'):process.argv.includes('--extended')?climbs.slice(11):climbs.slice(8,11)
  for(const g of cases){
    const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
    const ctx=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
    const page=await ctx.newPage(),errors=[],forbidden=[]
    page.setDefaultTimeout(45000)
    page.on('pageerror',err=>errors.push(err.message))
    page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
    await ctx.route('**/*',r=>{
      const u=new URL(r.request().url())
      if(u.pathname.includes('/records-v1/')&&u.pathname.endsWith('/'+g.index))forbidden.push(u.pathname)
      return u.origin===origin?r.continue():r.abort('blockedbyclient')
    })
    await ctx.routeWebSocket('**/*',s=>s.close())
    // An ordinary saved City park inside the open Kestrel flare used to
    // drive completely under the rendered road. Keep the others as direct
    // street crossings, and stay off the optional summit shortcut lane.
    const inset=g.id==='ridge9',px=g.x-(inset?2*g.dir:0),pz=g.z+g.dir*(inset?2:-3)
    const park={x:px,z:pz,azimuth:g.dir>0?Math.PI:0,altitude:elevation(px,pz),spot:'glass',ridge:0,climb:0}
    const turnoff=passStreetEntry(g),streetX=turnoff.x-36
    const streetPark={x:streetX,z:turnoff.z,azimuth:Math.PI/2,altitude:elevation(streetX,turnoff.z),spot:'glass',ridge:0,climb:0}
    const plan=p=>createPassStreetApproach({city:true,player:p,warps:0},g)
    assert.equal(plan(park),null,'The discovery fixture is on the apron, outside the public street graph')
    const leg=plan(streetPark)?.leg
    assert.deepEqual(leg?.points,[[streetPark.x,streetPark.z],[turnoff.x,turnoff.z]],'The guide fixture joins the actual public turnoff lane')
    await ctx.addInitScript(({park,streetPark,legacy})=>{
      Object.defineProperty(navigator,'onLine',{value:false});Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
      const cityPark=new URLSearchParams(location.search).has('street-guide-fixture')?streetPark:park
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
        view:'chase',control:'touch',handling:'sport',weather:'clear',cityPark,showLeader:false,
        graphics:{target:'30',adaptiveQuality:false,resolution:60,effects:'low',shadows:'off',reflections:'simple'}}))
      if(!localStorage.getItem('highway.city.explore1'))localStorage.setItem('highway.city.explore1',legacy.join('|'))
    },{park,streetPark,legacy})
    const el=id=>page.locator('#'+id),row=el('passList').locator('button').nth(g.index)
    const open=async()=>{
      await el('cityMap').waitFor({state:'hidden',timeout:8000})
      await el('cityStop').tap();await el('passView').tap();await row.tap()
    }
    const launch=async(street=false)=>{
      const start=new URL(url)
      if(street)start.searchParams.set('street-guide-fixture','1')
      await page.goto(start.href)
      await page.waitForFunction(()=>window.highwayReport?.().draws>0)
      await el('city').tap()
      await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city,null,{timeout:150000})
    }
    const position=()=>page.evaluate(()=>{const r=highwayReport();return [r.city.x,r.city.z,r.warps]})
    try{
      await launch();console.log(g.number,'city open');await open()
      assert.equal(await el('passList').locator('button').count(),17)
      assert.equal(await row.locator('span').textContent(),'Hidden pass')
      assert.equal(await row.locator('b').textContent(),g.number)
      assert.equal(await el('passAside').locator('.passHeading span').textContent(),'8 / 17')
      assert.equal(await el('passAside').locator('strong').textContent(),g.clue)
      assert(await el('passPins').locator('button').nth(g.index).isHidden())
      assert(await el('passGuide').isDisabled())
      assert(await el('passSummit').isHidden())
      assert(await el('passStandings').isHidden())
      console.log(g.number,'clue checked');await el('leaveMap').tap()
      await el('cityMap').waitFor({state:'hidden',timeout:8000})
      const touch=await ctx.newCDPSession(page),{x,y,width,height}=await el('gas').boundingBox()
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width/2,y:y+height/2}]})
      try{
        if(inset){
          // Wait on signed world position, not a discovery flag or the
          // expected branch: the original failure also travels this far.
          const h=await page.waitForFunction(({z,dir})=>{
            const r=highwayReport()
            if(r.city&&(r.city.z-z)*dir>=27)return {x:r.city.x,z:r.city.z,y:r.city.y,
              pass:r.city.pass,air:r.city.airborne,climb:r.city.climb,draws:r.draws}
          },{z:g.z,dir:g.dir},{polling:'raf'})
          const pose=await h.jsonValue();await h.dispose()
          assert.equal(pose.pass,g.name,'Wheels acquired the visible pass, not the City ground under it')
          assert(pose.climb>=26.9&&pose.climb<58&&!pose.air&&pose.draws>0)
          assert(Math.abs(pose.y-mouthHeight(g,(pose.z-g.z)*g.dir,pose.x))<.035,'Tyres match the pictured apron')
          console.log(g.name,'touch from inside flare',pose.climb.toFixed(2),'m, height',pose.y.toFixed(3))
        }
        await page.waitForFunction(id=>localStorage.getItem('highway.city.explore1')?.split('|').includes(id),g.id)
      }
      finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
      assert.equal(await page.evaluate(()=>highwayReport().city.pass),g.name);console.log(g.number,'found')
      await launch(true)
      const beforeGuide=await position()
      assert.deepEqual(beforeGuide.slice(0,2),[streetPark.x,streetPark.z])
      await open()
      assert.equal(await row.locator('span').textContent(),g.name)
      assert.equal(await el('passAside').locator('.passHeading span').textContent(),'9 / 17')
      assert(await el('passPins').locator('button').nth(g.index).isVisible())
      assert.equal(await el('passGuide').textContent(),'Guide')
      await el('passGuide').tap()
      await open()
      assert.equal(await el('passGuide').textContent(),'Clear guide')
      assert.deepEqual(await position(),beforeGuide,'A street guide must not move or warp the City driver')
      assert.equal(await el('scenicStreetRoute').locator('path').first().getAttribute('d'),scenicRouteSvg(leg.points))
      await el('passStandings').tap()
      assert.equal(await el('descentTitle').textContent(),g.name)
      assert.equal(await el('descentScope').inputValue(),'local')
      if(g.previousLayout)assert.equal(await el('descentScope').locator('option[value=layout]').isEnabled(),true)
      await el('leaveDescent').tap()
      if(!await el('cityMap').isVisible())await open()
      await el('passSummit').tap()
      await page.waitForFunction(name=>{const r=highwayReport();return r.phase==='drive'&&r.city?.pass===name&&r.city.climb>2400&&r.passStream?.resident>0&&!r.lost},g.name)
      assert.deepEqual(errors,[]);assert.deepEqual(forbidden,[])
      console.log(g.name+': 8/17 → 9/17 by touch; saved, guided, local board, Summit ↓')
    }catch(e){console.error(g.name,await page.evaluate(()=>({url:location.href,phase:window.highwayReport?.().phase,city:window.highwayReport?.().city,errors:document.body.innerText.slice(0,250)})).catch(()=>null),errors);throw e}finally{await ctx.close()}
  }
}finally{await browser?.close();await server.close()}
