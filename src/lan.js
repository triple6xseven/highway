import {linkTransport} from './link/route-peer.js'
import { QuickLink } from './quick-link.js'
import {directConfig,lanScope,selectedPath} from './lan-route.js'
import { LanParty, maxDrivers, controlBlocked, sendPacket as send } from './party.js'

// Signalling only names a small group of Highway rooms. A matching gateway
// is a hint, never permission to join. Exchange previews over the chosen
// direct or bridge channel. A public ride has explicit advance consent
// for one compatible guest. All standard rooms still require approval.
const protocol='hw-lan-v2'
const slots=3,worldSlots=12
const answerMs=30000
const offline='Discovery needs internet. Use Hotspot QR for offline play.'
const unavailable='Discovery unavailable. Retry or use Short code or Hotspot QR.'
const lost='The room closed. Search again to reconnect.'
const nextId=()=>Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(36)).join('')

function clearAdmission(entry){
  if(!entry)return
  clearTimeout(entry.timeout)
  clearTimeout(entry.admission?.retry)
  entry.admission=null
}

export class LanLink extends QuickLink {
  constructor(callbacks){
    super(callbacks)
    this.events=callbacks
    this.connections=new Map()
    this.cancel=new AbortController()
    this.party=new LanParty()
    this.lobby=true
    this.seat=0
  }
  get primary(){return this.party.primary}
  get hubPing(){return this.peer?.bridge?.hubPing??null}
  get hasHub(){return !!this.peer?.bridge?.open}
  get path(){return this.connections.get(this.link?.peer)?.path||''}
  get seats(){return this.party.seats}
  sendTo(seat,message){
    if(!this.connected)return false
    return this.host?this.party.sendTo(seat,message):seat===0&&this.send(message)
  }
  broadcast(message,exceptSeat){
    return !!(this.connected&&this.host&&this.party.broadcast(message,exceptSeat))
  }
  // An accepted pair may switch modes in the lobby. Keep the host's
  // directory connection separate from whether it advertises a room.
  preview(){
    if(!this.host||this.closed||!this.lobby)return
    if(this.connected&&(!this.multi||this.party.size>=maxDrivers))return
    const info=this.events.preview()
    if(info.openRide===1)return this.connected?undefined:{...info,size:1,max:2}
    const arcade=[-2,-5].includes(info.rules?.length)&&!!this.events.extraRequest
    if(this.connected&&!arcade)return
    return {...info,size:this.party.size,max:arcade?maxDrivers:2}
  }
  // At the quick timer an unqueried slot is not evidence that a room
  // exists. An advertisement from this scope or an open connection waiting
  // for its first preview is. Do not extend scans for empty Wi-Fi slots.
  get awaitingPreview(){
    if(this.closed||this.host||this.requested||this.connected)return false
    for(const entry of this.connections.values())if(entry.c.open&&!entry.card)return true
    for(const id of this.peer?.bridge?.rooms??[]){
      if(!this.connections.get(this.prefix+id.slice(1))?.card)return true
    }
    return false
  }
  setLobby(open){
    this.lobby=!!open
    this.refreshPreview()
  }
  refreshPreview(){
    if(!this.host||this.closed)return
    const data=this.preview()
    this.peer?.bridge?.advertise(!!data)
    if(!data&&this.requested)this.decline()
    for(const entry of this.connections.values()){
      if(entry.seat)continue
      if(!data)this.drop(entry.c)
      else if(entry.c.open)this.publishPreview(entry,data,true)
    }
  }
  publishPreview(entry,data,retry){
    const c=entry.c
    // A watcher that has already knocked is waiting for consent, not cards.
    if(entry.seat||this.requested===c||entry.previewRetry)return
    if(!data||!c.open)return this.drop(c)
    const snapshot=JSON.stringify(data)
    if(snapshot===entry.lastPreview)return
    if(send(c,{type:'preview',data})){entry.lastPreview=snapshot;return}
    if(!retry||!c.open||this.connections.get(c.peer)!==entry)return this.drop(c)
    // Coalesce refreshes from the roster, profile and rules. Retry once
    // with the current room, then let discovery redial a stalled watcher.
    entry.previewRetry=setTimeout(()=>{
      entry.previewRetry=null
      if(this.connections.get(c.peer)===entry)this.publishPreview(entry,this.preview(),false)
    },300)
  }
  async start(host){
    this.host=host
    if(navigator.onLine===false)return this.fail(offline)
    this.timer=setTimeout(()=>this.fail(unavailable),16000)
    try{
      const [scope,{Peer}]=await Promise.all([lanScope(this.events.group,this.cancel.signal,!!this.events.world),this.events.world?{}:import('peerjs')])
      if(this.closed)return
      this.scope=scope
      this.prefix=protocol+'-'+scope.id+'-'
      this.limit=scope.world?worldSlots:slots
      this.register(linkTransport(Peer,scope,protocol,this.prefix),0)
    }catch{
      if(!this.closed)this.fail(unavailable)
    }
  }
  register(Peer,slot){
    if(this.closed)return
    if(slot>=this.limit)return this.fail('Room list full. Use a group or short code.')
    const id=this.host?this.prefix+slot:protocol+'-guest-'+nextId()
    const peer=this.peer=new Peer(id,{secure:true,debug:0,config:directConfig()})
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
        // Another quick driver may have claimed this slot since the scan.
        if(!this.events.occupied?.(slot))this.register(Peer,slot+1)
      }else this.fail(unavailable)
    })
    peer.on('disconnected',()=>{if(active())this.fail(unavailable)})
    peer.on('connection',c=>{
      if(this.peer!==peer||!this.preview()||this.connections.size>=6+this.party.links.size||this.connections.has(c.peer)||
        c.metadata?.group!==this.scope.tag||c.label!==protocol||c.serialization!=='json'||!c.peer.startsWith(protocol+'-guest-')){
        c.close()
        return
      }
      this.watch(c)
    })
    peer.on('open',()=>{
      if(!active())return
      clearTimeout(this.timer)
      if(!this.host||this.events.preview?.()?.openRide!==1){
        this.timer=setTimeout(()=>this.fail(this.host?'Room expired. Create a new room.':'Search paused. Tap Refresh to look again.'),180000)
      }
      this.events.ready()
      // A caller may switch roles or retire discovery from inside a callback.
      if(this.host||!active())return
      const search=()=>{
        if(!active()||this.requested||document.hidden)return
        for(let i=0;i<this.limit;i++){
          // Global has no direct path: a vacant slot cannot answer. Avoid
          // creating timed connections until the directory advertises it.
          // Wi-Fi still probes each slot independently of the bridge.
          if(this.scope.world&&!peer.bridge?.rooms.has('r'+i))continue
          const target=this.prefix+i
          if(this.connections.has(target))continue
          try{
            const c=peer.connect(target,{label:protocol,metadata:{group:this.scope.tag},serialization:'json',reliable:true})
            if(!active()){c?.close();return}
            if(c)this.watch(c)
          }catch{
            if(active())this.fail(unavailable)
            return
          }
        }
      }
      this.rescan=()=>{
        if(!active())return
        // A slow offer is not an absent room. Repeated taps must not cancel
        // a real handshake; timed-out or explicitly missing slots may retry.
        for(const {c} of this.connections.values())if(c.missingOffer)this.drop(c)
        search()
        if(!active())return
        clearTimeout(this.manual)
        this.manual=setTimeout(()=>{if(active())this.list()},800)
      }
      // A room may appear after a previous attempt for its slot expired.
      // React to the public directory immediately, including an empty list.
      peer.bridge?.on('rooms',()=>{
        if(!active()||this.requested)return
        // Global is directory-only. A host may disappear or hide its room
        // before the preview channel closes. Retire withdrawn offers before
        // quick play counts replies; publish only the final, consistent list.
        // On Wi-Fi an unlisted direct host is still a valid room.
        if(this.scope.world){
          for(const [id,{c}] of this.connections){
            if(!peer.bridge.rooms.has('r'+id.slice(this.prefix.length)))this.drop(c,false)
          }
        }
        search()
        this.list()
      })
      search()
      if(active())this.refresh=setInterval(search,8000)
    })
  }
  watch(c){
    const entry={c,card:null,timeout:setTimeout(()=>this.drop(c),12200)}
    this.connections.set(c.peer,entry)
    c.on('open',()=>{
      if(this.closed||this.connections.get(c.peer)!==entry)return
      if(c.relay)entry.path='bridge'
      if(c.peerConnection)selectedPath(c.peerConnection).then(path=>{
        if(this.closed||this.connections.get(c.peer)!==entry)return
        entry.path=path
        if(entry.card)this.list()
      })
      if(this.host){
        clearTimeout(entry.timeout)
        this.publishPreview(entry,this.preview(),false)
      }
    })
    c.on('data',raw=>{
      if(this.closed||this.connections.get(c.peer)!==entry||typeof raw!=='string'||raw.length>8192)return
      let msg
      try{msg=JSON.parse(raw)}catch{return}
      if(!msg||typeof msg!=='object')return
      if(!c.open)return
      if(this.host&&entry.seat){
        this.receive(msg,entry.seat)
        return
      }
      if(!this.host&&this.connected){
        if(this.link===c)this.receive(msg,0)
        return
      }
      if(this.host){
        if(msg.type!=='knock'||!msg.data||this.requested===c)return
        if(this.requested){send(c,{type:'busy'});return}
        const info=this.preview()
        const open=info?.openRide===1
        if(!info||(this.connected&&msg.party!==1)||
          (open&&(msg.party!==1||msg.rideId!==info.rideId||msg.openRide!==1))||
          (!open&&msg.openRide===1)){send(c,{type:'deny'});return}
        this.requested=c
        entry.driver=msg.data
        entry.multi=msg.party===1&&!!this.events.extraRequest
        clearTimeout(entry.timeout)
        const admission=entry.admission={open,rideId:open?info.rideId:null,deadline:Date.now()+answerMs,retry:null}
        entry.timeout=setTimeout(()=>{
          if(this.requested===c&&this.connections.get(c.peer)===entry&&entry.admission===admission)this.decline()
        },answerMs)
        if(open||this.events.acceptInvite?.(msg.invitation))this.accept()
        else this.request(msg.data)
      }else if(!this.requested&&msg.type==='preview'&&msg.data){
        clearTimeout(entry.timeout)
        entry.card=msg.data
        this.list()
      }else if(this.requested===c){
        if(msg.type==='allow'){
          this.seat=Number.isInteger(msg.seat)&&msg.seat>=1&&msg.seat<maxDrivers?msg.seat:1
          this.multi=msg.party===1
          this.admit(c)
        }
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
      if(entry.card&&entry.c.open)rooms.push({key:entry,info:entry.card,path:entry.path,join:(me,invitation)=>this.knock(entry,me,invitation)})
    }
    this.events.rooms(rooms)
  }
  knock(entry,me,invitation){
    if(this.host||this.closed||this.requested||this.connected||
      this.connections.get(entry.c.peer)!==entry||!entry.card||!entry.c.open)return false
    this.requested=entry.c
    const ticket=entry.card.openRide===1?{openRide:1,rideId:entry.card.rideId}:null
    const sent=send(entry.c,{type:'knock',party:1,...ticket,invitation,data:me})
    // A native send failure can close the channel before send() returns.
    // Do not hand a dead attempt to the lobby or arm its answer deadline.
    if(!entry.c.open){this.drop(entry.c);return false}
    if(this.closed||this.requested!==entry.c)return false
    if(!sent){this.requested=null;return false}
    clearTimeout(this.timer)
    this.timer=setTimeout(()=>this.fail('No answer. Choose a room to try again.'),33000)
    return true
  }
  request(profile){
    if(this.connected)this.events.extraRequest(profile)
    else this.events.request(profile)
  }
  decline(){
    if(this.closed||!this.host||!this.requested)return
    const c=this.requested
    this.requested=null
    clearAdmission(this.connections.get(c.peer))
    send(c,{type:'deny'})
    this.request(null)
  }
  accept(){
    if(this.closed||!this.host||!this.requested)return
    const entry=this.connections.get(this.requested.peer),admission=entry?.admission
    if(admission&&admission.retry===null)this.allow(entry,admission,true)
  }
  allow(entry,admission,canRetry){
    const c=entry.c
    const owns=()=>!this.closed&&this.host&&this.requested===c&&
      this.connections.get(c.peer)===entry&&entry.admission===admission&&!entry.seat
    if(!owns())return
    const info=this.preview()
    const seat=this.party.free()
    if(!owns())return
    if(!c.open)return this.drop(c)
    if(!seat||!info||(this.connected&&!entry.multi)||admission.open!==(info.openRide===1)||
      (admission.open&&admission.rideId!==info.rideId)||Date.now()>=admission.deadline)return this.decline()
    // Nothing reached the wire while the queue was full. Give this exact
    // approval one short retry; do not retry an uncertain transport write.
    if(canRetry&&controlBlocked(c.bufferSize||0,c.dataChannel?.bufferedAmount||0)){
      admission.retry=setTimeout(()=>this.allow(entry,admission,false),300)
      return
    }
    const sent=send(c,{type:'allow',seat,party:entry.multi?1:0})
    if(!owns())return
    if(!sent||!c.open)return this.drop(c)
    entry.seat=seat
    this.party.links.set(seat,c)
    if(!this.connected)this.multi=entry.multi
    this.admit(c)
  }
  admit(c){
    const entry=this.connections.get(c.peer),peer=this.peer
    const owns=()=>!this.closed&&c.open&&entry?.c===c&&this.peer===peer&&this.connections.get(c.peer)===entry
    if(!owns())return
    const first=!this.connected
    this.connected=true
    if(first)this.link=c
    this.requested=null
    clearTimeout(this.timer)
    clearTimeout(this.manual)
    clearInterval(this.refresh)
    clearAdmission(entry)
    clearTimeout(entry.previewRetry)
    if(!this.host||!this.multi){
      for(const {c:other} of this.connections.values())if(c!==other)this.drop(other)
      if(!owns())return
      if(!this.host)peer.bridge?.admitted()
      else peer.bridge?.advertise(false)
      if(!owns())return
      peer.disconnect()
    }else this.refreshPreview()
    // Updating or disconnecting the directory can synchronously close the
    // just-admitted channel. Only publish a still-current live seat.
    if(!owns())return
    if(!first){
      this.events.extraRequest(null)
      if(!owns())return
    }
    entry.published=true
    if(first)this.open()
    else this.events.joined(entry.seat,entry.driver)
  }
  drop(c,notifyList=true){
    const entry=this.connections.get(c.peer)
    if(entry?.c!==c)return
    this.connections.delete(c.peer)
    clearAdmission(entry)
    clearTimeout(entry.previewRetry)
    c.close()
    if(this.closed)return
    if(this.host&&entry.seat){
      this.party.links.delete(entry.seat)
      if(!this.primary){
        if(this.events.vacant&&this.events.preview()?.openRide===1){
          this.link=null
          this.connected=false
          this.events.vacant()
          this.refreshPreview()
          return
        }
        return this.fail('Your friend left the room.')
      }
      this.link=this.party.links.get(this.primary)
      // A seat lost before onOpen/joined never entered the game roster.
      // Publishing a departure would stand down the survivors' match.
      if(entry.published)this.events.left(entry.seat,this.primary)
      else if(!this.requested)this.events.extraRequest(null)
      this.refreshPreview()
      return
    }
    if(c===this.link)return this.fail('Your friend left the room.')
    if(this.requested===c){
      this.requested=null
      if(!this.host)return this.fail(lost)
      this.request(null)
    }
    if(entry.card&&notifyList)this.list()
  }
  close(){
    if(this.closed)return
    this.cancel.abort()
    clearTimeout(this.manual)
    clearInterval(this.refresh)
    const entries=[...this.connections.values()]
    this.connections.clear()
    this.party.links.clear()
    super.close()
    for(const entry of entries){
      clearAdmission(entry)
      clearTimeout(entry.previewRetry)
      if(entry.c!==this.link)entry.c.close()
    }
  }
}
