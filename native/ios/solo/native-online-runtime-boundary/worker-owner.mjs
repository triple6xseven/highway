import {registerHooks} from 'node:module'
import {pathToFileURL} from 'node:url'
import {createInterface} from 'node:readline'
import {resolve} from 'node:path'
const shim='data:text/javascript,export class DurableObject {constructor(ctx,env){this.ctx=ctx;this.env=env}}'
const hooks=registerHooks({resolve(id,context,next){return id==='cloudflare:workers'?{url:shim,shortCircuit:true}:next(id,context)}})
let worker
try { worker=await import(pathToFileURL(resolve(process.argv[2],'bridge/worker.js'))) } finally {hooks.deregister()}
const lobbies=new Map(),connection=new Map()
let outputs=[]
const stats={accepted:0,closed:0,frames:0,encryptedFrames:0,origins:[]}
const env={LOBBY:{getByName(name){
 if(lobbies.has(name))return lobbies.get(name)
 const sockets=new Map(),data=new Map()
 const ctx={
   acceptWebSocket(socket,tags){sockets.set(socket,tags);stats.accepted++},
   getWebSockets(tag){return [...sockets.keys()].filter(s=>!tag||sockets.get(s).includes(tag))},
   forgetWebSocket(socket){sockets.delete(socket)},
   setWebSocketAutoResponse(pair){this.response=pair},
   storage:{kv:{get:k=>structuredClone(data.get(k)),put:(k,v)=>data.set(k,structuredClone(v)),delete:k=>data.delete(k)},async setAlarm(){},async getAlarm(){return null}}
 }
 const saved=globalThis.WebSocketRequestResponsePair
 globalThis.WebSocketRequestResponsePair=class{constructor(from,to){Object.assign(this,{from,to})}}
 let lobby
 try{lobby=new worker.Lobby(ctx,env)}finally{globalThis.WebSocketRequestResponsePair=saved}
 lobbies.set(name,lobby)
 return lobby
}}}
function send(id,raw){outputs.push({op:'send',id,raw})}
async function handle(x){
 outputs=[]
 if(x.op==='open'){
  const url=new URL(x.url)
  const conn={id:x.id,readyState:1,serializeAttachment(data){this.saved=structuredClone(data)},deserializeAttachment(){return structuredClone(this.saved)},send(raw){send(this.id,raw)},close(code=1000){if(this.readyState===1){this.readyState=3;outputs.push({op:'close',id:this.id,code})}}}
  const Pair=globalThis.WebSocketPair,NativeResponse=globalThis.Response
  globalThis.WebSocketPair=class{constructor(){return {0:{},1:conn}}}
  globalThis.Response=new Proxy(NativeResponse,{construct(target,args,newTarget){if(args[1]?.status===101)return{status:101,webSocket:args[1].webSocket};return Reflect.construct(target,args,newTarget)}})
  let result
  try{
   result=await worker.default.fetch(new Request(url,{headers:{Origin:x.origin,Upgrade:'websocket'}}),env)
  }finally{globalThis.WebSocketPair=Pair;globalThis.Response=NativeResponse}
  stats.origins.push({origin:x.origin,status:result.status})
  if(result.status===101){connection.set(x.id,{conn,lobby:lobbies.get(url.pathname.split('/')[2])})}
  return {status:result.status,outputs}
 }
 const current=connection.get(x.id)
 if(x.op==='message'&&current){
   stats.frames++
   const {lobby,conn}=current,{from,to}=lobby.ctx.response
   if(x.raw===from)conn.send(to)
   else {try{const arr=JSON.parse(x.raw);for(const row of Array.isArray(arr[0])?arr:[arr]){if(row[2]==='data')stats.encryptedFrames++}}catch{};await lobby.webSocketMessage(conn,x.raw)}
 }else if(x.op==='disconnect'&&current){
   const {lobby,conn}=current;connection.delete(x.id);stats.closed++;conn.readyState=3;lobby.ctx.forgetWebSocket(conn);lobby.webSocketClose(conn)
 }
 return {outputs,stats:structuredClone(stats)}
}
for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
 try{console.log(JSON.stringify(await handle(JSON.parse(line))))}catch(e){console.log(JSON.stringify({error:e.stack||String(e)}))}
}
