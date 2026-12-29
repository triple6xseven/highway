import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {allowedGameOrigin,allowedRelayOrigin,gameCors,pagesOrigin,iosOrigin,nativeRelayOrigin} from '../src/link/origins.js'
import {localRelay} from './local-relay.js'
import {recordsRoute} from '../bridge/leaderboard.js'
import inbox from '../diagnostics/worker.js'
import {endpoint} from '../diagnostics/format.js'

const scope='a'.repeat(32)
const reject=[null,'null','highway-native://localhost/','highway-native://localhost:80','highway-native://localhost.evil.invalid','highway-native://other','https://localhost','https://example.net']
test('exact Native Lab relay origin is not an HTTP/CORS or gameplay identity grant',()=>{
  assert.equal(allowedRelayOrigin(nativeRelayOrigin),true)
  assert.equal(allowedGameOrigin(nativeRelayOrigin),false)
  for(const origin of [pagesOrigin,iosOrigin])assert.equal(allowedGameOrigin(origin)&&allowedRelayOrigin(origin),true)
  for(const origin of reject)assert.equal(allowedRelayOrigin(origin),false)
  assert.deepEqual(gameCors(new Request('https://fixture.invalid',{headers:{Origin:nativeRelayOrigin}})),{'Vary':'Origin','Cache-Control':'no-store'})
})
test('actual Worker accepts exactly native WebSocket route and no malformed route',async()=>{
  const hooks=registerHooks({resolve(id,context,next){return id==='cloudflare:workers'?
    {url:'data:text/javascript,export class DurableObject {constructor(ctx,env){this.ctx=ctx;this.env=env}}',shortCircuit:true}:next(id,context)}})
  let worker
  try{worker=(await import('../bridge/worker.js')).default}finally{hooks.deregister()}
  let reached=0
  const env={LOBBY:{getByName(name){assert.equal(name,scope);reached++;return{fetch:()=>new Response('actual admitted route')}}}}
  const good='/v1/'+scope+'/gnative1234'
  const request=(origin,path=good,method='GET',upgrade='websocket')=>new Request('https://fixture.invalid'+path,{method,headers:{Upgrade:upgrade,...(origin===null?{}:{Origin:origin})}})
  for(const origin of [pagesOrigin,iosOrigin,nativeRelayOrigin])assert.equal((await worker.fetch(request(origin),env)).status,200)
  for(const origin of reject)assert.equal((await worker.fetch(request(origin),env)).status,403)
  for(const [path,method,upgrade] of [[good,'POST','websocket'],[good,'GET','h2'],[good+'/', 'GET','websocket'],['/v1/'+scope+'/r12','GET','websocket'],['/v1/short/r0','GET','websocket']])assert.equal((await worker.fetch(request(nativeRelayOrigin,path,method,upgrade),env)).status,403)
  assert.equal(reached,3)
})
test('original hibernating directory exchanges ready and room list with native origin only',async()=>{
  const relay=await localRelay(),received=[]
  const create=(wire,origin)=>relay.upgrade({url:()=>`wss://fixture.invalid/v1/${scope}/${wire}`,onMessage:()=>{},onClose:()=>{},send:x=>received.push([wire,x]),close:()=>{}},origin)
  await create('r0',pagesOrigin)
  await create('gnative1234',nativeRelayOrigin)
  assert.equal(relay.stats.accepted,2)
  assert(received.some(([wire,v])=>wire==='gnative1234'&&v==='ready'))
  assert(received.some(([wire,v])=>wire==='gnative1234'&&v.startsWith('["rooms"')&&v.includes('r0')))
})

test('native relay origin cannot submit HTTP scores or diagnostics',async()=>{
  const url='https://fixture.invalid/records-v1/slalom/clear/standard'
  const headers={Origin:nativeRelayOrigin,'Access-Control-Request-Method':'POST'}
  const namespace={getByName(){throw Error('unauthorized native origin accessed score storage')}}
  for(const method of ['OPTIONS','POST']){
    const score=await recordsRoute(new Request(url,{method,headers}),namespace,new URL(url))
    assert.equal(score.status,403)
    assert.equal(score.headers.has('Access-Control-Allow-Origin'),false)
    const log=await inbox.fetch(new Request(endpoint,{method,headers}),{get RIDES(){throw Error('unauthorized native origin accessed logs')}})
    assert.equal(log.status,403)
  }
})
