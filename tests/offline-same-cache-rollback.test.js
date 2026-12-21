import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const worker=readFileSync(new URL('../scripts/worker.js',import.meta.url),'utf8')
const scope='https://fixture.invalid/highway/',prefix='highway:'+scope+':',
  stateName='highway-release-state:'+scope,stateURL=scope+'.offline-owner/'
const old='1'.repeat(20),next='2'.repeat(20),third='3'.repeat(20)
const cacheName=id=>prefix+id
const home=scope+'index.html'
const chunk=id=>'assets/city-'+id[0]+'.js'
const urls=id=>[home,scope+chunk(id)]

function fixture(){
  const network=new Map()
  const stores=new Map([[cacheName(old),new Map([
    [home,new Response('old shell')],[scope+chunk(old),new Response('old city')]
  ])],[cacheName(next),new Map([[home,new Response('next shell')]])],
  [stateName,new Map([
    [stateURL+'inventory/'+old,new Response(JSON.stringify({urls:urls(old)}))],
    [stateURL+'serving/'+next,new Response(JSON.stringify({current:cacheName(old),retained:null}))]
  ])]])
  const deleted=[]
  const match=(name,key)=>stores.get(name)?.get(key)?.clone()
  const caches={
    keys:async()=>[...stores.keys()],
    has:async name=>stores.has(name),
    match:async(key,{cacheName})=>match(cacheName,key),
    open:async name=>{
      if(!stores.has(name))stores.set(name,new Map())
      const store=stores.get(name)
      return {
        keys:async()=>[...store.keys()].map(url=>new Request(url)),
        match:async key=>match(name,key),
        put:async(key,response)=>store.set(key,response),
        delete:async key=>store.delete(key),
        async addAll(requests){
          // Cache.addAll commits the whole batch or changes nothing.
          const staged=[]
          for(const {url} of requests){
            if(!network.has(url))throw Error('Missing fixture asset: '+url)
            staged.push([url,new Response(network.get(url))])
          }
          for(const [url,response] of staged)store.set(url,response)
        }
      }
    },
    delete:async name=>{deleted.push(name);return stores.delete(name)}
  }
  function controller(id){
    const events={}
    const self={registration:{scope},clients:{matchAll:async()=>[]},addEventListener:(type,fn)=>events[type]=fn}
    runInNewContext(worker,{self,caches,VERSION:id,ASSETS:[['index.html'],[chunk(id)]],
      LEGACY_WORKER:'',URL,Request,Response,TextEncoder,AbortController,setTimeout,clearTimeout})
    function wait(type){
      let done
      events[type]({waitUntil:p=>{done=p}})
      return done
    }
    function fetch(path=''){
      let response
      events.fetch({request:{method:'GET',mode:path?'same-origin':'navigate',url:scope+path},
        resultingClientId:'tab',clientId:'tab',respondWith:p=>{response=p}})
      return response
    }
    return {wait,fetch}
  }
  return {controller,stores,network,deleted}
}

test('failed reinstall of the cache already serving rollback keeps its original shell and lazy module',async()=>{
  const {controller,stores,network,deleted}=fixture(),active=controller(next)
  assert.equal(await (await active.fetch()).text(),'old shell')
  network.set(home,'rollback network shell must never replace old bytes alone')
  await assert.rejects(controller(old).wait('install'),/Missing fixture asset/)
  assert.deepEqual(deleted,[])
  assert(stores.has(cacheName(old)))
  const reopened=await active.fetch()
  assert.equal(reopened.status,200)
  assert.equal(await reopened.text(),'old shell')
  assert.equal(await (await active.fetch(chunk(old))).text(),'old city')
})

test('failed new-version install removes just its own empty cache; complete install and activation still work',async()=>{
  const {controller,stores,network,deleted}=fixture(),candidate=controller(third)
  await assert.rejects(candidate.wait('install'),/Missing fixture asset/)
  assert.deepEqual(deleted,[cacheName(third)])
  assert(stores.has(cacheName(old)))
  assert(!stores.has(cacheName(third)))
  network.set(home,'third shell')
  network.set(scope+chunk(third),'third city')
  await candidate.wait('install')
  await candidate.wait('activate')
  assert.equal(await (await candidate.fetch()).text(),'third shell')
  assert.equal(await (await candidate.fetch(chunk(third))).text(),'third city')
})
