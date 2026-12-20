// Production HTML, real touch steering/acceleration and visible map controls.
// Each fixture changes only the starting parking spot, not discovery state.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {climbs} from '../src/city/climbs.js'
import {elevation} from '../src/city/atlas.js'

const root=fileURLToPath(new URL('../',import.meta.url)),legacy=climbs.slice(0,8).map(g=>g.id)
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
let browser
try{
  browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']})
  for(const g of climbs.slice(8)){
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
    const park={x:g.x,z:g.z-g.dir*3,azimuth:g.dir>0?Math.PI:0,altitude:elevation(g.x,g.z-g.dir*3),spot:'glass',ridge:0,climb:0}
    await ctx.addInitScript(({park,legacy})=>{
      Object.defineProperty(navigator,'onLine',{value:false});Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
      localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
        view:'chase',control:'touch',handling:'sport',weather:'clear',cityPark:park,showLeader:false,
        graphics:{target:'30',adaptiveQuality:false,resolution:60,effects:'low',shadows:'off',reflections:'simple'}}))
      if(!localStorage.getItem('highway.city.explore1'))localStorage.setItem('highway.city.explore1',legacy.join('|'))
    },{park,legacy})
    const el=id=>page.locator('#'+id),row=el('passList').locator('button').nth(g.index)
    const open=async()=>{await el('cityStop').tap();await el('passView').tap();await row.tap()}
    const launch=async()=>{await page.goto(url);await page.waitForFunction(()=>window.highwayReport?.().draws>0);await el('city').tap();await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)}
    try{
      await launch();console.log(g.number,'city open');await open()
      assert.equal(await el('passList').locator('button').count(),12)
      assert.equal(await row.locator('span').textContent(),'Hidden pass')
      assert.equal(await row.locator('b').textContent(),g.number)
      assert.equal(await el('passAside').locator('.passHeading span').textContent(),'8 / 12')
      assert.equal(await el('passAside').locator('strong').textContent(),g.clue)
      assert(await el('passPins').locator('button').nth(g.index).isHidden())
      assert(await el('passGuide').isDisabled())
      assert(await el('passSummit').isHidden())
      assert(await el('passStandings').isHidden())
      console.log(g.number,'clue checked');await el('leaveMap').tap()
      const touch=await ctx.newCDPSession(page),{x,y,width,height}=await el('gas').boundingBox()
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width/2,y:y+height/2}]})
      try{await page.waitForFunction(id=>localStorage.getItem('highway.city.explore1')?.split('|').includes(id),g.id)}
      finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
      assert.equal(await page.evaluate(()=>highwayReport().city.pass),g.name);console.log(g.number,'found')
      await launch();await open()
      assert.equal(await row.locator('span').textContent(),g.name)
      assert.equal(await el('passAside').locator('.passHeading span').textContent(),'9 / 12')
      assert(await el('passPins').locator('button').nth(g.index).isVisible())
      assert.equal(await el('passGuide').textContent(),'Guide')
      await el('passGuide').tap()
      await open()
      assert.equal(await el('passGuide').textContent(),'Clear guide')
      await el('passStandings').tap()
      assert.equal(await el('descentTitle').textContent(),g.name)
      assert.equal(await el('descentScope').inputValue(),'local')
      assert.equal(await el('descentScope').locator('option[value=layout]').isEnabled(),true)
      await el('leaveDescent').tap()
      if(!await el('cityMap').isVisible())await open()
      await el('passSummit').tap()
      await page.waitForFunction(name=>{const r=highwayReport();return r.phase==='drive'&&r.city?.pass===name&&r.city.climb>2400&&r.passStream?.resident>0&&!r.lost},g.name)
      assert.deepEqual(errors,[]);assert.deepEqual(forbidden,[])
      console.log(g.name+': 8/12 → 9/12 by touch; saved, guided, local board, Summit ↓')
    }catch(e){console.error(g.name,await page.evaluate(()=>({url:location.href,phase:window.highwayReport?.().phase,city:window.highwayReport?.().city,errors:document.body.innerText.slice(0,250)})).catch(()=>null),errors);throw e}finally{await ctx.close()}
  }
}finally{await browser?.close();await server.close()}
