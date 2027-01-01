import assert from 'node:assert/strict'
import {existsSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'
import {contract} from './web-contract.mjs'
const [root,readyFile,doneFile]=process.argv.slice(2)
const {preview,profile,rule}=await contract(root)
const RealWebSocket=globalThis.WebSocket
globalThis.WebSocket=class extends RealWebSocket{constructor(url){super(url,{headers:{Origin:'https://triple6xseven.github.io'}})}}
globalThis.location={origin:'https://triple6xseven.github.io'}
const {LanLink}=await import(pathToFileURL(root+'/src/lan.js'))
let joined=0,vacant=0,unexpected=0,ready=0,closed=false
let link
try{
 link=new LanLink({
  group:'LOBBYPROOF',world:true,preview:()=>preview,extraRequest(){},
  request(){throw Error('exact open ride should admit with original LanLink path')},
  ready(){assert.equal(++ready,1);writeFileSync(readyFile,'ready\n',{flag:'wx'})},
  onMessage(){unexpected++},
  onOpen(){
   assert.equal(++joined,1)
   assert(link.connected&&link.party.size===2&&link.primary===1)
   const hostSeat=link.connections.get(link.link.peer)
   assert.equal(hostSeat.driver.nick,'NativeProbe')
   assert.equal(hostSeat.driver.variant,31)
   assert(link.send(profile)&&link.send(rule))
   console.log('ORIGINAL_LANLINK_ACTUAL_HOST_ALLOW seat=1 party=true profileAndRulesQueued=true gameStarted=false')
  },
  vacant(){vacant++;console.log('ORIGINAL_LANLINK_HOST_SEAT_RETIRED actualHostRosterReleased=true closeHandshakeClaim=false')},
  onClose(){closed=true}
 })
 await link.start(true)
 const deadline=Date.now()+20000
 while(Date.now()<deadline&&!existsSync(doneFile))await delay(30)
 assert(existsSync(doneFile),'actual guest probe did not finish')
 const finish=Date.now()+3000
 while(Date.now()<finish&&(vacant!==1||link.connections.size))await delay(30)
 assert.equal(ready,1);assert.equal(joined,1);assert.equal(vacant,1);assert.equal(unexpected,0)
 assert(!closed&&link.party.size===1&&link.connections.size===0)
 console.log('ORIGINAL_LANLINK_HOST_GUEST_BOUNDARY_PASS selectedRoom=true actualSeatAllowed=1 actualHostVacant=1 unsupportedGuestGamePackets=0 noGameStart=true')
}finally{link?.close()}
