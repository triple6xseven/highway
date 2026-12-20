// Build an old and a new relay with `npm run bridge`, then pass the two
// generated Worker files. Request handling uses local platform/storage stubs.
import {readFile} from 'node:fs/promises'
import {registerHooks} from 'node:module'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const [baseline,candidate]=process.argv.slice(2)
if(!baseline||!candidate)throw new Error('Usage: node tests/bridge-release-parity.mjs baseline-worker.mjs candidate-worker.mjs')

const shim='data:text/javascript,export class DurableObject {constructor(ctx,env){this.ctx=ctx;this.env=env}}'
registerHooks({resolve(id,context,next){return id==='cloudflare:workers'?{url:shim,shortCircuit:true}:next(id,context)}})
globalThis.WebSocketRequestResponsePair=class {}

const origin='https://triple6xseven.github.io',host='https://fixture.invalid'
const kinds=['radar','pulse','slalom','drift','flow','jump','daily','descent1','ascent1','descent2','ascent2','ridgeDown2','ridgeUp2','missing']
const goodSpots=['pulse','sunrise','orbital','slalom','drift','long','beam','solstice','giant','astral','dawn']
const extraSpots=['glass','keep','promenade','ridge10','constructor','missing','%31','01','-1','1/extra','']
const stamp=Math.floor(Date.now()/86400000)
const suffixes=[undefined,...goodSpots,...extraSpots,...Array.from({length:11},(_,i)=>i),stamp-2,stamp-1,stamp,stamp+1]
const forecasts=['clear','rain','cycle','mist','mix','snow']
const divisions=['standard','adrenaline','pro']
const bytes=web=>createHash('sha256').update(JSON.stringify(web)).digest('hex')

async function examine(file){
  const allocation=[]
  const F=globalThis.Float32Array
  globalThis.Float32Array=new Proxy(F,{construct(Target,args,newTarget){
    const value=Reflect.construct(Target,args,newTarget)
    allocation.push(value.length)
    return value
  }})
  let worker
  try{worker=await import(pathToFileURL(file))}finally{globalThis.Float32Array=F}
  const exports=Object.keys(worker)
  const namespace={LOBBY:{getByName(name){return {fetch(req){return Response.json({name,method:req.method})}}}}}
  const response=async(r)=>[r.status,Array.from(r.headers),await r.text()]
  const send=(path,init={},env=namespace)=>worker.default.fetch(new Request(host+path,init),env).then(response)
  const health=await send('/health')
  const rows=[]
  for(const kind of kinds)for(const forecast of forecasts)for(const physics of divisions)for(const suffix of suffixes){
    const path='/records-v1/'+[kind,forecast,physics,...(suffix===undefined?[]:[suffix])].join('/')
    rows.push([path,...await send(path)])
  }
  const database=new Map(),lobbies=new Map()
  const env={LOBBY:{getByName(name){
    if(lobbies.has(name))return lobbies.get(name)
    const data=new Map(),store={
      get:k=>Array.isArray(k)?new Map(k.flatMap(key=>data.has(key)?[[key,structuredClone(data.get(key))]]:[])):structuredClone(data.get(k)),
      put:(key,value)=>typeof key==='string'?data.set(key,structuredClone(value)):Object.entries(key).forEach(([k,v])=>data.set(k,structuredClone(v))),
      delete:k=>data.delete(k),transaction:fn=>fn(store)
    }
    const lobby=new worker.Lobby({storage:store,setWebSocketAutoResponse(){}},env)
    database.set(name,data)
    lobbies.set(name,lobby)
    return lobby
  }}}
  const stored=[],record=(path,data)=>send(path,{method:'POST',headers:{Origin:origin},body:JSON.stringify(data)},env)
  for(const [kind,id,low,high] of [['radar','orbital',100,5100],['pulse','pulse',2200,45000],
    ['slalom','slalom',2550,120000],['drift','drift',5,30000],['jump','sunrise',80,9000],['flow',undefined,85,999999]]){
    const url='/records-v1/'+kind+'/clear/standard'+(id?'/'+id:'')+'?scope=all&group=handling'
    for(const [name,value,handling,car] of [['Kira',low,'sport','Kaido'],['KIRA',high,'pro','Riot'],['Lio',high-1,'sport','Veloce'],['low',low-1,'sport','Kaido'],['high',high+1,'sport','Kaido']]){
      stored.push(await record(url,{name,value,handling,car}))
    }
    stored.push(await send(url,{},env))
  }
  for(const kind of ['descent2','ascent2','ridgeDown2','ridgeUp2'])for(let i=0;i<11;i++){
    const url='/records-v1/'+kind+'/mist/standard/'+i+'?scope=all'
    for(const [name,time,drift,handling,car] of [['Kira',98000,190,'sport','Kaido'],['KIRA',99800,510,'pro','Riot'],['Lio',102000,250,'sport','Veloce']])
      stored.push(await record(url,{name,time,drift,handling,car}))
    stored.push(await send(url,{},env))
  }
  const cellSnapshot=[...database].map(([name,map])=>[name,[...map]])
  const size=(await readFile(file)).byteLength
  return {exports,health,rows,stored,cellSnapshot,allocations:allocation,size}
}
const before=await examine(resolve(baseline))
const after=await examine(resolve(candidate))
for(const key of ['exports','health','rows','stored','cellSnapshot'])assert.deepEqual(after[key],before[key],key)

assert.deepEqual(after.allocations,[])
console.log(JSON.stringify({bytes:[before.size,after.size],float32Allocations:[before.allocations,after.allocations],
  pathCases:before.rows.length,pathDigest:bytes(before.rows),localPostReadResponses:before.stored.length,
  responseDigest:bytes(before.stored),storageObjects:before.cellSnapshot.length,storageDigest:bytes(before.cellSnapshot),health:before.health[2]},null,2))
