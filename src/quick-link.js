// The cloud rendezvous is used only when the player chooses a short code.
// Disconnect from signalling as soon as the direct channel is established.
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function randomRoom(){
  return Array.from(crypto.getRandomValues(new Uint8Array(5)),x=>alphabet[x&31]).join('')
}
export function normalizeRoom(value){
  const plain=value.trim()
  return /^[a-z0-9]{3,8}$/i.test(plain)?plain.toUpperCase():''
}
const version='hw-afterglow-2'
const errors={
  'unavailable-id':'That name is taken. Try another room code.',
  'peer-unavailable':'Room not found. Check the code and ask the host to keep it open.',
  'browser-incompatible':'Open Highway in Safari or Chrome to use WebRTC.',
  'webrtc':'Could not link the phones. Check Wi-Fi or try Hotspot QR.'
}
const offline='Short codes need internet. Try Hotspot QR on the same Wi-Fi.'
const failed='Could not reach the room service. Retry or use Hotspot QR.'
export class QuickLink {
  constructor({onMessage,onOpen,onClose}){
    this.receive=onMessage
    this.open=onOpen
    this.disconnected=onClose
    this.closed=false
  }
  async start(host,code,waiting){
    if(navigator.onLine===false)return this.fail(offline)
    this.timer=setTimeout(()=>this.fail(failed),13500)
    try{
      const {Peer}=await import('peerjs')
      if(this.closed)return
      const id=version+'-'+code.toLowerCase()
      const guest=version+'-guest-'+Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(36)).join('')
      const peer=this.peer=new Peer(host?id:guest,{
        secure:true,debug:0,
        config:{iceServers:[{urls:'stun:stun.l.google.com:19302'}]}
      })
      peer.on('error',error=>{
        if(!this.connected)this.fail(errors[error.type]||failed)
      })
      peer.on('disconnected',()=>{
        if(!this.connected&&!this.closed)this.fail(failed)
      })
      peer.on('open',()=>{
        if(this.closed)return
        clearTimeout(this.timer)
        if(host){
          waiting()
          this.timer=setTimeout(()=>this.fail('Room expired. Create a fresh code.'),180000)
        }else this.attach(peer.connect(id,{label:version,serialization:'json',reliable:true}))
      })
      peer.on('connection',conn=>{
        if(!host||this.link||conn.label!==version||conn.serialization!=='json'){
          conn.close()
          return
        }
        this.attach(conn)
      })
    }catch{this.fail(failed)}
  }
  attach(link){
    if(!link||this.closed)return this.fail(failed)
    this.link=link
    clearTimeout(this.timer)
    this.timer=setTimeout(()=>this.fail(errors.webrtc),18000)
    link.on('open',()=>{
      if(this.closed||this.connected)return
      clearTimeout(this.timer)
      this.connected=true
      this.peer.disconnect()
      this.open()
    })
    link.on('data',data=>{
      if(!this.closed&&this.connected&&typeof data==='string'&&data.length<=8192){
        let msg
        try{msg=JSON.parse(data)}catch{return}
        if(msg&&typeof msg==='object')this.receive(msg)
      }
    })
    link.on('close',()=>this.fail('Your friend left the room.'))
    link.on('error',()=>this.fail(errors.webrtc))
  }
  send(data){
    const c=this.link
    if(!this.connected||!c?.open||c.bufferSize>16||c.dataChannel?.bufferedAmount>65536)return false
    try{
      const payload=JSON.stringify(data)
      if(!payload||payload.length>8192)return false
      c.send(payload)
      return true
    }catch{return false}
  }
  close(){
    if(this.closed)return
    this.closed=true
    this.connected=false
    clearTimeout(this.timer)
    this.link?.close()
    this.peer?.destroy()
  }
  fail(reason){
    if(this.closed)return
    this.close()
    this.disconnected(reason)
  }
}
