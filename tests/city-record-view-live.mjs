import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {preview} from 'vite'
import {carAt} from '../src/city/record-identity.js'
import {City,floorAt} from '../src/city/drive.js'
import {elevation} from '../src/city/atlas.js'
import {StreetRecorder} from '../src/leader-recorder.js'
import {physicalCityTitle} from './support/public-rotation-fixture.mjs'

// Build with npm run build, then hold real UI requests and complete
// them out of order. Neither scores nor ghost traffic reach a public Worker.
const root=process.env.HIGHWAY_TEST_ROOT||fileURLToPath(new URL('../',import.meta.url))
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch(process.platform==='win32'?{channel:'chromium'}:
    {args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const context=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  const rows=(kind)=>[{name:kind==='jump'?'Jump Leader':'Speed Leader',value:1800,weather:'clear'}]
  const film='00000000-0000-0000-0000-000000000001'
  const replacement='00000000-0000-0000-0000-000000000002'
  const newLeader={name:'New jump leader',value:1900,weather:'clear',handling:'sport',car:carAt(0)}
  const {bytes:clip,player:finished}=physicalCityTitle(City,floorAt,elevation,StreetRecorder)
  assert(Math.abs(finished.tumblePitch)>3.10)
  const headers={'access-control-allow-origin':'*'}
  const requests={},boards={}
  const key=url=>{
    const u=new URL(url)
    if(!u.pathname.includes('/records-v1/'))return ''
    return u.pathname.split('/')[2]+(u.searchParams.get('ghost')?' tape':' board')
  }
  await context.route('**/*',r=>{
    const raw=r.request().url(),name=key(raw)
    if(name){
      assert.equal(r.request().method(),'GET')
      if(name.endsWith('board'))boards[name]=(boards[name]??0)+1
      if(name==='slalom board'||name.endsWith('tape')||name==='jump board'&&boards[name]===3){
        (requests[name]??=[]).push(r)
        return
      }
      const kind=name.split(' ')[0]
      return r.fulfill({headers,json:{rows:rows(kind),overall:rows(kind),ghosts:{value:film}}})
    }
    return new URL(raw).origin===origin?r.continue():r.abort()
  })
  await context.routeWebSocket('**/*',socket=>socket.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'onLine',{value:false})
    Object.defineProperty(navigator,'standalone',{value:true})
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,
      control:'touch',view:'chase',graphics:{saver:true}}))
  })
  const page=await context.newPage()
  page.setDefaultTimeout(75000)
  const errors=[]
  page.on('console',m=>{if(m.type()==='error'&&/City scene setup failed|Shader Error|GL_OUT_OF_MEMORY/.test(m.text()))console.error(m.text())})
  page.on('pageerror',error=>errors.push(error.message))
  const el=id=>page.locator('#'+id)
  const tab=kind=>page.locator('#bookTabs [data-kind="'+kind+'"]')
  const watch=el('bookWatch')
  async function waitFor(name,n=1){
    for(let i=0;i<300&&!requests[name]?.[n-1];i++)await new Promise(r=>setTimeout(r,20))
    assert.ok(requests[name]?.[n-1],name+' #'+n+' not requested')
    return requests[name][n-1]
  }
  async function complete(name,response,n=1){
    const path=(await waitFor(name,n)).request().url()
    const received=page.waitForResponse(r=>r.url()===path)
    await requests[name][n-1].fulfill({headers,...response})
    await received
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  }
  await page.goto(url)
  await page.waitForFunction(()=>window.highwayReport?.().draws>0)
  console.log('Menu drawn')
  await el('city').tap()
  try{await page.waitForFunction(()=>highwayReport().phase==='drive'&&!!highwayReport().city)}
  catch(e){
    console.error('City entry:',await page.evaluate(()=>({phase:highwayReport().phase,city:document.getElementById('city')?.innerText,busy:document.getElementById('city')?.disabled,notice:document.querySelector('#toast')?.innerText,dialog:document.querySelector('dialog[open]')?.id})),errors)
    throw e
  }
  console.log('Local City entered')
  await el('cityStop').tap()
  await el('bookView').tap()
  await tab('radar').tap()
  await page.locator('#bookFilters [data-scope="all"]').tap()
  await watch.filter({hasText:'Speed Leader'}).tap()
  await waitFor('radar tape')
  console.log('First tape held')
  await tab('jump').tap()
  await watch.filter({hasText:'Jump Leader'}).tap()
  await waitFor('jump tape')
  assert.equal(await watch.isDisabled(),true)
  await complete('radar tape',{status:404,body:''})
  const afterOldWatch={disabled:await watch.isDisabled(),label:await watch.textContent()}
  await complete('jump tape',{status:503,body:''})
  assert.equal(await watch.isEnabled(),true)
  assert.equal(await watch.textContent(),'Recording unavailable · Retry')
  assert.equal(boards['radar board'],1,'stale selection never re-fetches its board')
  assert.equal(boards['jump board'],1,'transient errors allow manual retry, not an automatic refresh')
  await tab('slalom').tap()
  await waitFor('slalom board')
  await el('passView').tap()
  await complete('slalom board',{json:{rows:[{name:'Late Guest',value:8000,weather:'clear'}],
    overall:[{name:'Late Guest',value:8000,weather:'clear'}]}})
  const leftRecords={rows:await el('bookRows').textContent(),watchHidden:await watch.evaluate(button=>button.hidden),
    passes:await el('passView').getAttribute('aria-pressed')}
  assert.deepEqual(afterOldWatch,{disabled:true,label:'Loading drive…'})
  assert.deepEqual(leftRecords,{rows:'',watchHidden:true,passes:'true'})
  await el('bookView').tap()
  await page.locator('#bookFilters [data-scope="all"]').tap()
  await tab('jump').tap()
  await watch.filter({hasText:'Jump Leader'}).tap()
  await complete('jump tape',{status:404,body:''},2)
  await complete('jump board',{json:{rows:[newLeader],overall:[newLeader],ghosts:{value:replacement}}})
  const moved=await waitFor('jump tape',3)
  assert.equal(new URL(moved.request().url()).searchParams.get('id'),replacement,'watch fetches only the current winner')
  await complete('jump tape',{status:200,contentType:'application/octet-stream',body:Buffer.from(clip)},3)
  await page.waitForFunction(()=>highwayReport().replay?.leader==='New jump leader')
  assert.equal(boards['jump board'],3,'one additional board read after the old film is retired')
  console.log(JSON.stringify({afterOldWatch,leftRecords,freshLeader:'New jump leader',requests:boards,errors}))
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  await server.close()
}
