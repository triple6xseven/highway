import {Bridge,Events,bridgeUrl,randomWire} from './bridge.js'

// An outgoing connection chooses a transport once, before the first game
// packet. Never replay a knock, change the sender or reset the physics on
// a late ICE callback. Hosts listen on both paths using the same seat map.
class Outgoing extends Events{
  open=false
  ended=false
  constructor(parent,id,options){
    super()
    this.parent=parent
    this.peer=id
    this.options=options
    this.expire=setTimeout(()=>this.close(),11000)
  }
  start(){
    if(this.ended||this.chosen||this.parent.inactive)return
    this.wantsBridge=false
    clearTimeout(this.grace)
    this.grace=setTimeout(()=>this.fallback(),1950)
    const direct=this.parent.direct
    this.waitingDirect=!!direct&&!direct.open
    if(direct?.open){
      try{
        const c=direct.connect(this.peer,this.options)
        if(c){
          this.native=c
          this.listen(c)
        }
      }catch{}
    }
    if(!this.native)this.fallback()
  }
  get missingOffer(){
    return !!this.expiredOffer&&!this.native&&!this.alternate&&!this.retry&&!this.ended
  }
  get relay(){return !!this.chosen?.relay}
  get bufferSize(){return this.chosen?.bufferSize??0}
  get dataChannel(){return this.chosen?.dataChannel}
  get peerConnection(){return this.chosen?.peerConnection}
  listen(c){
    c.on('open',()=>{
      if(this.ended||this.chosen||(c!==this.native&&c!==this.alternate))return c.close()
      this.chosen=c
      this.open=true
      clearTimeout(this.expire)
      clearTimeout(this.grace)
      if(this.native!==c)this.native?.close()
      if(this.alternate!==c)this.alternate?.close()
      this.emit('open')
    })
    c.on('data',data=>{if(c===this.chosen&&this.open)this.emit('data',data)})
    const failed=()=>{
      if(this.ended)return
      if(this.chosen){
        if(c===this.chosen)this.close()
        return
      }
      if(this.native===c){
        this.native=null
        this.fallback()
      }
      if(this.alternate===c){
        this.alternate=null
        if(!this.native)this.close()
      }
    }
    c.on('error',failed)
    c.on('close',failed)
  }
  missing(){
    if(this.chosen||this.ended||this.alternate)return
    const old=this.native
    this.native=null
    old?.close()
    this.expiredOffer=true
    this.fallback()
  }
  fallback(){
    if(this.chosen||this.ended||this.parent.inactive||this.alternate||this.retry)return
    this.wantsBridge=true
    const relay=this.parent.bridge
    const dst=this.parent.shorten(this.peer)
    if(!relay?.open||!dst||dst[0]==='r'&&!relay.rooms.has(dst))return
    // A guest may already be browsing an empty directory when the host
    // starts driving. Its original WebRTC offer was for a vacant slot.
    // Retry that offer once before spending relay traffic on a local ride.
    if(this.expiredOffer&&!this.retried&&this.parent.direct?.open){
      this.retried=true
      clearTimeout(this.grace)
      this.retry=setTimeout(()=>{
        this.retry=0
        if(!this.ended&&!this.chosen)this.start()
      },260)
      return
    }
    const c=relay.dial(dst)
    if(c){
      this.alternate=c
      this.listen(c)
    }
  }
  send(data){
    if(!this.open)throw Error('Link closed')
    this.chosen.send(data)
  }
  close(){
    if(this.ended)return
    this.open=false;this.ended=true
    this.parent.pending.delete(this.peer)
    clearTimeout(this.grace)
    clearTimeout(this.retry)
    clearTimeout(this.expire)
    this.native?.close()
    this.alternate?.close()
    this.emit('close')
    this.listeners.clear()
  }
}

