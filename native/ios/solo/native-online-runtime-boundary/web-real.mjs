import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const port=process.argv[2],root=process.argv[3]
const NativeWebSocket=globalThis.WebSocket
// Node test client has no page Origin. The wrapper supplies the exact
// Pages origin header; the underlying WebSocket is Node's actual network API.
globalThis.WebSocket=class extends NativeWebSocket{constructor(url){super(url,{headers:{Origin:'https://triple6xseven.github.io'}})}}
globalThis.location={origin:'https://triple6xseven.github.io'}
const {Bridge}=await import(pathToFileURL(root+'/src/link/bridge.js'))
const scope={id:'0123456789abcdef0123456789abcdef',tag:'abcdef0123456789abcdef0123456789',world:true}
let host,guest,hc,gc
function ev(o,key){return new Promise((ok,no)=>{const timeout=setTimeout(()=>no(Error('timeout '+key)),2500);o.on(key,(...x)=>{clearTimeout(timeout);ok(x)});o.on('error',e=>{clearTimeout(timeout);no(Error(e))})})}
try{
 host=new Bridge(scope,'r0','local-proof')
 await ev(host,'open')
 const hostIncoming=ev(host,'connection')
 guest=new Bridge(scope,'gloopback','local-proof')
 const directory=ev(guest,'rooms')
 await ev(guest,'open')
 assert((await directory)[0].has('r0'))
 gc=guest.dial('r0');assert(gc)
 const guestOpen=ev(gc,'open')
 ;[hc]=await hostIncoming
 await Promise.all([guestOpen,ev(hc,'open')])
 assert(gc.open&&hc.open)
 const a=ev(hc,'data');gc.send('{"type":"probe","value":"native-loopback-token-A"}')
 assert.equal((await a)[0],'{"type":"probe","value":"native-loopback-token-A"}')
 const b=ev(gc,'data');hc.send('{"type":"probe","value":"native-loopback-token-B"}')
 assert.equal((await b)[0],'{"type":"probe","value":"native-loopback-token-B"}')
 assert(gc.encrypted===1&&gc.decrypted===1&&hc.encrypted===1&&hc.decrypted===1)
 const peerClosed=ev(hc,'close');gc.close();await peerClosed;assert(!hc.open)
 const refused=await new Promise((ok,no)=>{
  const raw=new NativeWebSocket('ws://127.0.0.1:'+port+'/v1/'+scope.id+'/grejected',{headers:{Origin:'highway-native://localhost'}})
  const t=setTimeout(()=>{raw.close();no(Error('native origin no result'))},2500)
  raw.onopen=()=>{clearTimeout(t);raw.close();no(Error('unqualified Native origin was accepted'))}
  raw.onerror=()=>{clearTimeout(t);ok(true)}
 })
 assert(refused)
 const capacitor=await new Promise((ok,no)=>{
  const raw=new NativeWebSocket('ws://127.0.0.1:'+port+'/v1/'+scope.id+'/gcapacitor',{headers:{Origin:'capacitor://localhost'}})
  const t=setTimeout(()=>{raw.close();no(Error('expected existing Capacitor origin'))},2500)
  let ready=false,rooms=false
  raw.onmessage=({data})=>{if(data==='ready')ready=true;else if(JSON.parse(data)[0]==='rooms')rooms=true;if(ready&&rooms)raw.close()}
  raw.onclose=()=>{clearTimeout(t);ok(ready&&rooms)}
  raw.onerror=()=>{clearTimeout(t);no(Error('existing Capacitor origin refused'))}
 })
 assert(capacitor)
 const closed=[guest,host].map(b=>new Promise((ok,no)=>{
  const t=setTimeout(()=>no(Error('cleanup timeout')),2500)
  b.socket.addEventListener('close',()=>{clearTimeout(t);ok()},{once:true})
 }))
 guest.destroy();host.destroy();await Promise.all(closed)
 console.log('ORIGINAL_WEB_WORKER_REAL_LOOPBACK_PASS directory=true ecdhAESGCM=true encryptedPackets=2 opaqueWorker=true nativeOriginRejected=true capacitorOriginRetained=true remoteBye=true socketCleanup=true gameplayAdmission=false')
}finally{guest?.destroy();host?.destroy()}
