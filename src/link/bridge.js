// The server forwards private frames by ephemeral address. Each data link
// gets two independent AES-GCM keys from a fresh ECDH exchange. Public
// group names do not authenticate a driver. Friendship proofs are separate.
import {productionGame} from './origins.js'
const address='wss://highway-link.triple6xseven.workers.dev/v1/'
export function bridgeUrl(scope,id){
  const base=import.meta.env?.VITE_HIGHWAY_BRIDGE||
    (productionGame(globalThis.location,globalThis.Capacitor)?address:'')
  return base?base+scope.id+'/'+id:''
}
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('')
// Modern WebKit handles both conversions directly. The fallback avoids
// Array.from's per-character callback and thousands of call arguments.
export function encode(data){
  const u=new Uint8Array(data)
  if(u.toBase64)return u.toBase64()
  let s=''
  for(let i=0;i<u.length;i+=4096)s+=String.fromCharCode.apply(null,u.subarray(i,i+4096))
  return btoa(s)
}
export function decode(s){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s)
  const raw=atob(s),bytes=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
  return bytes
}
const text=new TextEncoder(),read=new TextDecoder('utf-8',{fatal:true})
const curve={name:'ECDH',namedCurve:'P-256'}
const seal=(iv,n)=>{
  new DataView(iv.buffer).setUint32(8,n)
  return {name:'AES-GCM',iv}
}
export class Events{
  listeners=new Map()
  on(key,fn){
    const list=this.listeners.get(key)??[]
    list.push(fn)
    this.listeners.set(key,list)
    return this
  }
  emit(key,...args){
    for(const fn of this.listeners.get(key)??[])fn(...args)
  }
}