export function linkTransport(Peer,scope,label,prefix){
  const presence=label==='hw-live-v1'
  if(!scope.world&&!bridgeUrl(scope,'test'))return Peer
  const shorten=id=>{
    if(!id.startsWith(prefix))return ''
    const suffix=id.slice(prefix.length)
    return presence?'p'+suffix.replace(/^-/,''):'r'+suffix
  }
  const expand=id=>{
    if(presence)return /^p([0-9a-f]{16})?$/.test(id)?prefix+(id==='p'?'':'-'+id.slice(1)):''
    if(/^r\d{1,2}$/.test(id))return prefix+id.slice(1)
    return /^g[0-9a-f]{24}$/.test(id)?label+'-guest-b-'+id.slice(1):''
  }
  return class Hybrid extends Events{
    pending=new Map()
    ended=false
    open=false
    constructor(id,opts){
      super()
      this.id=id
      this.shorten=shorten
      const ad=id.startsWith(prefix),wire=ad?shorten(id):'g'+randomWire()
      const notify=()=>{
        if(this.open||this.ended||this.inactive)return
        // A delayed announcement can outlive the route that scheduled it.
        if(!this.direct?.open&&!this.bridge?.open)return
        clearTimeout(this.wait)
        clearTimeout(this.headStart)
        this.open=true
        this.emit('open',id)
      }
      const taken=()=>{
        if(this.ended||this.inactive)return
        this.emit('error',{type:'unavailable-id'})
      }
      const lost=()=>{
        if(this.ended||this.inactive)return
        // Prefer a pending direct route only while it can still open.
        // A ready survivor doesn't need the rest of the grace period.
        if(this.direct?.open||this.bridge?.open)return notify()
        if(this.direct||this.bridge)return
        if(this.open)this.emit('disconnected')
        else this.emit('error',{type:'network'})
      }
      const inbound=c=>{
        if(this.ended||this.inactive)return c.close()
        this.emit('connection',c)
      }
      if(!scope.world){
        try{
          const direct=this.direct=new Peer(id,opts)
          direct.on('open',()=>{
            if(this.direct!==direct)return
            if(!this.bridge||!ad||this.bridge.open)notify()
            else this.wait=setTimeout(notify,1800)
            // Discovery may already be browsing via the relay. Give an
            // unlisted Wi-Fi room its first native offer without waiting
            // for the pending slot to expire; leave active relays alone.
            if(!this.ended&&!this.inactive)for(const c of this.pending.values()){
              if(c.waitingDirect&&!c.alternate&&!c.chosen)c.start()
            }
          })
          direct.on('connection',c=>this.direct===direct?inbound(c):c.close())
          direct.on('error',error=>{
            if(this.direct!==direct)return
            if(error.type==='peer-unavailable'){
              for(const [target,c] of this.pending)if(error.message?.endsWith(target))c.missing()
            }else if(error.type==='unavailable-id'&&!this.open)taken()
            else if(error.type!=='webrtc'&&error.type!=='unavailable-id')this.failDirect(direct,lost)
          })
          direct.on('disconnected',()=>this.failDirect(direct,lost))
        }catch{this.direct=null}
      }
      try{
        const bridge=this.bridge=new Bridge(scope,wire,label,expand)
        const ownsBridge=()=>this.bridge===bridge&&!this.ended&&!this.inactive
        bridge.on('connection',c=>ownsBridge()?inbound(c):c.close())
        bridge.on('open',()=>{
          if(!ownsBridge())return
          if(this.direct&&!this.direct.open){
            this.headStart=setTimeout(notify,1750)
          }else notify()
          for(const c of this.pending.values())if(c.wantsBridge)c.fallback()
        })
        bridge.on('rooms',()=>{
          if(!ownsBridge())return
          for(const c of this.pending.values())if(c.wantsBridge)c.fallback()
        })
        const ended=error=>{
          if(this.bridge!==bridge||this.ended)return
          this.bridge=null
          if(error?.type==='unavailable-id'&&!this.open)return taken()
          lost()
        }
        bridge.on('error',ended)
        bridge.on('disconnected',ended)
      }catch{this.bridge=null;queueMicrotask(lost)}
    }
    failDirect(peer,lost){
      if(this.direct!==peer||this.ended)return
      this.retired=peer
      this.direct=null
      lost()
    }
    connect(id,options){
      if(!this.open||this.ended||this.inactive||this.pending.has(id))return
      const c=new Outgoing(this,id,options)
      this.pending.set(id,c)
      queueMicrotask(()=>{if(!c.ended)c.start()})
      return c
    }
    disconnect(){
      this.inactive=true
      // Signalling can stand down without cutting the admitted transport.
      // A pending directory dial, however, has no owner in the drive.
      for(const c of this.pending.values())if(!c.chosen)c.close()
      this.direct?.disconnect()
      if(!Array.from(this.bridge?.channels.values()??[]).some(c=>c.open))this.bridge?.destroy()
    }
    destroy(){
      this.ended=true;this.open=false
      clearTimeout(this.wait)
      clearTimeout(this.headStart)
      for(const c of this.pending.values())c.close()
      this.direct?.destroy()
      this.retired?.destroy()
      this.bridge?.destroy()
    }
  }
}
