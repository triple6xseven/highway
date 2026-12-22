// Run `CHROMIUM_EXECUTABLE=... node tests/zxc-raw-ui.mjs` (defaults to Playwright Chromium).
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {ruleset} from '../src/physics/version.js'
import {getSetup} from '../src/physics/profiles.js'
import {nominalTyreGrip} from '../src/garage-tyres.js'
const srv=await createServer({cacheDir:'.local/raw-vite',server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'})
await srv.listen()
let browser
try{
  const base=srv.resolvedUrls.local[0],origin=new URL(base).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());await ctx.routeWebSocket('**/*',ws=>ws.close())
  await ctx.addInitScript(()=>{Object.defineProperty(navigator,'onLine',{value:false});if(!localStorage.getItem('highway.afterglow.v1'))localStorage.setItem('highway.afterglow.v1',JSON.stringify({variant:31,quickMode:'solo',quality:'eco',handling:'pro',muted:true,graphics:{adaptiveQuality:false,aa:'none',target:'30'}}))})
  const page=await ctx.newPage(),errors=[];page.setDefaultTimeout(75000);page.on('pageerror',e=>errors.push(e.message))
  const tap=s=>{console.log('Tap',s);return page.locator(s).tap()},load=()=>page.waitForFunction(()=>window.highwayReport?.().draws>0),book=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('highway.afterglow.v1')))
  const workshop=async()=>{await tap('#openGarage');await tap('#garageTuning')},raw='#tunePresets [data-preset=zxc-raw]'
  console.log('Open',base);await page.goto(base);await load();await workshop()
  const parts='.setupNav [data-page=parts]',adjust='.setupNav [data-page=adjust]',quick='.setupNav [data-page=quick]',library='.setupNav [data-page=saved]'
  const checkGrip=async()=>{
    if(!await page.locator('.setupSummary').evaluate(n=>n.open))await tap('.setupSummary > summary')
    assert(await page.locator('#setupGrip').isVisible())
    const tune=(await book()).tuning[31],stock=nominalTyreGrip(getSetup(31)),fitted=nominalTyreGrip(getSetup(31,tune))
    const units=v=>v.toFixed(2)+' μ',keys=['frontLong','rearLong','frontCorner','rearCorner']
    const values=await page.locator('#setupGrip dd').allTextContents()
    assert.deepEqual(values,keys.map(k=>units(fitted[k])))
    assert.deepEqual(await page.locator('#setupGrip small').allTextContents(),keys.map(k=>{
      const delta=+(fitted[k]-stock[k]).toFixed(2);return delta?(delta>0?'+':'−')+units(Math.abs(delta)):'Stock'
    }))
    return values
  }
  await tap(parts)
  await page.locator('#tunePart-compound').selectOption('drag');const drag=await checkGrip()
  await page.locator('#tunePart-compound').selectOption('drift');const drift=await checkGrip()
  assert(+drag[0].split(' ')[0]>+drift[0].split(' ')[0])
  await tap(adjust);assert.equal(await page.locator('#tuneSystem').inputValue(),'tires');await tap('button[aria-label="Increase Grip balance"]');assert.notDeepEqual(await checkGrip(),drift)
  await tap(parts);await page.locator('#tuneSystem').selectOption('powertrain');await page.locator('#tunePart-engine').selectOption('2')
  await tap(quick);await tap(raw);assert.equal(await page.locator(raw).getAttribute('aria-pressed'),'true');assert.equal((await book()).tuning[31].parts.engine,2)
  const rawFigures=await checkGrip();await tap(parts);assert(await page.locator('#rawPartsNote').isVisible());assert(!await page.locator('#tunePart-engine').isVisible())
  await tap(adjust);assert(await page.locator('#rawPartsNote').isVisible());assert(!await page.locator('#tuneFine-balance').isVisible())
  assert.match(await page.locator('#setupActive').textContent(),/ZXC Raw/i)
  assert.match(await page.locator('#setupInstalled').textContent(),/Stock/i)
  await tap(library);await page.locator('#setupName').fill('Raw + parked drift');await tap('#setupSave');assert.equal(await page.locator('#setupSlot option').count(),1)
  await tap(quick);await tap('#next');assert(!await page.locator(raw).isVisible());await tap('#prev');assert(await page.locator(raw).isVisible())
  await tap('#tunePresets [data-preset=street]');await tap(parts);assert.equal(await page.locator('#tunePart-engine').inputValue(),'2')
  await page.locator('#tuneSystem').selectOption('tires');assert.equal(await page.locator('#tunePart-compound').inputValue(),'drift')
  await tap(library);await tap('#setupLoad');assert.deepEqual(await checkGrip(),rawFigures);assert.equal((await book()).tuning[31].custom.balance,1)
  await tap('.setupNav [data-page=quick]');await tap(raw);await tap('#select');await page.reload();await load();await tap('#arcade');await page.waitForFunction(()=>highwayReport().phase==='drive')
  const report=await page.evaluate(()=>highwayReport());assert.equal(report.setup.preset,'zxc-raw');assert.equal(report.setup.name,'ZXC mobile');assert.equal(report.handling,'pro');assert.equal(report.ruleset,ruleset)
  // Input physics is covered against historical trajectories in zxc-raw.test.js;
  // this touch test covers selection, durability and installation in the live HUD.
  assert(await page.locator('#hud').isVisible());assert.deepEqual(errors,[])
  console.log('PASS touch landscape: installed engine retained, ZXC-only Raw selection, parked parts, reload and live Pro Highway launch')
}finally{await browser?.close();await srv.close()}
