import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const root=process.argv[2],file=process.argv[3]
const RealWebSocket=globalThis.WebSocket
globalThis.WebSocket=class extends RealWebSocket{constructor(url){super(url,{headers:{Origin:'https://triple6xseven.github.io'}})}}
globalThis.location={origin:'https://triple6xseven.github.io'}
const {Bridge}=await import(pathToFileURL(root+'/src/link/bridge.js'))
const h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('highway:world:v1|LOOPBACK'))),b=>b.toString(16).padStart(2,'0')).join('')
const host=new Bridge({id:h.slice(0,32),tag:h.slice(32),world:true},'r0','local-proof')
try{
 await new Promise((ok,no)=>{
  const t=setTimeout(()=>no(Error('real native peer timed out')),15000)
  let got=0
  host.on('open',()=>writeFileSync(file,'ready\n',{flag:'wx'}))
  host.on('error',e=>{clearTimeout(t);no(Error(e.type))})
  host.on('connection',c=>{
   assert.equal(c.peer,'gnativeprobe')
   c.on('data',data=>{
    assert.equal(data,'{"type":"probe","value":"native-loopback-token-native-to-web"}')
    assert.equal(++got,1)
    c.send('{"type":"probe","value":"native-loopback-token-web-to-native"}')
   })
   c.on('close',()=>{clearTimeout(t);assert.equal(got,1);assert.equal(c.encrypted,1);assert.equal(c.decrypted,1);ok()})
  })
 })
 console.log('WEB_REAL_NATIVE_PEER_PASS actualCiphertextEachDirection=true nativeByeObserved=true')
}finally{host.destroy()}
