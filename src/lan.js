import { QuickLink } from './quick-link.js'
import { networkKey } from './network-key.js'

// Signalling only names a small group of Highway rooms. A matching gateway
// is a hint, never permission to join. Exchange previews over a direct,
// host-candidate-only channel, then wait for both players' explicit consent.
const protocol='hw-lan-v1'
const slots=3
const offline='Discovery needs internet. Use Hotspot QR for offline play.'
const unavailable='Discovery unavailable. Retry or use Short code or Hotspot QR.'
const lost='The room closed. Search again to reconnect.'
const nextId=()=>Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(36)).join('')
const send=(c,data)=>{
  if(!c.open)return false
  try { c.send(JSON.stringify(data));return true } catch {return false}
}

export class LanLink extends QuickLink {
  constructor(callbacks){
    super(callbacks)
    this.events=callbacks
    this.connections=new Map()
    this.cancel=new AbortController()
  }
  async start(host){
    this.host=host
    if(navigator.onLine===false)return this.fail(offline)
    this.timer=setTimeout(()=>this.fail(unavailable),16000)
    try{
      const [key,{Peer}]=await Promise.all([networkKey(this.cancel.signal),import('peerjs')])
      if(this.closed)return
      this.prefix=protocol+'-'+key.slice(0,32)+'-'
      this.register(Peer,0)
    }catch{
      if(!this.closed)this.fail(unavailable)
    }
  }
  register(Peer,slot){
    if(this.closed)return
    if(slot>=slots)return this.fail('Nearby rooms are full. Try a short code.')
    const id=this.host?this.prefix+slot:protocol+'-guest-'+nextId()
    const peer=this.peer=new Peer(id,{secure:true,debug:0,config:{iceServers:[]}})
    const active=()=>!this.closed&&!this.connected&&this.peer===peer
    peer.on('error',error=>{
      if(!active())return
      // Missing slots are normal while the guest waits for the host.
      // Release a pending connection promptly when discovery returns no match.
      if(error.type==='peer-unavailable'){
        for(const [id,{c}] of this.connections){
          if(!c.open&&error.message?.endsWith(id))this.drop(c)
        }
        return
      }
      if(error.type==='webrtc')return
      if(this.host&&error.type==='unavailable-id'){
        this.peer=null
        peer.destroy()
        this.register(Peer,slot+1)
      }else this.fail(unavailable)
    })
    peer.on('disconnected',()=>{if(active())this.fail(unavailable)})
    peer.on('connection',c=>{
      if(!active()||!this.host||this.connections.size>=6||this.connections.has(c.peer)||
        c.label!==protocol||c.serialization!=='json'||!c.peer.startsWith(protocol+'-guest-')){
        c.close()
        return
      }
      this.watch(c)
    })
    peer.on('open',()=>{
      if(!active())return
      clearTimeout(this.timer)
      this.timer=setTimeout(()=>this.fail(this.host?'Room expired. Create a new room.':'Search paused. Tap Refresh to look again.'),180000)
      this.events.ready()
      if(this.host)return
      const search=()=>{
        if(!active()||this.requested||document.hidden)return
        for(let i=0;i<slots;i++){
          const target=this.prefix+i
          if(this.connections.has(target))continue
          try{
            const c=peer.connect(target,{label:protocol,serialization:'json',reliable:true})
            if(c)this.watch(c)
          }catch{return this.fail(unavailable)}
        }
      }
      search()
      this.refresh=setInterval(search,8000)
    })
  }
  watch(c){
    const entry={c,card:null,timeout:setTimeout(()=>this.drop(c),7300)}
    this.connections.set(c.peer,entry)
    c.on('open',()=>{
      if(this.closed||this.connected||this.connections.get(c.peer)!==entry)return
      if(this.host){
        clearTimeout(entry.timeout)
        send(c,{type:'preview',data:this.events.preview()})
      }
    })
    c.on('data',raw=>{
      if(this.closed||this.connections.get(c.peer)!==entry||typeof raw!=='string'||raw.length>8192)return
      let msg
      try{msg=JSON.parse(raw)}catch{return}
      if(!msg||typeof msg!=='object')return
      if(this.connected){
        if(this.link===c)this.receive(msg)
        return
      }
      if(!c.open)return
      if(this.host){
        if(msg.type!=='knock'||!msg.data||this.requested===c)return
        if(this.requested){send(c,{type:'busy'});return}
        this.requested=c
        clearTimeout(entry.timeout)
        entry.timeout=setTimeout(()=>this.decline(),30000)
        this.events.request(msg.data)
      }else if(!this.requested&&msg.type==='preview'&&!entry.card&&msg.data){
        clearTimeout(entry.timeout)
        entry.card=msg.data
        this.list()
      }else if(this.requested===c){
        if(msg.type==='allow')this.admit(c)
        if(msg.type==='busy')this.fail('Another driver is joining. Choose a different room.')
        if(msg.type==='deny')this.fail('The host declined or the request timed out.')
      }
    })
    c.on('error',()=>this.drop(c))
    c.on('close',()=>this.drop(c))
  }
  list(){
    if(this.closed||this.connected||this.host||this.requested)return
    const rooms=[]
    for(const entry of this.connections.values()){
      if(entry.card&&entry.c.open)rooms.push({info:entry.card,join:me=>this.knock(entry,me)})
    }
    this.events.rooms(rooms)
  }
  knock(entry,me){
    if(this.host||this.closed||this.requested||this.connected||
      this.connections.get(entry.c.peer)!==entry||!entry.card||!entry.c.open)return false
    this.requested=entry.c
    if(!send(entry.c,{type:'knock',data:me})){this.requested=null;return false}
    clearTimeout(this.timer)
    this.timer=setTimeout(()=>this.fail('No answer. Choose a room to try again.'),33000)
    return true
  }
  decline(){
    if(this.closed||!this.host||!this.requested||this.connected)return
    const c=this.requested
    this.requested=null
    clearTimeout(this.connections.get(c.peer)?.timeout)
    send(c,{type:'deny'})
    this.events.request(null)
  }
  accept(){
    if(this.closed||!this.host||!this.requested||this.connected)return
    const c=this.requested
    if(send(c,{type:'allow'}))this.admit(c)
    else this.drop(c)
  }
  admit(c){
    this.connected=true
    this.link=c
    this.requested=null
    clearTimeout(this.timer)
    clearInterval(this.refresh)
    clearTimeout(this.connections.get(c.peer).timeout)
    for(const {c:other} of this.connections.values())if(c!==other)this.drop(other)
    this.peer.disconnect()
    this.open()
  }
  drop(c){
    const entry=this.connections.get(c.peer)
    if(entry?.c!==c)return
    this.connections.delete(c.peer)
    clearTimeout(entry.timeout)
    c.close()
    if(this.closed)return
    if(c===this.link)return this.fail('Your friend left the room.')
    if(this.requested===c){
      this.requested=null
      if(!this.host)return this.fail(lost)
      this.events.request(null)
    }
    if(entry.card)this.list()
  }
  close(){
    if(this.closed)return
    this.cancel.abort()
    clearInterval(this.refresh)
    const entries=[...this.connections.values()]
    this.connections.clear()
    super.close()
    for(const entry of entries){
      clearTimeout(entry.timeout)
      if(entry.c!==this.link)entry.c.close()
    }
  }
}
