import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {createServer} from 'node:http'
import {tmpdir} from 'node:os'
import {extname,isAbsolute,join,relative,resolve,sep} from 'node:path'
import {copyFile,mkdir,mkdtemp,readFile,rm} from 'node:fs/promises'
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
let server,browser,serving=old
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
  },plugins:[{name:'loopback-build-status-fixture',transformIndexHtml(html){
    return html.replace(/<link\b[^>]*\brel=["'](?:preconnect|dns-prefetch)["'][^>]*>/gi,'')
  }}],build:{outDir:buildInfo.dist,emptyOutDir:true}})
  // The shipped generator and complete asset hashes, not a mock controller.
  for(const name of ['LICENSE','scripts/offline.mjs','scripts/worker.js'])await copyFile(join(root,name),join(folder,name))
  await promisify(execFile)(process.execPath,[join(folder,'scripts','offline.mjs')],{cwd:folder})
}
const seconds=text=>{
  const parts=/^\s*(\d+)d\s+(\d+)h\s+(\d+)m\s+(\d+)s\s*$/.exec(text)
  assert(parts,'Expected d/h/m/s age, received '+JSON.stringify(text))
  const [,d,h,m,s]=parts.map(Number)
  assert(h<24&&m<60&&s<60,'Age units are not normalized')
  return ((d*24+h)*60+m)*60+s
}
try{
  await prepare('old',old)
  await prepare('next',next)
  server=createServer(async (req,res)=>{
    const dest=new URL(req.url,'http://127.0.0.1')
    if(dest.pathname==='/outside'){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
      res.end('<!doctype html><title>Outside PWA scope</title>')
      return
    }
    const prefix='/highway/'
    if(!dest.pathname.startsWith(prefix)){res.writeHead(404).end();return}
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
    // Identify the timer chain by a write to #buildAge, without relying
    // on exported names or minified callback function text.
    let running=null,ageTimerCalls=0,controllerChanges=0
    const pending=new Map(),families=new WeakMap()
    const nativeText=Object.getOwnPropertyDescriptor(Node.prototype,'textContent')
    Object.defineProperty(Node.prototype,'textContent',{...nativeText,set(value){
      if(this.id==='buildAge'&&running&&!running.age){
        running.age=true
        ageTimerCalls++
      }
      nativeText.set.call(this,value)
    }})
    for(const repeat of [false,true]){
      const key=repeat?'setInterval':'setTimeout',native=window[key].bind(window)
      window[key]=(fn,delay,...args)=>{
        if(typeof fn!=='function')return native(fn,delay,...args)
        const family=families.get(fn)??running??{age:false}
        families.set(fn,family)
        const id=native(function(...values){
          if(!repeat)pending.delete(id)
          const prior=running
          running=family
          if(family.age)ageTimerCalls++
          try{return fn.apply(this,values)}finally{running=prior}
        },delay,...args)
        pending.set(id,family)
        return id
      }
    }
    for(const key of ['clearTimeout','clearInterval']){
      const native=window[key].bind(window)
      window[key]=id=>{pending.delete(id);return native(id)}
    }
    navigator.serviceWorker.addEventListener('controllerchange',()=>controllerChanges++)
    window.buildStatusProbe=()=>({ageTimerCalls,agePending:[...pending.values()].filter(f=>f.age).length,controllerChanges})
  })
  const page=await context.newPage()
  page.setDefaultTimeout(60000)
  const errors=[],nav=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  page.on('framenavigated',frame=>{if(frame===page.mainFrame())nav.push(frame.url())})
  const el=id=>page.locator('#'+id)
  const pending=()=>el('buildUpdateReady').isVisible()
  const ready=async()=>{
    await page.waitForFunction(()=>window.highwayReport?.().draws>0)
    await el('buildStatus').waitFor({state:'visible'})
  }
  async function identity(info){
    assert.equal((await el('buildRevision').innerText()).trim(),info.id)
    const value=await page.evaluate(()=>[document.getElementById('buildAge').textContent,Date.now()])
    assert(Math.abs(seconds(value[0])-Math.floor((value[1]-info.at)/1000))<=1,'Age does not describe the loaded release')
    return value[0]
  }
  async function ticks(info){
    const from=await identity(info)
    const seen=nav.length
    await page.waitForFunction(prior=>document.querySelector('#buildAge').textContent!==prior,from)
    const to=await identity(info)
    assert(seconds(to)>seconds(from),'Expected the same build to age without a navigation')
    assert.equal(nav.length,seen,'The age timer reloaded the page')
  }
  async function layout(width,height){
    await page.setViewportSize({width,height})
    await el('buildStatus').scrollIntoViewIfNeeded()
    const off=await el('buildStatus').evaluate(node=>{
      return [node,...node.querySelectorAll('#buildAge,#buildRevision,#buildUpdateReady')]
        .filter(el=>el.getClientRects().length)
        .filter(el=>{const box=el.getBoundingClientRect();return box.left< -1||box.right>innerWidth+1||box.top< -1||box.bottom>innerHeight+1})
        .map(el=>el.id)
    })
    assert.deepEqual(off,[],width+'×'+height+' build status out of view')
  }

  await page.goto(url)
  await ready()
  await identity(old)
  assert.equal(await pending(),false,'First install is not an update to a loaded release')
  await layout(320,568)
  await ticks(old)
  await page.evaluate(()=>localStorage.setItem('test.build-status.keep','saved'))
  await page.waitForFunction(async()=>(await navigator.serviceWorker.getRegistration())?.active?.state==='activated')
  await context.setOffline(true)
  // Intentional test navigation: there should never be an automatic one.
  const cached=await page.reload({waitUntil:'domcontentloaded'})
  assert(cached?.ok()&&cached.fromServiceWorker(),'Old build did not boot from its offline worker')
  await ready()
  assert(await page.evaluate(()=>!!navigator.serviceWorker.controller))
  assert.equal(await pending(),false,'Offline by itself must not claim an update')
  await ticks(old)
  assert.equal(await page.evaluate(()=>localStorage.getItem('test.build-status.keep')),'saved')

  await context.setOffline(false)
  const initialNav=nav.length
  serving=next
  await page.evaluate(async()=>(await navigator.serviceWorker.getRegistration()).update())
  await page.waitForFunction(async()=>(await navigator.serviceWorker.getRegistration())?.waiting?.state==='installed')
  await el('buildUpdateReady').waitFor({state:'visible'})
  assert.match(await el('buildUpdateReady').innerText(),/update ready/i)
  await identity(old)
  await layout(896,414)
  await layout(320,568)
  await ticks(old)
  assert.equal(nav.length,initialNav,'Installing the next release reloaded the loaded one')
  assert.equal(await page.evaluate(()=>buildStatusProbe().controllerChanges),0,'New worker took over an old client')

  await page.locator('#arcade').tap()
  await page.waitForFunction(()=>highwayReport().phase==='drive')
  assert(await el('buildStatus').isHidden())
  const parked=await page.evaluate(()=>({text:document.querySelector('#buildAge').textContent,...buildStatusProbe()}))
  assert(parked.ageTimerCalls>0,'Age timer was never observed in the menu')
  // Observe two scheduled seconds using Playwright, not a game timer.
  await new Promise(resolve=>setTimeout(resolve,2200))
  const driving=await page.evaluate(()=>({text:document.querySelector('#buildAge').textContent,...buildStatusProbe()}))
  assert.equal(driving.text,parked.text)
  assert.equal(driving.ageTimerCalls,parked.ageTimerCalls,'Hidden build age timer ran in active drive')
  assert.equal(driving.agePending,0,'A build age timer remained armed during active drive')
  assert.equal(driving.controllerChanges,0)
  assert.equal(nav.length,initialNav,'The waiting worker reloaded an active drive')

  // Act like a user leaving all clients of this scope, then open the next
  // release from its newly installed offline cache. "outside" is not a
  // client of the /highway/ service worker.
  await page.goto(origin+'/outside')
  await page.waitForFunction(async scope=>{
    const r=await navigator.serviceWorker.getRegistration(scope)
    return r?.active?.state==='activated'&&!r.waiting
  },url)
  await context.setOffline(true)
  const upgraded=await page.goto(url)
  assert(upgraded?.ok()&&upgraded.fromServiceWorker(),'Next build did not boot from its offline worker')
  await ready()
  await identity(next)
  assert.equal(await pending(),false)
  assert.equal(await page.evaluate(()=>localStorage.getItem('test.build-status.keep')),'saved')
  assert.deepEqual(errors,[])
  console.log('Build status: real offline old/new releases, waiting update without takeover, stopped drive timer, portrait and landscape passed')
}finally{
  await browser?.close()
  if(server)await new Promise(resolve=>server.close(resolve))
  await rm(tmp,{recursive:true,force:true})
}
