// Playwright routes PeerJS signalling inside this test process. Only the
// gateway lookup uses a fixture. The admitted WebRTC channels, PeerJS client,
// admission, lobby, backpressure and game packets all run in real browsers.
export function localDirectory(){
  const peers=new Map()
  return async page=>{
    await page.addInitScript(()=>{
      const Native=window.RTCPeerConnection
      class GatewayHint {
        createDataChannel(){}
        createOffer(){return Promise.resolve({type:'offer',sdp:''})}
        async setLocalDescription(){
          this.onicecandidate?.({candidate:{address:'8.8.8.8',type:'srflx'}})
          this.onicecandidate?.({candidate:null})
        }
        close(){}
      }
      window.RTCPeerConnection=new Proxy(Native,{
        construct(target,args){
          if(args[0]?.iceServers?.some(x=>x.urls==='stun:stun.l.google.com:19302'))return new GatewayHint()
          return Reflect.construct(target,args)
        }
      })
    })
    await page.routeWebSocket(/^wss:\/\/[^/]*peerjs\.com\//,ws=>{
      const id=new URL(ws.url()).searchParams.get('id')
      if(!id||peers.has(id)){ws.send(JSON.stringify({type:'ID-TAKEN'}));return}
      peers.set(id,ws)
      ws.onClose(()=>{if(peers.get(id)===ws)peers.delete(id)})
      ws.onMessage(raw=>{
        const packet=JSON.parse(String(raw))
        if(!['OFFER','ANSWER','CANDIDATE','LEAVE'].includes(packet.type))return
        const remote=peers.get(packet.dst)
        if(remote)remote.send(JSON.stringify({...packet,src:id}))
        else if(packet.type==='OFFER')ws.send(JSON.stringify({type:'EXPIRE',src:packet.dst}))
      })
      ws.send(JSON.stringify({type:'OPEN'}))
    })
  }
}
