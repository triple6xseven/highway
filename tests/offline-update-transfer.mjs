import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {join} from 'node:path'
import {chromium} from 'playwright'

// Two packaged dist directories with sw.js are optional. No game rendering or
// network interception: measure asset bodies actually sent by a real origin.
const dirs=process.argv.slice(2)
assert([0,2].includes(dirs.length),'Usage: node tests/offline-update-transfer.mjs [old-dist new-dist]')
const source=name=>readFile(new URL('../scripts/'+name,import.meta.url),'utf8')
const legacy=await source('worker-legacy.js'),worker=await source('worker.js')
const hash=(bytes,enc)=>createHash('sha256').update(bytes).digest(enc)
async function release(i){
  if(!dirs.length)return new Map([
    ['index.html',Buffer.from('<title>'+i+'</title>')],
    ['large.bin',Buffer.alloc(512*1024,23)],
    ['a.bin',Buffer.alloc(2400,9)],['b.bin',Buffer.alloc(2400,8)],['c.bin',Buffer.alloc(2400,7)],
    ['always-same.bin',Buffer.alloc(1600,88)],['stable-name.js',Buffer.from('window.version='+i)]
  ])
  const sw=await readFile(join(dirs[i],'sw.js'),'utf8')
  const manifest=JSON.parse(sw.split('\n')[1].replace('const ASSETS = ',''))
  return new Map(await Promise.all(manifest.map(async ([name,sri])=>{
    const bytes=await readFile(join(dirs[i],decodeURIComponent(name)))
    assert.equal('sha256-'+hash(bytes,'base64'),sri)
    return [name,bytes]
  })))
}
const packs=await Promise.all([release(0),release(1)])
const fixture=Buffer.from('<!doctype html><link rel="icon" href="data:,"><title>SW transfer probe</title>')
let generation,mode,traffic,broken=false
function script(){
  const manifest=JSON.stringify([...packs[generation]].sort(([a],[b])=>a<b?-1:a>b?1:0)
    .map(([k,b])=>[k,'sha256-'+hash(b,'base64')]))
  const body='const LEGACY_WORKER = '+JSON.stringify(legacy)+'\n'+worker
  // The control differs only in the HTTP request policy, not cache integrity,
  // batch size or contents. The injected manifest follows the real producer.
  const text=mode==='reload'?body.replace("url === home ? 'reload' : 'force-cache'","'reload'"):body
  const id=hash(text+manifest,'hex').slice(0,20)
  return [id,'const VERSION = "'+id+'"\nconst ASSETS = '+manifest+'\n'+text]
}
const server=createServer((req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname.slice('/game/'.length)
  if(path==='probe.html')return res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store'}).end(fixture)
  if(path==='sw.js')return res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'}).end(script()[1])
  const bytes=packs[generation].get(path)
  if(!bytes)return res.writeHead(404).end()
  // Expired HTTP cache; like a fresh Pages release, the ETag changes even
  // when the body does not. Returning 304 is legal only for the current ETag.
  const etag='"'+generation+'-'+bytes.length+'"'
  if(req.headers['if-none-match']===etag)return res.writeHead(304,{ETag:etag}).end()
  traffic.push({path,bytes:bytes.length})
  res.writeHead(200,{ETag:etag,'Cache-Control':'public,max-age=0','Content-Type':'application/octet-stream'})
    .end(broken&&path==='stable-name.js'?Buffer.from('wrong release'):bytes)
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const url='http://127.0.0.1:'+server.address().port+'/game/'
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined})
  async function measure(policy,corrupt=false){
    generation=0;mode=policy;traffic=[];broken=false
    const ctx=await browser.newContext()
    try{
      const p=await ctx.newPage()
      await p.goto(url+'probe.html')
      await p.evaluate(async()=>{await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready})
      await p.reload()
      await p.waitForFunction(()=>!!navigator.serviceWorker.controller)
      generation=1;traffic=[];broken=corrupt
      const oldName='highway:'+url+':'+(await p.evaluate(async()=> (await caches.keys()).find(k=>/:[0-9a-f]{20}$/.test(k)).slice(-20)))
      const newName='highway:'+url+':'+script()[0]
      const status=await p.evaluate(async()=>{
        const r=await navigator.serviceWorker.getRegistration()
        const done=new Promise((resolve,reject)=>{
          const timeout=setTimeout(()=>reject(Error('Update did not settle')),20000)
          r.addEventListener('updatefound',()=>{
            const sw=r.installing
            sw.addEventListener('statechange',()=>{if(['installed','redundant'].includes(sw.state)){clearTimeout(timeout);resolve(sw.state)}})
          },{once:true})
        })
        await r.update();return done
      })
      assert.equal(status,corrupt?'redundant':'installed')
      assert(await p.evaluate(name=>caches.has(name),oldName),'previous release must stay available')
      if(corrupt){assert(!await p.evaluate(name=>caches.has(name),newName));return}
      // Verify every staged byte from Cache Storage, not a network readback.
      const checks=await p.evaluate(async ([name,url])=>{
        const cache=await caches.open(name),out={}
        for(const r of await cache.keys()){
          const b=await (await cache.match(r)).arrayBuffer()
          out[r.url.slice(url.length)]=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('')
        }
        return out
      },[newName,url])
      assert.deepEqual(checks,Object.fromEntries([...packs[1]].map(([k,b])=>[k,hash(b,'hex')])))
      return {requests:traffic.length,bytes:traffic.reduce((s,t)=>s+t.bytes,0),verified:Object.keys(checks).length}
    }finally{await ctx.close()}
  }
  const baseline=await measure('reload'),candidate=await measure('cached')
  assert(candidate.bytes<baseline.bytes,'no update transfer saving on these releases')
  console.log(JSON.stringify({baseline,candidate}))
  if(!dirs.length)await measure('cached',true)
}finally{await browser?.close();server.closeAllConnections();server.close()}
