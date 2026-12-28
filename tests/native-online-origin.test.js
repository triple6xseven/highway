import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {bridgeUrl,Bridge} from '../src/link/bridge.js'
import {iosOrigin,pagesOrigin,productionGame,shareGameRoot} from '../src/link/origins.js'
import {recordsRoute,records} from '../bridge/leaderboard.js'
import inbox from '../diagnostics/worker.js'
import {version,endpoint,columns,summaryColumns} from '../diagnostics/format.js'
import {storage} from './ride-fixture.js'
import {localRelay} from './local-relay.js'
import {linkToRide,parseRide} from '../src/replay/route.js'

const scope={id:'a'.repeat(32),tag:'Native test',world:true}
const native={getPlatform:()=> 'ios',isNativePlatform:()=>true}
const iosLocation={origin:iosOrigin,protocol:'capacitor:',host:'localhost'}
const desktopLocation={origin:pagesOrigin,protocol:'https:',host:'triple6xseven.github.io'}
const rejects=[null,'null','http://localhost','https://localhost','capacitor://localhost:80',
  'capacitor://localhost.evil.invalid','capacitor://localhost/','capacitor://other',
  'https://triple6xseven.github.io.evil.invalid','https://example.net']
const request=(url,method,origin,opts={})=>new Request(url,{...opts,method,
  headers:{...opts.headers,...origin!==null&&{Origin:origin}}})
function setGlobal(t,key,value){
  const before=Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{configurable:true,writable:true,value})
  t.after(()=>before?Object.defineProperty(globalThis,key,before):delete globalThis[key])
}
const event=(owner,key)=>new Promise(resolve=>owner.on(key,resolve))

test('the production client admits Pages and the installed local iOS app, not ordinary localhost or a null origin alone',t=>{
  for(const [location,cap,allowed] of [
    [desktopLocation,null,true],[iosLocation,native,true],[{...iosLocation,origin:'null'},native,true],
    [iosLocation,null,false],[iosLocation,{...native,isNativePlatform:()=>false},false],
    [iosLocation,{...native,getPlatform:()=> 'android'},false],
    [{...iosLocation,host:'localhost:80'},native,false],
    [{origin:'null',protocol:'file:',host:''},native,false],
    [{origin:'https://localhost',protocol:'https:',host:'localhost'},native,false],
    [{origin:'https://example.net',protocol:'https:',host:'example.net'},native,false]
  ])assert.equal(!!productionGame(location,cap),allowed,JSON.stringify(location))
  setGlobal(t,'location',iosLocation);setGlobal(t,'Capacitor',native)
  const expected='wss://highway-link.triple6xseven.workers.dev/v1/'+scope.id+'/r0'
  assert.equal(bridgeUrl(scope,'r0'),expected)
  globalThis.Capacitor=null
  assert.equal(bridgeUrl(scope,'r0'),'')
  globalThis.location=desktopLocation
  assert.equal(bridgeUrl(scope,'r0'),expected)
})

test('installed app party and route shares resolve to the public game; web and local paths stay unchanged',()=>{
  const base=shareGameRoot({...iosLocation,pathname:'/index.html'},native)
  assert.equal(base,'https://triple6xseven.github.io/highway/')
  assert.equal(base+'#party/global/NIGHTSHIFT','https://triple6xseven.github.io/highway/#party/global/NIGHTSHIFT')
  const route=linkToRide({course:{index:4,direction:-1}},base)
  assert.equal(new URL(route).origin,pagesOrigin)
  assert.equal(parseRide(new URL(route).hash).mountain.index,4)
  assert.equal(shareGameRoot({...desktopLocation,pathname:'/highway/'},null),base)
  assert.equal(shareGameRoot({origin:'http://localhost:5173',pathname:'/qa/'},null),'http://localhost:5173/qa/')
})

test('the Worker rejects unauthorized, missing or malformed upgrade requests before lobby access',async()=>{
  const hooks=registerHooks({resolve(id,context,next){return id==='cloudflare:workers'?
    {url:'data:text/javascript,export class DurableObject {constructor(ctx,env){this.ctx=ctx;this.env=env}}',shortCircuit:true}:next(id,context)}})
  let worker
  try{worker=(await import('../bridge/worker.js')).default}finally{hooks.deregister()}
  const env={LOBBY:{getByName(){throw Error('Rejected request entered a lobby')}}}
  const good='/v1/'+scope.id+'/r0'
  for(const origin of rejects){
    const res=await worker.fetch(request('https://fixture.invalid'+good,'GET',origin,{headers:{Upgrade:'websocket'}}),env)
    assert.equal(res.status,403,origin??'missing Origin')
  }
  for(const [path,method,upgrade] of [[good,'POST','websocket'],[good,'GET','h2'],[good+'evil','GET','websocket'],
      ['/v1/short/r0','GET','websocket']]){
    assert.equal((await worker.fetch(request('https://fixture.invalid'+path,method,iosOrigin,{headers:{Upgrade:upgrade}}),env)).status,403)
  }
})

