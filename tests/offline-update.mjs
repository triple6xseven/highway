import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {once} from 'node:events'
import {copyFile,mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {promisify} from 'node:util'
import {chromium} from 'playwright'

const tmp=await mkdtemp(join(tmpdir(),'highway-offline-update-'))
const root=new URL('../',import.meta.url)
const runner=promisify(execFile)
const scope='/highway/'
const lazy='assets/city-scene.js'
let browser,server,fixture='old',corrupt=false,holdLazy

async function buildFixture(name){
  const dir=join(tmp,name)
  await Promise.all(['scripts','dist/assets'].map(part=>mkdir(join(dir,part),{recursive:true})))
  for(const file of ['LICENSE','scripts/offline.mjs','scripts/worker.js','scripts/worker-legacy.js'])
    await copyFile(new URL(file,root),join(dir,file))
  await writeFile(join(dir,'dist','index.html'),
    '<!doctype html><meta charset="utf-8"><title>'+name+'</title><p>'+name+'</p>'+
    '<script>navigator.serviceWorker.register("./sw.js")</script>')
  await writeFile(join(dir,'dist',lazy),'export default '+JSON.stringify(name))
  await runner(process.execPath,[join(dir,'scripts/offline.mjs')])
  const worker=await readFile(join(dir,'dist','sw.js'),'utf8')
  return worker.match(/^const VERSION = "([a-f0-9]+)"/)?.[1]
}

try{
  const [old,next]=await Promise.all(['old','next'].map(buildFixture))
  assert(old&&next&&old!==next)
  server=createServer(async(req,res)=>{
    const part=new URL(req.url,'http://127.0.0.1').pathname.slice(scope.length)||'index.html'
    if(part==='other-window')return res.writeHead(200,{'Content-Type':'text/html'}).end('<title>Other window</title>')
    if(!['index.html','sw.js',lazy,'license.txt'].includes(part))return res.writeHead(404).end()
    if(part===lazy&&holdLazy)await holdLazy()
    const content=corrupt&&part===lazy?'export default "mixed"':await readFile(join(tmp,fixture,'dist',part))
    const type=part.endsWith('.html')?'text/html':part.endsWith('.js')?'text/javascript':'text/plain'
    res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'}).end(content)
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const url='http://127.0.0.1:'+server.address().port+scope
  browser=await chromium.launch()
  const context=await browser.newContext()
  const page=await context.newPage()
  await page.goto(url)
  await page.waitForFunction(async()=>(await navigator.serviceWorker.getRegistration())?.active?.state==='activated')
  // Some Chromium launches finish the first active transition just after
  // the immediately following navigation matched its controller. Keep this
  // fixture bounded and require proof of a later controlled navigation.
  let controlled
  for(let n=0;n<5&&!controlled?.fromServiceWorker();n++)
    controlled=await page.goto(url+'?controlled='+n)
  assert(controlled?.fromServiceWorker(),'Old release did not take control of a new navigation')
  assert(await page.evaluate(()=>!!navigator.serviceWorker.controller))
  const keys=()=>page.evaluate(async prefix=>(await caches.keys()).filter(key=>key.startsWith(prefix)),cache(''))
  const cache=version=>'highway:'+url+':'+version
  assert.deepEqual(await keys(),[cache(old)])

  async function tryInstall(){
    return page.evaluate(async()=>{
      const reg=await navigator.serviceWorker.getRegistration()
      const seen=new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(new Error('Worker update did not settle')),12000)
        reg.addEventListener('updatefound',()=>{
          const worker=reg.installing
          worker.addEventListener('statechange',()=>{
            if(['installed','redundant'].includes(worker.state)){clearTimeout(timer);resolve(worker.state)}
          })
        },{once:true})
      })
      await reg.update()
      return seen
    })
  }
  async function requestUpdate(){
    return page.evaluate(async()=>{
      const waiting=(await navigator.serviceWorker.getRegistration()).waiting
      if(!waiting)return 'no-waiter'
      return new Promise(resolve=>{
        const {port1,port2}=new MessageChannel()
        const onController=()=>end('changed')
        const timer=setTimeout(()=>end('timeout'),11000)
        function end(result){
          clearTimeout(timer)
          navigator.serviceWorker.removeEventListener('controllerchange',onController)
          port1.close()
          resolve(result)
        }
        port1.onmessage=({data})=>end(data)
        navigator.serviceWorker.addEventListener('controllerchange',onController)
        waiting.postMessage({type:'highway.activate-update'},[port2])
      })
    })
  }
  const lazyValue=()=>page.evaluate(async path=>(await import('./'+path+'?probe='+Math.random())).default,lazy)

  fixture='next'
  corrupt=true
  assert.equal(await tryInstall(),'redundant','Mixed initial deployment must not leave a waiting worker')
  assert.deepEqual(await keys(),[cache(old)],'Failed initial install retained a partial cache')

  corrupt=false
  assert.equal(await tryInstall(),'installed')
  assert.deepEqual(new Set(await keys()),new Set([cache(old),cache(next)]))
  // Model browser eviction of one lazy asset, solely inside this throwaway
  // test context. The old release's copy and all player data are untouched.
  assert(await page.evaluate(async ([name,part])=>(await caches.open(name)).delete('./'+part),[cache(next),lazy]))
  await context.setOffline(true)
  assert.equal(await requestUpdate(),'failed','An incomplete waiting release must not replace the usable offline release')
  assert.equal(await lazyValue(),'old')
  assert.deepEqual(new Set(await keys()),new Set([cache(old),cache(next)]))
  assert.equal(await page.title(),'old')

  await context.setOffline(false)
  corrupt=true
  assert.equal(await requestUpdate(),'failed','Repair must reject incompatible bytes')
  assert.equal(await lazyValue(),'old')
  assert(await page.evaluate(async ([name,part])=>!(await (await caches.open(name)).match('./'+part)),[cache(next),lazy]))

  corrupt=false
  let enterRepair,resumeRepair
  const started=new Promise(resolve=>{enterRepair=resolve})
  const resume=new Promise(resolve=>{resumeRepair=resolve})
  holdLazy=()=>{holdLazy=null;enterRepair();return resume}
  const waiting=requestUpdate()
  let other
  try {
    await Promise.race([started,waiting.then(result=>{throw new Error('Repair ended before fetching: '+result)})])
    other=await context.newPage()
    await other.goto(url+'other-window')
  } finally { resumeRepair() }
  assert.equal(await waiting,'other-windows','A new game tab opened during repair blocks takeover')
  assert.equal(await page.title(),'old')
  await other.close()
  await context.setOffline(true)
  assert.equal(await requestUpdate(),'changed','The repaired release must activate without another network fetch')
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated')
  const reload=await page.goto(url+'?updated')
  assert(reload?.fromServiceWorker())
  assert.equal(await page.title(),'next')
  assert.equal(await lazyValue(),'next','Verified lazy asset unavailable during first offline use')
  assert.deepEqual(await keys(),[cache(next)])
  console.log('Offline update: mixed install rejected; late missing chunk refused offline and on wrong bytes; repair respects a newly opened tab and enables offline lazy-load on the new version.')
}finally{
  await browser?.close()
  if(server)await new Promise(resolve=>server.close(resolve))
  await rm(tmp,{recursive:true,force:true})
}