class Channel extends Events{
  open=false
  closed=false
  relay=true
  serialization='json'
  bufferSize=0
  encrypted=0
  decrypted=0
  queue=Promise.resolve()
  incoming=Promise.resolve()
  backlog=0
  constructor(parent,dst,key,caller){
    super()
    this.parent=parent
    this.dst=dst
    this.key=key
    this.peer=parent.expand(dst)
    this.label=parent.label
    this.metadata={group:parent.scope.tag}
    this.caller=caller
    this.timeout=setTimeout(()=>this.close(),8500)
    this.pair=crypto.subtle.generateKey(curve,false,['deriveBits'])
    this.pair.catch(()=>this.close())
  }
  get dataChannel(){return this.parent.socket}
  async hello(){
    const pair=await this.pair
    const raw=await crypto.subtle.exportKey('raw',pair.publicKey)
    if(!this.closed)this.parent.post(this,this.caller?'hi':'ack',encode(raw))
  }
  async agree(raw){
    const pair=await this.pair
    const peer=await crypto.subtle.importKey('raw',decode(raw),curve,false,[])
    const bits=await crypto.subtle.deriveBits({name:'ECDH',public:peer},pair.privateKey,256)
    const seed=await crypto.subtle.importKey('raw',bits,'HKDF',false,['deriveKey'])
    const salt=text.encode(this.parent.scope.tag+'|'+this.key)
    const key=from=>crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt,info:text.encode('hw1|'+from)},seed,{name:'AES-GCM',length:128},false,['encrypt','decrypt'])
    const [tx,rx]=await Promise.all([key(this.parent.wire),key(this.dst)])
    this.tx=tx;this.rx=rx
    this.iv=new Uint8Array(12)
    this.nonce=new Uint8Array(12)
    if(!this.caller)await this.hello()
    if(this.closed)return
    clearTimeout(this.timeout)
    this.open=true
    this.emit('open')
  }
  accept(op,data){
    if(this.closed)return
    if(++this.backlog>56){this.close();return}
    this.incoming=this.incoming.then(async()=>{
      if(this.closed)return
      if(!this.open){
        if(op!==(this.caller?'ack':'hi')||data.length!==88)throw Error()
        return this.agree(data)
      }
      if(op!=='data'||!data.length||data.length>47000||this.decrypted>=0xffffffff)throw Error()
      const clear=await crypto.subtle.decrypt(seal(this.nonce,++this.decrypted),this.rx,decode(data))
      const packet=read.decode(clear)
      if(!this.closed&&packet.length<=8192)this.emit('data',packet)
    }).catch(()=>this.close()).finally(()=>this.backlog--)
  }
  send(data){
    if(!this.open||this.bufferSize>24||typeof data!=='string'||data.length>8192)throw Error('Link unavailable')
    this.bufferSize++
    const urgent=data.startsWith('{"type":"ping"')||data.startsWith('{"type":"pong"')||
      data.startsWith('{"type":"bump"')||data.startsWith('{"type":"cityHit"')||data.startsWith('{"type":"away"')
    this.queue=this.queue.then(async()=>{
      if(this.closed)return
      if(this.encrypted>=0xffffffff)throw Error()
      const out=await crypto.subtle.encrypt(seal(this.iv,++this.encrypted),this.tx,text.encode(data))
      if(!this.closed)this.parent.post(this,'data',encode(out),urgent)
    }).catch(()=>this.close()).finally(()=>this.bufferSize--)
  }
  close(remote=false){
    if(this.closed)return
    this.closed=true
    this.open=false
    clearTimeout(this.timeout)
    if(this.parent.channels.get(this.dst)===this)this.parent.channels.delete(this.dst)
    if(!remote){try{this.parent.post(this,'bye','')}catch{}}
    this.emit('close')
    this.listeners.clear()
  }
}
export class Bridge extends Events{
  open=false
  closed=false
  channels=new Map()
  rooms=new Set()
  constructor(scope,wire,label,expand=id=>id){
    super()
    this.scope=scope
    this.wire=wire
    this.label=label
    this.expand=expand
    this.id=expand(wire)
    const url=bridgeUrl(scope,wire)
    if(!url){queueMicrotask(()=>this.fail('offline'));return}
    const socket=this.socket=new WebSocket(url)
    this.pulse=setInterval(()=>{
      if(Date.now()-this.reply>56000||socket.readyState!==1){this.fail('timeout');return}
      this.probe()
    },wire[0]==='r'?7600:21500)
    this.timeout=setTimeout(()=>this.fail('timeout'),8900)
    socket.onclose=socket.onerror=()=>this.fail('offline')
    socket.onmessage=({data})=>{
      if(this.closed||typeof data!=='string'||data.length>49152)return
      this.reply=Date.now()
      if(data==='taken')return this.fail('unavailable-id')
      if(data==='full')return this.fail('full')
      if(data==='ready'){
        clearTimeout(this.timeout)
        this.open=true
        if(wire[0]==='r')this.probe()
        this.emit('open',this.id)
        return
      }
      if(!this.open)return
      if(data==='!'){
        const now=performance.now()
        if(this.probing!==undefined&&now-this.probing<6000){
          this.measured=now
          this.delay=Math.max(1,Math.round(now-this.probing))
        }
        this.probing=undefined
        return
      }
      try{this.route(JSON.parse(data))}catch{this.fail('protocol')}
    }
  }
  // The directory answers heartbeats without waking the room. Keep this
  // measurement separate from actual peer RTT and the driving clock.
  probe(){
    if(!this.open||this.socket.readyState!==1||this.probing!==undefined&&performance.now()-this.probing<30000)return
    this.probing=performance.now()
    try{this.socket.send('?')}catch{this.fail('offline')}
  }
  get hubPing(){
    return this.open&&this.delay&&performance.now()-this.measured<17500?this.delay:null
  }
  route(frame){
    if(!Array.isArray(frame))return
    const [src,key,op,value]=frame
    if(src==='count'){
      if(Number.isInteger(key)&&key>=0&&key<=96)this.emit('count',key,op===1)
      return
    }
    if(src==='recent'){
      if(this.wire[0]==='u'&&Array.isArray(key)&&key.length<=24)this.emit('recent',key)
      return
    }
    if(src==='rooms'&&Array.isArray(key)){
      this.rooms=new Set(key.filter(v=>/^r(?:[0-9]|1[01])$/.test(v)))
      this.emit('rooms',this.rooms)
      return
    }
    if(src==='left'||src==='missing'){
      const channel=this.channels.get(key)
      if(src==='left'||channel?.key===op)channel?.close(true)
      return
    }
    if(typeof src!=='string'||!this.expand(src)||typeof key!=='string'||!/^[a-f0-9]{24}$/.test(key)||typeof value!=='string')return
    let c=this.channels.get(src)
    if(op==='hi'){
      if(c||this.channels.size>=12)return
      c=new Channel(this,src,key,false)
      this.channels.set(src,c)
      this.emit('connection',c)
    }
    if(c?.key!==key)return
    if(op==='bye')c.close(true)
    else c.accept(op,value)
  }
  visit(token,value){
    if(this.scope.world&&this.wire[0]==='u'&&this.open)try{
      this.socket.send(JSON.stringify(['visit',token,value]))
    }catch{this.fail('offline')}
  }
  advertise(visible){
    if(!this.scope.world||this.wire[0]!=='r'||!this.open||this.visible===visible)return
    this.visible=visible
    try{this.socket.send(visible?'show':'hide')}catch{this.fail('offline')}
  }
  admitted(){
    if(!this.scope.world||this.wire[0]!=='g'||!this.open)return
    try{this.socket.send('drive')}catch{this.fail('offline')}
  }
  dial(id){
    if(!this.open||this.channels.size>=12||this.channels.has(id))return
    const c=new Channel(this,id,random(),true)
    this.channels.set(id,c)
    c.hello().catch(()=>c.close())
    return c
  }
  batch=[]
  bytes=0
  next=0
  post(c,op,data,urgent=false){
    if(!this.open||this.socket.bufferedAmount>131072)throw Error('Bridge unavailable')
    const raw=JSON.stringify([c.dst,c.key,op,data])
    if(this.bytes+raw.length+3>49152||this.batch.length>=24)this.flush()
    this.batch.push(raw)
    this.bytes+=raw.length+1
    if(op!=='data'||urgent||this.channels.size===1&&performance.now()>=this.next)this.flush()
    else if(!this.inFlight){
      // Coalesce the host's forwarded poses. Keep handshakes and ping
      // responses immediate and keep every channel in encryption order.
      this.inFlight=setTimeout(()=>{
        try{this.flush()}catch{this.fail('offline')}
      },Math.max(1,this.next-performance.now()))
    }
  }
  flush(){
    clearTimeout(this.inFlight)
    this.inFlight=0
    if(!this.batch.length)return
    if(!this.open||this.socket.bufferedAmount>131072)throw Error('Bridge unavailable')
    this.socket.send(this.batch.length===1?this.batch[0]:'['+this.batch.join(',')+']')
    // A pair sends paced snapshots. Longer batching is useful only for
    // forwarding multiple seats through the same room socket.
    this.next=performance.now()+(this.channels.size>1?46:6)
    this.batch.length=this.bytes=0
  }
  fail(type){
    if(this.closed)return
    const wasOpen=this.open
    this.destroy()
    this.emit(wasOpen?'disconnected':'error',{type})
  }
  destroy(){
    if(this.closed)return
    this.closed=true;this.open=false
    clearInterval(this.pulse)
    clearTimeout(this.inFlight)
    this.batch.length=this.bytes=0
    clearTimeout(this.timeout)
    for(const c of this.channels.values())c.close(true)
    this.channels.clear()
    this.socket?.close()
  }
}
export const randomWire=random
