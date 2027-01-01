import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const [root,done]=process.argv.slice(2)
const RealWebSocket=globalThis.WebSocket
globalThis.WebSocket=class extends RealWebSocket{constructor(url){super(url,{headers:{Origin:'https://triple6xseven.github.io'}})}}
globalThis.location={origin:'https://triple6xseven.github.io'}
const {Bridge}=await import(pathToFileURL(root+'/src/link/bridge.js'))
const h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('highway:world:v1|LOBBYPROOF'))),n=>n.toString(16).padStart(2,'0')).join('')
const scope={id:h.slice(0,32),tag:h.slice(32),world:true}
async function run(wire,join){
 const bridge=new Bridge(scope,wire,'hw-lan-v2')
 try{
  await new Promise((ok,no)=>{
   const timeout=setTimeout(()=>no(Error('original real Web guest timeout')),4500)
   let preview=0,allow=0,profile=0,rules=0,channel;const order=[]
   const complete=()=>{
    clearTimeout(timeout)
    if(join){
     assert(order.includes('directoryWithdrawn')&&order.includes('allow'))
     console.log('ORIGINAL_REAL_LANLINK_ORDER '+JSON.stringify(order))
    }
    channel.close()
    // Actual socket close event, not an artificial departure callback.
    bridge.socket.addEventListener('close',()=>ok(),{once:true})
    bridge.destroy()
   }
   bridge.on('error',e=>{clearTimeout(timeout);no(Error(e.type))})
   bridge.on('rooms',rooms=>{
    if(!rooms.has('r0')){if(channel&&join)order.push('directoryWithdrawn');return}
    if(channel)return
    channel=bridge.dial('r0');assert(channel)
    channel.on('data',text=>{
     const m=JSON.parse(text);order.push(m.type)
     if(m.type==='preview'){
      assert.equal(++preview,1);assert.equal(m.data.openRide,1);assert.equal(m.data.rideId,42)
      assert.equal(m.data.size,1);assert.equal(m.data.max,2)
      if(!join){complete();return}
      order.push('knock');channel.send(JSON.stringify({type:'knock',party:1,openRide:1,rideId:42,data:{nick:'NativeProbe',hero:0,variant:31,paint:0,rim:0,stripe:false}}))
     }else if(m.type==='allow'){
      assert.equal(++allow,1);assert.equal(m.seat,1);assert.equal(m.party,1)
     }else if(m.type==='profile'){
      assert.equal(++profile,1);assert.equal(m.city,'cg4-a41')
     }else if(m.type==='rules'){
      assert.equal(++rules,1);assert.equal(m.data.length,-5)
     }else throw Error('unexpected original host packet '+m.type)
     if(join&&allow===1&&profile===1&&rules===1)complete()
    })
   })
  })
 }finally{bridge.destroy()}
}
await run('g'+'a'.repeat(24),true)
await run('g'+'b'.repeat(24),false)
writeFileSync(done,'done\n',{flag:'wx'})
console.log('ORIGINAL_REAL_WEB_CONTROL_PASS hostAllowAndProfileAndRules=true secondWatcherNoKnock=true nativeOwnerExecuted=false gameplayAdmission=false')
