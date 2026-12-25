// npm run build && node tests/local-pass-records-live.mjs
// Test-only device storage plus the real packaged Downhill flow. No remote
// writes, and no fabricated results leave the isolated browser profile.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {mountainRoute,passStorageKey} from '../src/mountain-contract.js'

const index=process.argv.includes('--cathedral')?15:14,route=mountainRoute(index)
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
const [url]=server.resolvedUrls.local
const origin=new URL(url).origin,requests=[],errors=[]
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await context.route('**/*',r=>{
    const location=new URL(r.request().url())
    if(location.origin===origin&&r.request().method()==='GET')return r.continue()
    requests.push(location.pathname)
    return r.abort('blockedbyclient')
  })
  await context.routeWebSocket('**/*',s=>s.close())
  const card=(name,time)=>JSON.stringify({time:[{name,time,drift:0,handling:'sport',car:'Kaido'}],drift:[]})
  const key=(table,previous=false)=>passStorageKey(table,'all','standard',index,previous)
  const records=[[key('descent2'),card('Test driver',105000)],[key('ascent2'),card('Uphill profile',120000)],
    [key('descent2',true),card('Archive pilot',98000)]]
  await context.addInitScript(records=>{
    Object.defineProperty(navigator,'onLine',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',nick:'Test driver',
      muted:true,quality:'eco',handling:'sport',control:'touch',showLeader:false,
      graphics:{adaptiveQuality:false,target:'30',resolution:60,aa:'none',effects:'low'}}))
    for(const [key,value] of records)localStorage.setItem(key,value)
  },records)
  const page=await context.newPage()
  page.setDefaultTimeout(75000)
  page.on('pageerror',err=>errors.push(err.message))
  console.log('Boot '+route.name+' records fixture')
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  console.log('Menu drawn; launching '+route.name+' from Downhill')
  await page.locator('#downhill').tap()
  await page.locator('#summits nav [data-side="1"]').tap()
  const road=page.locator('#summits [data-route-id="'+route.id+'"]')
  if(index===15){
    assert.equal(route.layout,3);assert.equal(route.previousLayout,2)
    const paths=await road.locator('svg polyline').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('points')))
    assert.equal(paths.length,7,'central road and three paths across each of the two forks')
    assert.equal(new Set(paths).size,7)
    assert(paths.every(path=>path&&!path.includes('NaN')))
    if(process.env.CATHEDRAL_MAP_SHOT)await page.locator('#summits').screenshot({path:process.env.CATHEDRAL_MAP_SHOT})
  }
  await road.tap()
  await page.waitForFunction(name=>{
    const r=highwayReport()
    return r.phase==='drive'&&r.course?.name===name&&r.descent
  },route.name)
  assert.equal(await page.evaluate(()=>highwayReport().quickMode),'solo')
  assert.equal(await page.evaluate(()=>highwayReport().openLAN),false)
  const standings=page.locator('#passRanks')
  const scope=page.locator('#descentScope')
  const rows=page.locator('#descentBoard ol')
  await standings.tap()
  assert.equal(await scope.inputValue(),'local')
  assert.match(await rows.innerText(),/Test driver.*1:45\.000/s)
  assert.match(await page.locator('#personalSplits').innerText(),/Local best\s+1:45\.000/)
  assert.match(await page.locator('#descentBoard footer').innerText(),/on this device/)
  await page.locator('#descentBoard [data-sort="drift"]').tap()
  assert.match(await rows.innerText(),/clean slide/)
  await page.locator('#leaveDescent').tap()
  console.log('Current local result and empty Drift tab verified')
  // Reopen with the same accessible button by keyboard. A second native
  // touch can wait on the expensive in-game compositor in software WebGL.
  await standings.press('Enter')
  await page.locator('#descentBoard').waitFor()
  assert.equal(await page.locator('#descentBoard [data-sort="time"]').getAttribute('aria-pressed'),'true',
    'Reopening Local must not conceal a real time behind an empty Drift view')
  assert.match(await rows.innerText(),/Test driver/)
  await scope.selectOption('layout')
  assert.match(await rows.innerText(),/Archive pilot.*1:38\.000/s)
  assert(!await rows.getByText('Test driver',{exact:true}).count())
  assert.match(await page.locator('#descentBoard footer').innerText(),/Read-only/)
  assert(await page.locator('#localFilm').isHidden())
  await scope.selectOption('local')
  await page.locator('#descentBoard [data-dir="-1"]').tap()
  assert.match(await rows.innerText(),/Uphill profile.*2:00\.000/s)
  assert(!await rows.getByText('Archive pilot',{exact:true}).count())
  assert.deepEqual(await page.evaluate(records=>records.map(([key])=>[key,localStorage.getItem(key)]),records),records)
  assert(!requests.some(path=>path.includes('/records-v1/')), 'Solo never fetches a board for this route unless asked')
  assert.deepEqual(errors,[])
  console.log(route.name+': current downhill, current uphill and previous layout are isolated; Local timing is visible, no Global access.')
}finally{
  await browser?.close()
  await server.close()
}
