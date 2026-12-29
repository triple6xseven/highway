import {DurableObject} from 'cloudflare:workers'
import {allowedRelayOrigin,gameCors} from '../src/link/origins.js'
import {visit,prune} from './visits.js'
import {boardKey,records,recordsRoute,importBoards} from './leaderboard.js'

// Each lobby is an independent, hibernating directory. The scope is opaque.
// There is no account database, stored room list or packet history.
const role=name=>/^r(?:[0-9]|1[01])$/.test(name)?'room':
  /^g[a-z0-9]{4,36}$/.test(name)?'guest':
  /^p(?:[a-f0-9]{16})?$/.test(name)?'presence':
  /^u[a-f0-9]{16}$/.test(name)?'count':''
const maxBytes=49152
const alive=ws=>ws.readyState===1
function send(socket,raw){
  try{if(alive(socket)){socket.send(raw);return true}}catch{}
  return false
}
function end(socket,code=1000){
  try{socket.close(code)}catch{}
}
const denied=()=>new Response('Highway Link',{status:403})
export default {
  async fetch(request,env){
    const url=new URL(request.url)
    const {pathname}=url
    if(pathname.startsWith('/records-v1/'))return recordsRoute(request,env.LOBBY,url)
    if(request.method==='GET'&&pathname==='/health')return Response.json({service:'highway-link',version:1,visits:1,vehicleRecords:true,descentBoards:1,ascentBoards:1,overallBoards:1},{headers:{'Cache-Control':'no-store'}})
    if(request.method!=='GET'||!allowedRelayOrigin(request.headers.get('Origin'))||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return denied()
    const match=/^\/v1\/([0-9a-f]{32})\/([a-z0-9]{1,37})$/.exec(pathname)
    if(!match||!role(match[2]))return denied()
    return env.LOBBY.getByName(match[1]).fetch(request)
  }
}

export class Lobby extends DurableObject{
  constructor(ctx,env){
    super(ctx,env)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('?','!'))
  }
  sockets(tag){return this.ctx.getWebSockets(tag).filter(alive)}
  directory(only){
    const names=this.sockets('room').map(s=>s.deserializeAttachment()).filter(a=>!a.hidden).map(a=>a.id)
    const raw=JSON.stringify(['rooms',names])
    for(const s of only?[only]:this.sockets('guest'))send(s,raw)
  }
  population(){
    const viewers=this.sockets('count')
    if(!viewers.length)return
    const guests=this.sockets('guest').filter(s=>s.deserializeAttachment().driving).length
    const raw=JSON.stringify(['count',viewers.length+guests+this.sockets('room').length-1,1])
    for(const s of viewers)send(s,raw)
  }
  // A read-only RPC for the previous class objects. Never exposed as an HTTP route.
  rankHistory(){return this.ctx.storage.get('rows')}
  async fetch(request){
    const url=new URL(request.url)
    const board=boardKey(url)
    if(board){
      this.importReady??=importBoards(this.ctx.storage,this.env.LOBBY,board)
        .catch(error=>{this.importReady=null;throw error})
      try{await this.importReady}catch{
        return new Response('Standings temporarily unavailable',{status:503,headers:gameCors(request)})
      }
      return records(this.ctx.storage,request,board.kind,board)
    }
    const id=url.pathname.split('/').pop(),kind=role(id)
    if(!kind)return denied()
    const pair=new WebSocketPair(),client=pair[0],socket=pair[1]
    if(this.sockets('id:'+id).length||this.sockets().length>=96){
      this.ctx.acceptWebSocket(socket,['rejected'])
      send(socket,this.sockets('id:'+id).length?'taken':'full')
      end(socket,4001)
    }else{
      this.ctx.acceptWebSocket(socket,[kind,'id:'+id])
      socket.serializeAttachment({id,kind,contacts:[],at:Date.now(),frames:0,bytes:0})
      send(socket,'ready')
      if(kind==='guest')this.directory(socket)
      if(kind==='room')this.directory()
      if(kind==='room'||kind==='count')this.population()
    }
    return new Response(null,{status:101,webSocket:client})
  }
  alarm(){return prune(this.ctx.storage)}
  async recent(socket,a,raw){
    if(raw.length>192||a.visited)return end(socket,4002)
    a.visited=true
    socket.serializeAttachment(a)
    let msg
    try{msg=JSON.parse(raw)}catch{return end(socket,4002)}
    const result=await visit(this.ctx.storage,msg)
    if(!result)return end(socket,4002)
    const frame=JSON.stringify(['recent',result.rows])
    for(const s of result.changed?this.sockets('count'):[socket]){
      if(s.deserializeAttachment()?.visited)send(s,frame)
    }
  }
  webSocketMessage(socket,raw){
    const a=socket.deserializeAttachment()
    if(!a||typeof raw!=='string'||raw.length>maxBytes)return end(socket,4002)
    if(a.kind==='count')return this.recent(socket,a,raw)
    const now=Date.now()
    if(now-a.at>=1000){a.at=now;a.frames=a.bytes=a.messages=0}
    a.bytes+=raw.length
    if(++a.frames>80||a.bytes>480000)return end(socket,4003)
    if(a.kind==='guest'&&raw==='drive'&&a.contacts.length===1&&!a.driving){
      a.driving=true
      socket.serializeAttachment(a)
      this.population()
      return
    }
    if(a.kind==='room'&&(raw==='hide'||raw==='show')){
      if(now-(a.changed||0)<1000&&++a.changes>6)return end(socket,4003)
      if(!a.changed||now-a.changed>=1000){a.changed=now;a.changes=1}
      const changed=!!a.hidden!==(raw==='hide')
      a.hidden=raw==='hide'
      socket.serializeAttachment(a)
      if(changed)this.directory()
      return
    }
    let msg
    try{msg=JSON.parse(raw)}catch{return end(socket,4002)}
    // One uplink frame can contain several separately authenticated
    // envelopes. The host can fan out a four-seat snapshot in one write.
    const batch=Array.isArray(msg?.[0])?msg:[msg]
    if(!batch.length||batch.length>24||(a.messages=(a.messages||0)+batch.length)>380)return end(socket,4003)
    for(const frame of batch)if(!this.route(socket,a,frame))return end(socket,4002)
    socket.serializeAttachment(a)
  }
  route(socket,a,msg){
    if(!Array.isArray(msg)||msg.length!==4)return false
    const [dst,key,op,value]=msg
    if(typeof dst!=='string'||dst===a.id||dst.length>37||typeof key!=='string'||!/^[a-f0-9]{24}$/.test(key)||
      !['hi','ack','data','bye'].includes(op)||typeof value!=='string'||!/^[A-Za-z0-9+/=]*$/.test(value)||
      (op!=='data'&&value.length>100))return false
    const other=role(dst)
    const allowed=a.kind==='guest'?other==='room':a.kind==='room'?other==='guest':a.kind==='presence'&&other==='presence'
    if(!allowed)return false
    // Only guests initiate a ride. A room cannot use the directory to
    // contact arbitrary visitors. Never trust a client-supplied sender.
    const dest=this.sockets('id:'+dst)[0]
    const b=dest?.deserializeAttachment()
    if(op==='hi'){
      if(a.kind==='room')return false
      if(!b||a.contacts.length>=16||b.contacts.length>=16){
        send(socket,JSON.stringify(['missing',dst,key]))
        return true
      }
      if(!a.contacts.includes(dst))a.contacts.push(dst)
      if(!b.contacts.includes(a.id)){b.contacts.push(a.id);dest.serializeAttachment(b)}
    }else if(!b||!a.contacts.includes(dst)||!b.contacts.includes(a.id)){
      if(op!=='bye')send(socket,JSON.stringify(['missing',dst,key]))
      return true
    }else if(op==='bye'){
      a.contacts=a.contacts.filter(n=>n!==dst)
      b.contacts=b.contacts.filter(n=>n!==a.id)
      dest.serializeAttachment(b)
    }
    send(dest,JSON.stringify([a.id,key,op,value]))
    return true
  }
  webSocketClose(socket){
    end(socket)
    const a=socket.deserializeAttachment()
    if(!a)return
    for(const id of a.contacts){
      const other=this.sockets('id:'+id)[0]
      if(!other)continue
      const b=other.deserializeAttachment()
      b.contacts=b.contacts.filter(n=>n!==a.id)
      other.serializeAttachment(b)
      send(other,JSON.stringify(['left',a.id]))
    }
    if(a.kind==='room')this.directory()
    if(a.kind==='room'||a.kind==='count'||a.driving)this.population()
  }
  webSocketError(socket){end(socket,4004)}
}