test('native guest discovers and exchanges encrypted data with a Pages host through the original lobby', {timeout:8000},async t=>{
  const relay=await localRelay(),bridges=[],ciphertext=[]
  setGlobal(t,'location',desktopLocation);setGlobal(t,'Capacitor',null)
  t.after(()=>{for(const bridge of bridges)bridge.destroy()})
  // Mock only WebSocket transport; actual production client / Worker logic,
  // hibernating directory membership, crypto and frame routing all run.
  class Socket{
    readyState=1
    bufferedAmount=0
    constructor(url){
      const origin=location.origin
      queueMicrotask(()=>relay.upgrade({
        url:()=>url,
        onMessage:fn=>{this.receive=fn},
        onClose:fn=>{this.disposed=fn},
        send:data=>queueMicrotask(()=>this.onmessage?.({data})),
        close:()=>queueMicrotask(()=>this.close())
      },origin))
    }
    send(data){ciphertext.push(data);void this.receive(data)}
    close(){
      if(this.readyState===3)return
      this.readyState=3;this.disposed?.();this.onclose?.()
    }
  }
  setGlobal(t,'WebSocket',Socket)
  const host=new Bridge(scope,'r0','ride');bridges.push(host)
  await event(host,'open')
  globalThis.location=iosLocation;globalThis.Capacitor=native
  const guest=new Bridge(scope,'gnative1','ride');bridges.push(guest)
  const listed=event(guest,'rooms')
  await event(guest,'open')
  assert.deepEqual([...await listed],['r0'])
  const incoming=event(host,'connection')
  const outgoing=guest.dial('r0')
  const remoteOpen=event(outgoing,'open')
  const remote=await incoming
  await Promise.all([event(remote,'open'),remoteOpen])
  const content=JSON.stringify({type:'ping',message:'native origin fixture'})
  const got=event(remote,'data');outgoing.send(content)
  assert.equal(await got,content)
  const response=JSON.stringify({type:'pong'})
  const back=event(outgoing,'data');remote.send(response)
  assert.equal(await back,response)
  assert.equal(relay.stats.accepted,2)
  assert(ciphertext.every(raw=>!raw.includes('native origin fixture')))
  assert(ciphertext.some(raw=>raw.includes('"hi"'))&&ciphertext.some(raw=>raw.includes('"data"')))
})

test('both exact origins can preflight, read and submit scores, but an absent/unknown origin cannot write',async()=>{
  const url='https://fixture.invalid/records-v1/slalom/clear/standard',data=new Map()
  const db={get:async k=>data.get(k),put:async(k,v)=>data.set(k,v),transaction:fn=>fn(db)}
  const namespace={getByName(){return {fetch:r=>records(db,r,'slalom')}}}
  let names=0
  for(const origin of [pagesOrigin,iosOrigin]){
    const opts={headers:{'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'Content-Type, X-Run'}}
    const allowed=await recordsRoute(request(url,'OPTIONS',origin,opts),namespace,new URL(url))
    assert.equal(allowed.status,204);assert.equal(allowed.headers.get('Access-Control-Allow-Origin'),origin)
    assert.match(allowed.headers.get('Vary'),/Origin/)
    assert.equal(allowed.headers.get('Access-Control-Allow-Headers'),'Content-Type, X-Run')
    const body=JSON.stringify({name:'Tester'+(++names),value:5000,car:'Kaido',handling:'sport'})
    const written=await recordsRoute(request(url,'POST',origin,{body}),namespace,new URL(url))
    assert.equal(written.status,200);assert.equal(written.headers.get('Access-Control-Allow-Origin'),origin)
    const read=await recordsRoute(request(url,'GET',origin),namespace,new URL(url))
    assert.equal(read.status,200);assert.equal(read.headers.get('Access-Control-Allow-Origin'),origin)
    assert.equal((await read.json()).rows.length,names)
  }
  for(const origin of rejects){
    for(const method of ['OPTIONS','POST']){
      const res=await recordsRoute(request(url,method,origin),namespace,new URL(url))
      assert.equal(res.status,403);assert.equal(res.headers.has('Access-Control-Allow-Origin'),false)
    }
    // Existing anonymous reads remain public, without granting arbitrary
    // browser Origins access to their response.
    const read=await recordsRoute(request(url,'GET',origin),namespace,new URL(url))
    assert.equal((await read.json()).rows.length,names)
    assert.equal(read.headers.has('Access-Control-Allow-Origin'),false)
  }
})

test('native logs retain the opt-in write-only inbox policy and the same byte/receipt limits',async t=>{
  const db=storage();t.after(db.close)
  const raw=[ [version,'1'.padStart(32,'0'),'local',summaryColumns.map(()=>1)],
    [columns.map(()=>0)],[]].map(value=>JSON.stringify(value)).join('\n')
  for(const origin of [pagesOrigin,iosOrigin]){
    const preflight=await inbox.fetch(request(endpoint,'OPTIONS',origin),{RIDES:db})
    assert.equal(preflight.status,204);assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),origin)
    const uploaded=await inbox.fetch(request(endpoint,'POST',origin,{body:raw,headers:{
      'Content-Type':'application/x-ndjson','Content-Length':String(raw.length)}}),{RIDES:db})
    assert.equal(uploaded.status,200);assert.equal(uploaded.headers.get('Access-Control-Allow-Origin'),origin)
    assert.deepEqual(await uploaded.json(),{stored:true,serial:1})
    assert.equal((await inbox.fetch(request(endpoint,'GET',origin),{RIDES:db})).status,405)
  }
  for(const origin of rejects){
    assert.equal((await inbox.fetch(request(endpoint,'OPTIONS',origin),{RIDES:db})).status,403)
    assert.equal((await inbox.fetch(request(endpoint,'POST',origin,{body:raw}),{RIDES:db})).status,403)
  }
  assert.deepEqual(db.keys(),[1])
})
