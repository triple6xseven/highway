import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {createServer} from 'node:http'
import {tmpdir} from 'node:os'
import {extname,isAbsolute,join,relative,resolve,sep} from 'node:path'
import {copyFile,mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import {promisify} from 'node:util'
import {chromium,devices} from 'playwright'
import {build} from 'vite'

// Use real locally built offline releases. A loopback deployment switch
// creates a genuine installed/waiting browser worker. The game must keep
// presenting the loaded release until the client leaves the worker's scope.
const root=fileURLToPath(new URL('../',import.meta.url))
const scratch=resolve(tmpdir())
const tmp=await mkdtemp(join(scratch,'highway-build-status-'))
const leaf=relative(scratch,resolve(tmp))
assert(/^highway-build-status-[^\\/]+$/.test(leaf),'Temporary release directory escaped scratch space')
const now=Date.now()
const old={id:'a123456789',at:now-(2*86400+3*3600+4*60+5)*1000}
const next={id:'b987654321',at:now}
const latest={id:'c234567890',at:now+1000}
let server,browser,serving=old,repair
// This fixture holds a real response on purpose while Chromium injects
// native inputs. Give both sides of that specific test lease extra time;
// production Workers, the menu watchdog and the other fixtures are unchanged.
const workerRepairBudget=30000,menuRepairBudget=45000
function fixtureBudget(source,from,to){
  assert.equal(source.split(from).length,2,'Update fixture lost its single timer anchor: '+from)
  return source.replace(from,to)
}
const mime={
  '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.json':'application/json','.webmanifest':'application/manifest+json','.wasm':'application/wasm',
  '.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain'
}
async function prepare(label,buildInfo){
  const folder=join(tmp,label)
  buildInfo.dist=join(folder,'dist')
  await mkdir(join(folder,'scripts'),{recursive:true})
  await build({root,base:'./',logLevel:'error',define:{
    __HIGHWAY_RELEASE_AT__:JSON.stringify(buildInfo.at),
    __RIDE_BUILD__:JSON.stringify(buildInfo.id)
  },plugins:[{name:'loopback-build-status-fixture',enforce:'pre',transform(code,id){
    if(id.split('?')[0].replaceAll('\\','/').endsWith('/src/build-status.js'))
      return fixtureBudget(code,'},12000)','},'+menuRepairBudget+')')
  },transformIndexHtml(html){
    return html.replace(/<link\b[^>]*\brel=["'](?:preconnect|dns-prefetch)["'][^>]*>/gi,'')
  }}],build:{outDir:buildInfo.dist,emptyOutDir:true}})
  // Hash the locally built copies and exercise a real Worker controller.
  for(const name of ['LICENSE','scripts/offline.mjs','scripts/worker-legacy.js'])await copyFile(join(root,name),join(folder,name))
  const worker=await readFile(join(root,'scripts','worker.js'),'utf8')
  await writeFile(join(folder,'scripts','worker.js'),fixtureBudget(worker,
    '() => controller.abort(), 8000','() => controller.abort(), '+workerRepairBudget))
  await promisify(execFile)(process.execPath,[join(folder,'scripts','offline.mjs')],{cwd:folder})
  const [stamp,assets]=String(await readFile(join(buildInfo.dist,'sw.js'))).split('\n')
  buildInfo.version=JSON.parse(stamp.slice('const VERSION = '.length))
  buildInfo.assets=JSON.parse(assets.slice('const ASSETS = '.length))
}
try{
  await prepare('old',old)
  await prepare('next',next)
  await prepare('latest',latest)
  server=createServer(async (req,res)=>{
    const dest=new URL(req.url,'http://127.0.0.1')
    if(dest.pathname==='/highway/other-window'){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
      res.end('<!doctype html><title>Another Highway window</title>')
      return
    }
    const prefix='/highway/'
    if(!dest.pathname.startsWith(prefix)){res.writeHead(404).end();return}
    if (repair?.path===dest.pathname) {
      const transfer=repair
      transfer.arrived()
      await transfer.release
      res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'})
      res.end('export default "mixed release"')
      return
    }
    const dir=serving.dist
    try{
      const path=resolve(dir,decodeURIComponent(dest.pathname.slice(prefix.length))||'index.html')
      const traverses=relative(dir,path)
      if(!traverses||isAbsolute(traverses)||traverses==='..'||traverses.startsWith('..'+sep)){res.writeHead(404).end();return}
      const content=await readFile(path)
      res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream','Cache-Control':'no-store'})
      res.end(content)
    }catch{res.writeHead(404).end()}
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const origin='http://127.0.0.1:'+server.address().port
  const url=origin+'/highway/'
  browser=await chromium.launch(process.platform==='win32'?
    {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}:{args:['--enable-unsafe-swiftshader']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max']
  const context=await browser.newContext({...phone,viewport:{width:320,height:568},deviceScaleFactor:1})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'))
  await context.routeWebSocket('**/*',ws=>ws.close())
  await context.addInitScript(()=>{
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    const key='highway.afterglow.v1'
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({quickMode:'solo',quality:'eco',muted:true}))
  })
  const page=await context.newPage()
  page.setDefaultTimeout(60000)
  const errors=[],nav=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  page.on('framenavigated',frame=>{if(frame===page.mainFrame())nav.push(frame.url())})
  const el=id=>page.locator('#'+id)
  const ready=async()=>{
    await page.waitForFunction(()=>window.highwayReport?.().draws>0)
    assert.equal(await page.locator('#buildAge,#buildRevision,[role=timer]').count(),0)
  }
  async function identity(info){assert.equal(await page.evaluate(()=>highwayReport().build),info.id)}
  const button=el('buildStatus')
  async function layout(width,height){
    await page.setViewportSize({width,height})
    const accessible=await button.evaluate(node=>{
      const b=node.getBoundingClientRect(),at=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)
      const g=document.getElementById('grid').getBoundingClientRect()
      const overlap=g.x<b.right&&g.right>b.x&&g.y<b.bottom&&g.bottom>b.y
      return node.contains(at)&&!overlap&&b.x>=0&&b.y>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1&&b.height>=44
    })
    assert(accessible,width+'×'+height+' update button overlaps another control or is out of view')
  }

  await page.goto(url)
  await ready()
  await identity(old)
  assert(await button.isHidden(),'First install must not show a release notice')
  await page.evaluate(()=>localStorage.setItem('test.build-status.keep','saved'))
  await page.waitForFunction(async()=>(await navigator.serviceWorker.getRegistration())?.active?.state==='activated')
  await context.setOffline(true)
  const cached=await page.reload({waitUntil:'domcontentloaded'})
  assert(cached?.ok()&&cached.fromServiceWorker(),'Old build did not boot offline')
  await ready();await identity(old)
  assert(await button.isHidden(),'Offline is not a waiting update')
  await context.setOffline(false)

  const before=nav.length
  serving=next
  // Model returning to the same Home Screen document. Don't navigate or
  // explicitly call registration.update(): that would mask a stale menu.
  await page.evaluate(()=>{
    window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))
    window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
  })
  await button.waitFor({state:'visible'})
  assert.equal(await button.locator('strong').innerText(),'New version available')
  assert.equal(await button.locator('span').innerText(),'Tap to update')
  await identity(old)
  for(const [w,h] of [[320,568],[414,896],[667,375],[896,414]])await layout(w,h)
  await page.emulateMedia({reducedMotion:'reduce'})
  assert.equal(await button.evaluate(n=>getComputedStyle(n).animationName),'none')

  // Pause one replacement fetch after an actual opt-in. The old page's
  // game and input continue to run while the waiting worker repairs itself.
  const [asset,integrity]=next.assets.find(([file])=>file.endsWith('.js')&&file.startsWith('assets/'))
  const damaged=new URL(asset,url)
  const targetCache='highway:'+url+':'+next.version
  assert(await page.evaluate(async({key,asset})=>(await caches.open(key)).delete(asset),{key:targetCache,asset:damaged.href}))
  let allowRepair,arrive
  const started=new Promise(resolve=>{arrive=resolve})
  repair={path:damaged.pathname,arrived:arrive,release:new Promise(resolve=>{allowRepair=resolve})}
  const arcade=await el('arcade').boundingBox()
  assert(arcade)
  async function assertRepairStillHeld(input){
    const state=await page.evaluate(()=>{
      const status=document.getElementById('buildStatus')
      return {disabled:status.disabled,caption:status.lastElementChild.textContent,
        inert:!!document.getElementById('arcade').closest('[inert]')}
    })
    assert.deepEqual(state,{disabled:true,caption:'Updating…',inert:true},
      'Fixture repair lease expired before '+input)
  }
  try {
    await button.tap()
    let timer
    try { await Promise.race([started,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Replacement repair did not start')),5000)})]) }
    finally { clearTimeout(timer) }
    await page.evaluate(()=>document.activeElement?.blur())
    await assertRepairStillHeld('Enter')
    await page.keyboard.press('Enter')
    assert.equal(await page.evaluate(()=>highwayReport().phase),'menu','Enter launched a drive while an update was replacing its runtime')
    await assertRepairStillHeld('touch')
    await page.touchscreen.tap(arcade.x+arcade.width/2,arcade.y+arcade.height/2)
    assert.equal(await page.evaluate(()=>highwayReport().phase),'menu','Tap launched a drive while an update was replacing its runtime')
    await assertRepairStillHeld('repair release')
    assert.equal(nav.length,before)
  } finally { repair=null;allowRepair() }
  await page.waitForFunction(()=>document.querySelector('#buildStatus span').textContent.includes('Tap to retry'))
  await identity(old)
  await page.evaluate(async({key,asset,integrity})=>{
    const candidate=await caches.open(key)
    await candidate.add(new Request(asset,{cache:'reload',integrity}))
  },{key:targetCache,asset:damaged.href,integrity})

  // Presence of a waiting worker must not disturb real driving.
  await el('arcade').tap()
  const driving=await page.waitForFunction(()=>{
    const {phase,build}=highwayReport()
    return phase==='drive'&&{build,hidden:document.getElementById('buildStatus').hidden}
  })
  assert.deepEqual(await driving.jsonValue(),{build:old.id,hidden:true})
  await driving.dispose()
  assert.equal(nav.length,before)

  // A software-rendered phone can independently enter the ordinary Pause
  // screen between the drive observation and the native pause tap. Do not
  // accept an unknown overlay (or mere phase change) as that safety pause.
  const frameRatePause=()=>page.evaluate(()=>highwayReport().phase==='pause'&&
    document.getElementById('notice').textContent==='Drive paused: very low frame rate. Resume when ready.')
  if(!await frameRatePause()){
    try{await el('pause').tap({timeout:8000})}
    catch(error){if(error.name!=='TimeoutError'||!await frameRatePause())throw error}
  }
  assert.equal(await page.evaluate(()=>highwayReport().phase),'pause')
  assert(await button.isHidden(),'Waiting update became actionable in Pause')
  assert.equal(nav.length,before)
  await identity(old)
  await el('home').tap()
  await button.waitFor({state:'visible'})

  // Another same-scope window blocks early takeover, but has no effect on the save.
  const second=await context.newPage()
  await second.goto(url+'other-window')
  await page.bringToFront()
  await button.tap()
  await page.waitForFunction(()=>document.querySelector('#buildStatus span').textContent.includes('Close other game tabs'))
  assert(await button.isEnabled())
  assert.equal(nav.length,before)
  await identity(old)
  await second.close()
  // A genuinely newer worker supersedes the earlier candidate that was
  // blocked by the second window. Its release prompt starts fresh.
  serving=latest
  await page.evaluate(async()=>{
    const reg=await navigator.serviceWorker.getRegistration()
    window.priorWaitingBuild=reg.waiting
    await reg.update()
  })
  await page.waitForFunction(async()=>{
    const waiting=(await navigator.serviceWorker.getRegistration()).waiting
    return waiting?.state==='installed'&&waiting!==window.priorWaitingBuild
  })
  // Registration identity can change before the subscribed statechange
  // handler updates the current caption. Fail only if it stays stale.
  await page.waitForFunction(()=>document.querySelector('#buildStatus span').textContent==='Tap to update',
    undefined,{timeout:5000})
  assert.equal(await button.locator('span').innerText(),'Tap to update',
    'A superseded waiting worker must not leave its failure reason on a new release')
  assert.equal(nav.length,before)
  await identity(old)
  // The replacement is already installed. Opt in offline: no network or data reset.
  await context.setOffline(true)
  const reload=page.waitForNavigation({waitUntil:'domcontentloaded'})
  await button.tap()
  const changed=await reload
  assert(changed?.ok()&&changed.fromServiceWorker(),'New bundle was not served from installed offline cache')
  await ready();await identity(latest)
  assert(await button.isHidden())
  assert.equal(nav.length,before+1,'Expected a single, opt-in navigation')
  assert.equal(await page.evaluate(()=>localStorage.getItem('test.build-status.keep')),'saved')
  assert.deepEqual(errors,[])
  console.log('Update prompt: cold/offline quiet, waiting only, no takeover in a ride, same-tab repair lock and release, reduced motion, multitab retry, superseded candidate, one opt-in offline upgrade, save retained.')
}finally{
  await browser?.close()
  if(server)await new Promise(resolve=>server.close(resolve))
  await rm(tmp,{recursive:true,force:true})
}
