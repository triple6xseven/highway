import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const worker=readFileSync(new URL('../scripts/worker.js',import.meta.url),'utf8')
const VERSION='1'.repeat(20),scope='https://game.invalid/highway/',candidate='highway:'+scope+':'+VERSION
const previous='highway:'+scope+':'+'0'.repeat(20)
const integrity='sha256-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
const assets=Array.from({length:47},(_,i)=>[i?'assets/test-'+i+'.js':'index.html',integrity])

function installer({bad=-1,existing=false,active=false,tabs=[],previousComplete=true,head=previous}={}){
  const events={},calls=[],committed=new Set(),inventories=[]
  const stores=new Set([previous,...existing?[candidate]:[]])
  let pending=0,peak=0,scans=0
  const caches={
    keys:async()=>[...stores],
    has:async name=>stores.has(name),
    match:async key=>{
      const data=key.endsWith('/head')?head:key.includes('/inventory/')?{urls:[scope+'index.html',scope+'old.js']}:null
      return data===null?undefined:new Response(JSON.stringify(data))
    },
    delete:async name=>stores.delete(name),
    open:async name=>{
      stores.add(name)
      return {
        keys:async()=> (previousComplete?['index.html','old.js']:['index.html']).map(p=>new Request(scope+p)),
        async addAll(requests){
          const paths=Array.from(requests,r=>new URL(r.url).pathname.slice('/highway/'.length))
          calls.push(paths)
          pending+=requests.length
          peak=Math.max(peak,pending)
          await Promise.resolve()
          pending-=requests.length
          assert.equal(name,candidate)
          assert(requests.every(r=>r.integrity===integrity&&r.cache==='reload'))
          if(paths.includes(assets[bad]?.[0]))throw Error('Network or integrity error')
          paths.forEach(p=>committed.add(p))
        },
        put:async (key,response)=>inventories.push({key,record:await response.json(),completed:committed.size})
      }
    }
  }
  const self={registration:{scope,active},clients:{matchAll:async()=>typeof tabs==='function'?tabs(++scans):tabs},addEventListener:(type,fn)=>events[type]=fn}
  runInNewContext(worker,{self,caches,VERSION,ASSETS:assets,URL,Request,Response,TextEncoder})
  let ready
  events.install({waitUntil:p=>{ready=p}})
  return {ready,calls,stores,committed,inventories,get peak(){return peak}}
}
test('new offline install bounds outstanding bodies and records readiness only after the last batch',async()=>{
  const job=installer()
  await job.ready
  assert(job.peak<=4)
  assert.deepEqual(job.calls.flat(),assets.map(([path])=>path))
  assert.equal(job.inventories.length,1)
  assert.equal(job.inventories[0].completed,assets.length)
  assert.deepEqual(job.inventories[0].record.urls,assets.map(([path])=>scope+path))
  assert(job.stores.has(previous)&&job.stores.has(candidate))
})
test('late mixed asset discards staged batches, stops queued work and never publishes an incomplete inventory',async()=>{
  const job=installer({bad:17})
  await assert.rejects(job.ready,/integrity error/)
  assert(job.peak<=4)
  assert(job.committed.size>0&&job.calls.flat().length<assets.length)
  assert(!job.stores.has(candidate)&&job.stores.has(previous))
  assert.equal(job.inventories.length,0)
})
test('same-key rollback reinstalls atomically, even when a late asset is missing',async()=>{
  const job=installer({bad:31,existing:true})
  await assert.rejects(job.ready,/integrity error/)
  assert.equal(job.calls.length,1)
  assert.equal(job.calls[0].length,assets.length)
  assert.equal(job.committed.size,0)
  assert(job.stores.has(candidate)&&job.stores.has(previous))
  assert.equal(job.inventories.length,0)
})

test('optional update stops after one batch if all game windows are hidden or closed; previous release remains',async()=>{
  for(const tabs of [[],[{url:scope,visibilityState:'hidden'}],[{url:scope+'city',visibilityState:'hidden'},{url:'https://game.invalid/other',visibilityState:'visible'}]]){
    const job=installer({active:true,tabs})
    await assert.rejects(job.ready,/deferred until foreground/)
    assert.equal(job.calls.flat().length,4)
    assert(job.stores.has(previous)&&!job.stores.has(candidate))
    assert.equal(job.inventories.length,0)
  }
})
test('finish if fresh install, predecessor unknown or incomplete, a window is visible/unknown, or the user already returned',async()=>{
  const visible={url:scope,visibilityState:'visible'},hidden={url:scope,visibilityState:'hidden'}
  for(const opts of [{active:false},{head:null},{previousComplete:false},{tabs:[visible,hidden]},
    {tabs:[{url:scope}]},{tabs:i=>i===1?[hidden]:[visible]}]){
    const job=installer({active:true,...opts})
    await job.ready
    assert.deepEqual(job.calls.flat(),assets.map(([p])=>p))
    assert(job.stores.has(previous)&&job.stores.has(candidate))
  }
})
