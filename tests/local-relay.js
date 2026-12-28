import {registerHooks} from 'node:module'

const shim='data:text/javascript,export class DurableObject {constructor(ctx,env){this.ctx=ctx;this.env=env}}'

// Run the actual Worker and hibernation message handlers. Playwright
// replaces only the socket upgrade and Cloudflare's in-memory platform APIs.
export async function localRelay(){
  const hooks=registerHooks({resolve(id,context,next){
    return id==='cloudflare:workers'?{url:shim,shortCircuit:true}:next(id,context)
  }})
  let worker
  try{worker=await import('../bridge/worker.js')}
  finally{hooks.deregister()}
  const lobbies=new Map(),stats={accepted:0,closed:0,frames:0}
  const env={LOBBY:{getByName(name){
    if(lobbies.has(name))return lobbies.get(name)
    const sockets=new Map(),data=new Map()
    const ctx={
      acceptWebSocket(socket,tags){sockets.set(socket,tags);stats.accepted++},
      getWebSockets(tag){return [...sockets.keys()].filter(s=>!tag||sockets.get(s).includes(tag))},
      forgetWebSocket(socket){sockets.delete(socket)},
      setWebSocketAutoResponse(pair){this.response=pair},
      storage:{
        kv:{
          get:key=>structuredClone(data.get(key)),
          put:(key,value)=>data.set(key,structuredClone(value)),
          delete:key=>data.delete(key)
        },
        async setAlarm(){},
        async getAlarm(){return null}
      }
    }
    const CloudflarePair=globalThis.WebSocketRequestResponsePair
    globalThis.WebSocketRequestResponsePair=class{constructor(from,to){Object.assign(this,{from,to})}}
    let lobby
    try{lobby=new worker.Lobby(ctx,env)}
    finally{globalThis.WebSocketRequestResponsePair=CloudflarePair}
    lobbies.set(name,lobby)
    return lobby
  }}}
  function upgrade(playwright,origin='https://triple6xseven.github.io'){
    const url=new URL(playwright.url())
    let active
    const relay={
      readyState:1,
      serializeAttachment(data){this.saved=structuredClone(data)},
      deserializeAttachment(){return structuredClone(this.saved)},
      send(frame){playwright.send(frame)},
      close(code=1000){
        if(this.readyState!==1)return
        this.readyState=3
        playwright.close({code})
      }
    }
    playwright.onMessage(async raw=>{
      if(!active)return
      stats.frames++
      const {from,to}=active.ctx.response
      if(raw===from)relay.send(to)
      else await active.webSocketMessage(relay,raw)
    })
    playwright.onClose(()=>{
      relay.readyState=3
      if(!active)return
      stats.closed++
      active.ctx.forgetWebSocket(relay)
      active.webSocketClose(relay)
    })
    const Pair=globalThis.WebSocketPair,NativeResponse=globalThis.Response
    globalThis.WebSocketPair=class{
      constructor(){return {0:{},1:relay}}
    }
    globalThis.Response=new Proxy(NativeResponse,{construct(target,args,newTarget){
      if(args[1]?.status===101)return {status:101,webSocket:args[1].webSocket}
      return Reflect.construct(target,args,newTarget)
    }})
    let response
    try{
      active=env.LOBBY.getByName(url.pathname.split('/')[2])
      response=worker.default.fetch(new Request(url,{headers:{
        ...origin!==null&&{Origin:origin},Upgrade:'websocket'
      }}),env)
    }finally{
      globalThis.WebSocketPair=Pair
      globalThis.Response=NativeResponse
    }
    return response.then(result=>{if(result.status!==101)relay.close(4003)})
  }
  return {upgrade,stats}
}
