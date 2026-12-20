import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {copyFile,mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {promisify} from 'node:util'
import {chromium} from 'playwright'

const tmp=await mkdtemp(join(tmpdir(),'highway-natural-activation-'))
const root=new URL('../',import.meta.url), run=promisify(execFile)
const scope='/highway/', latest='third', shared='assets/shared.js'
const paths=new Map(),versions={}
const source=async name=>readFile(new URL(name,root),'utf8')
const legacy=await source('scripts/worker-legacy.js').catch(error=>{
  if(error.code==='ENOENT')return source('scripts/worker.js') // red against the original producer
  throw error
})
const lazy=name=>'assets/city-'+name+'.js'
let server,ctx,fixture='old',network=true,corrupt=false,corruptFetches=0

async function build(name){
  const dir=join(tmp,name)
  await Promise.all(['scripts','dist/assets'].map(part=>mkdir(join(dir,part),{recursive:true})))
  for(const file of ['LICENSE','scripts/offline.mjs','scripts/worker.js'])
    await copyFile(new URL(file,root),join(dir,file))
  await writeFile(join(dir,'scripts/worker-legacy.js'),legacy)
  await writeFile(join(dir,'dist','index.html'),
    '<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><title>'+name+'</title><p>'+name+'</p>'+
    '<script>navigator.serviceWorker.register("./sw.js")</script>')
  await writeFile(join(dir,'dist',lazy(name)),'export default '+JSON.stringify('city:'+name))
  await writeFile(join(dir,'dist',shared),'export default '+JSON.stringify('shared:'+name))
  if(name==='old'){
    // Create a genuinely legacy release: it has no inventory or owner file.
    await copyFile(join(dir,'LICENSE'),join(dir,'dist/license.txt'))
    const manifest=[]
    for(const file of ['index.html','license.txt',shared,lazy(name)].sort()){
      const bytes=await readFile(join(dir,'dist',file))
      manifest.push([file,'sha256-'+createHash('sha256').update(bytes).digest('base64')])
    }
    const assets=JSON.stringify(manifest),id=createHash('sha256').update(legacy).update(assets).digest('hex').slice(0,20)
    await writeFile(join(dir,'dist/sw.js'),'const VERSION = "'+id+'"\nconst ASSETS = '+assets+'\n'+legacy)
  }else await run(process.execPath,[join(dir,'scripts/offline.mjs')])
  const worker=await readFile(join(dir,'dist/sw.js'),'utf8')
  versions[name]=worker.match(/^const VERSION = "([a-f0-9]+)"/)?.[1]
  assert(versions[name])
  paths.set(name,join(dir,'dist'))
}

try{
  await Promise.all(['old','next',latest].map(build))
  assert.equal(new Set(Object.values(versions)).size,3)
  server=createServer(async(req,res)=>{
    // Page-level offline emulation alone need not reach a Service Worker
    // freshly started by a persistent browser profile. Block the actual
    // origin too, so no recovery can accidentally use network bytes.
    if(!network){res.destroy();return}
    const part=new URL(req.url,'http://127.0.0.1').pathname.slice(scope.length)||'index.html'
    const name=fixture
    if(!['index.html','sw.js',shared,lazy(name),'license.txt'].includes(part))return res.writeHead(404).end()
    let content
    if(corrupt&&part===lazy(name)){corruptFetches++;content='export default "mixed"'}
    else content=await readFile(join(paths.get(name),part))
    const type=part.endsWith('.html')?'text/html':part.endsWith('.js')?'text/javascript':'text/plain'
    res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'}).end(content)
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const url='http://127.0.0.1:'+server.address().port+scope
  const prefix='highway:'+url+':', cache=name=>prefix+versions[name]
  const records=page=>page.evaluate(async prefix=>(await caches.keys()).filter(name=>name.startsWith(prefix)),prefix)
  const expectCaches=async(page,...names)=>assert.deepEqual(new Set(await records(page)),new Set(names))
  const profile=join(tmp,'profile')
  const browser=offline=>chromium.launchPersistentContext(profile,{offline,
    executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
  const pageState=page=>page.evaluate(async()=>{
    const reg=await navigator.serviceWorker.getRegistration()
    return reg?.active?.state==='activated'&&!reg.waiting&&!!navigator.serviceWorker.controller
  })
  const restart=async offline=>{
    await ctx.close()
    network=!offline
    ctx=await browser(offline)
    return ctx.pages()[0]??ctx.newPage()
  }
  const install=page=>page.evaluate(async()=>{
    const reg=await navigator.serviceWorker.getRegistration()
    const seen=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Install did not settle')),12000)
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
  const evict=(page,name)=>page.evaluate(async ([name,url])=>{
    return (await caches.open(name)).delete(url)
  },[cache(name),url+lazy(name)])
  const open=async(page,marker,title)=>{
    const nav=await page.goto(url+'?'+marker,{timeout:25000})
    assert(nav?.fromServiceWorker(),'Expected a real controlled navigation: '+marker)
    assert.equal(nav.status(),200)
    assert.equal(await page.title(),title,marker)
    assert(await pageState(page),'Expected natural activation to have settled: '+marker)
  }
  const assets=async(page,name)=>{
    const result=await page.evaluate(async ([city,shared])=>{
      const tag='?probe='+Math.random()
      const a=await import('./'+city+tag),b=await import('./'+shared+tag)
      return [a.default,b.default]
    },[lazy(name),shared])
    assert.deepEqual(result,['city:'+name,'shared:'+name])
    assert.equal(await page.evaluate(()=>localStorage.getItem('test.save')),'still owned')
  }

  ctx=await browser(false)
  let page=ctx.pages()[0]??await ctx.newPage()
  await page.goto(url)
  await page.waitForFunction(async()=> (await navigator.serviceWorker.getRegistration())?.active?.state==='activated')
  let controlled
  for(let n=0;n<5&&!controlled?.fromServiceWorker();n++)controlled=await page.goto(url+'?warm='+n)
  assert(controlled?.fromServiceWorker())
  const siblingCache='sibling-offline-test',siblingURL=new URL('/sibling/index.html',url).href
  await page.evaluate(async({siblingCache,siblingURL})=>{
    localStorage.setItem('test.save','still owned')
    localStorage.setItem('test.sibling.save','other game')
    await (await caches.open(siblingCache)).put(siblingURL,new Response('other game'))
  },{siblingCache,siblingURL})
  async function expectSibling(page){
    assert.deepEqual(await page.evaluate(async({siblingCache,siblingURL})=>[
      localStorage.getItem('test.sibling.save'),
      await (await caches.match(siblingURL,{cacheName:siblingCache}))?.text()
    ],{siblingCache,siblingURL}),['other game','other game'],'Highway retired a sibling app on the same origin')
  }

  // A fresh cache name with a plausible build-id shape and a convincing HTML
  // is still not a verified whole release. Don't mistake it for last-good.
  const fake=prefix+'f'.repeat(20)
  await page.evaluate(async ([fake,url,old])=>{
    const cached=await caches.match(url+'index.html',{cacheName:old})
    await (await caches.open(fake)).put(url+'index.html',cached)
  },[fake,url,cache('old')])
  fixture='next'
  assert.equal(await install(page),'installed')
  assert(await evict(page,'next'))
  network=false
  await ctx.setOffline(true)
  await page.close()
  page=await ctx.newPage()
  await open(page,'natural-offline','old')
  await assets(page,'old')
  await expectCaches(page,cache('old'),cache('next'))
  await expectSibling(page)

  // The controller object and Worker globals disappear on an actual browser
  // restart. The exact old version must still own both shared and hashed URLs.
  page=await restart(true)
  await open(page,'after-browser-restart','old')
  await assets(page,'old')

  // Another version can fail natural activation while the previous active
  // worker is already serving a predecessor. Do not select the newer partial
  // cache by creation order; keep the still-verified serving release.
  network=true
  await ctx.setOffline(false)
  fixture=latest
  assert.equal(await install(page),'installed')
  assert(await evict(page,latest))
  network=false
  await ctx.setOffline(true)
  await page.close()
  page=await ctx.newPage()
  await open(page,'next-natural-offline','old')
  await assets(page,'old')
  await expectCaches(page,cache('old'),cache(latest))
  // Model a later waiting worker's staged assets, which do not belong to
  // this worker's predecessor set. Recovery must not garbage-collect them.
  const newer=prefix+'d'.repeat(20)
  await page.evaluate(async ([name,url])=>{
    await (await caches.open(name)).put(url+'future.js',new Response('staged later'))
  },[newer,url])

  // Leaving the last old tab and reconnecting must not silently mix bytes
  // when the origin supplies an incompatible resource instead of the repair.
  network=true
  await ctx.setOffline(false)
  corrupt=true
  await page.close()
  page=await ctx.newPage()
  await open(page,'mixed-repair','old')
  await assets(page,'old')
  assert(corruptFetches>0,'Expected to attempt a real integrity-checked repair')

  corrupt=false
  const other=await ctx.newPage()
  await open(other,'another-fallback-tab','old')
  await assets(page,'old')
  await assets(other,'old')
  await page.close()
  const thirdTab=await ctx.newPage()
  await open(thirdTab,'one-fallback-tab-still-open','old')
  await assets(thirdTab,'old')
  const noSubresources=await ctx.newPage()
  await open(noSubresources,'abandon-before-first-subresource','old')
  await noSubresources.close()
  await other.close()
  await thirdTab.close()
  // The abandoned navigation's resulting client never used a JS module.
  // Wait beyond its bounded reservation; it must not wedge recovery.
  await new Promise(resolve=>setTimeout(resolve,3200))

  page=await ctx.newPage()
  await open(page,'recovered',latest)
  network=false
  await ctx.setOffline(true)
  await assets(page,latest)
  await open(page,'recovered-offline',latest)
  await assets(page,latest)
  await expectCaches(page,cache('old'),cache(latest),newer)
  await expectSibling(page)

  // A second profile models eviction from both releases. The old HTML
  // alone is not proof of a playable fallback; show a reconnect response
  // instead of serving a shell with a missing lazy scene.
  await ctx.close()
  network=true
  fixture='old'
  ctx=await chromium.launchPersistentContext(join(tmp,'no-complete-fallback'),{
    executablePath:process.env.CHROMIUM_EXECUTABLE||undefined
  })
  page=ctx.pages()[0]??await ctx.newPage()
  await page.goto(url)
  await page.waitForFunction(async()=> (await navigator.serviceWorker.getRegistration())?.active?.state==='activated')
  let settled
  for(let n=0;n<5&&!settled?.fromServiceWorker();n++)settled=await page.goto(url+'?partial-warm='+n)
  assert(settled?.fromServiceWorker())
  assert(await evict(page,'old'))
  fixture='next'
  assert.equal(await install(page),'installed')
  assert(await evict(page,'next'))
  network=false
  await ctx.setOffline(true)
  await page.close()
  page=await ctx.newPage()
  const insufficient=await page.goto(url+'?both-partial',{timeout:25000})
  assert(insufficient?.fromServiceWorker())
  assert.equal(insufficient.status(),503)
  assert.match(await page.locator('body').textContent(),/Reconnect/)
  await expectCaches(page,cache('old'),cache('next'))

  console.log('Natural activation: legacy fallback survived offline + browser restart + another failed candidate; mixed bytes rejected; two tabs stayed on their own bundle; clean reopen repaired and loaded the new bundle offline. Two incomplete caches never produced a playable shell.')
}finally{
  await ctx?.close()
  if(server)await new Promise(resolve=>server.close(resolve))
  await rm(tmp,{recursive:true,force:true})
}
