// Source parity oracle: in-memory JS channels only; no WebSocket, server,
// clock measurement claim, game records, or real player/session values.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFile,writeFile} from 'node:fs/promises'
import {sendPacket,movementBlocked,controlBlocked} from '../../../../../src/party.js'
import {Peer} from '../../../../../src/peer.js'
import {Tandem,packDrive,tandemProtocol,descentVersion} from '../../../../../src/tandem.js'
import {RoomProbes} from '../../../../../src/room-latency.js'
import {receiveAway} from '../../../../../src/online-pause.js'
import {Duel,pose} from '../../../../../src/duel.js'
import {CityMatch,cityProtocol,driver,snapshot} from '../../../../../src/city/session.js'

const id=52,origin=new URL('./RoomVectors.json',import.meta.url)
const packed=packDrive({steer:.25,throttle:.75,brake:0,handbrake:.1,nitro:true})
const awayBrake=0x4000007f|(127<<15),returnToLane=0x4000007f,returnToStart=0x4000017f
const cases=[
  {type:'ping',t:3000},{type:'pong',t:3000,clock:4011},
  {type:'tandem',id,version:tandemProtocol,from:0,ack:0,inputs:[packed],end:false},
  {type:'away',version:1,id,seq:1,away:true},
  {type:'state',id,time:3000,done:false,car:pose({s:41})},
  {type:'state',id,time:3000,done:true,car:pose({s:41})},
  {type:'state',done:0},{type:'state',done:'false'},{type:'state'},
  {type:'cityPose',street:null,car:[1,400]},{type:'cityPose'},
  {type:'cityPose',street:false},{type:'cityPose',street:0},{type:'cityPose',street:''},
  {type:'cityPose',street:{}},{type:'cityPose',street:[]},{type:'cityPose',street:{seq:1}},
  {type:'print',seq:1,chunk:'slice'},{type:'bump',id,seq:7},{type:'result',id,winner:0,home:100,away:99}
]
const queues=[0,1,2,3,16,17,25],bytes=[0,1536,1537,4096,4097,65536,65537]
function expectedTraffic(message){
  if(message.type==='print')return 'print'
  return movementBlocked(3,4097,message)?'motion':'control'
}
const pressures=cases.map(message=>{
  const raw=JSON.stringify(message),traffic=expectedTraffic(message)
  const party=[],hotspot=[]
  for(const queue of queues)for(const bufferedAmount of bytes){
    let encoded=0,frames=[]
    const channel={open:true,bufferSize:queue,dataChannel:{bufferedAmount},send:s=>frames.push(s)}
    const metered={...message,toJSON(){encoded++;return message}}
    const ok=sendPacket(channel,metered)
    assert.equal(encoded,ok?1:0,'rejected pressure must not encode')
    assert.deepEqual(frames,ok?[raw]:[])
    party.push(ok)
    const native=new Peer();native.channel={readyState:'open',bufferedAmount,send:s=>frames.push(s)}
    const sent=native.send(message)
    hotspot.push(sent)
    assert.equal(sent,bufferedAmount<=65536&&!movementBlocked(0,bufferedAmount,message))
  }
  return {raw,traffic,party,hotspot}
})
assert.equal(controlBlocked(16,65536),false);assert.equal(controlBlocked(17,0),true)

const ordinary={id,version:tandemProtocol,versus:false,practice:false,sent:20}
const practice={id,version:descentVersion+'-noobies',versus:true,practice:true,sent:20}
const tandem=[ordinary,practice].map(config=>{
  const state=Object.assign(Object.create(Tandem.prototype),{...config,finished:false,received:0,consumed:0,
    confirmed:0,pending:new Uint32Array(360)})
  const rows=[]
  function input(overrides={}){
    const packet={type:'tandem',id,version:config.version,from:state.received,ack:state.confirmed,
      inputs:[packed],end:false,...overrides}
    const ok=state.receive(packet)
    rows.push({raw:JSON.stringify(packet),ok,received:state.received,confirmed:state.confirmed,
      pending:state.received-state.consumed,peerFinal:state.peerFinal??null})
  }
  input()
  input({id:id+1});input({version:'unknown'});input({from:0});input({ack:21});input({inputs:[]})
  input({ack:1,inputs:[]});input({ack:0});input({inputs:[255]});input({inputs:[-1]})
  input({inputs:[1.5]});input({inputs:[true]});input({inputs:[0x80000000]})
  input({inputs:[returnToLane]});input({inputs:[returnToStart]});input({inputs:[awayBrake]})
  input({inputs:new Array(61).fill(packed)})
  input({inputs:[packed],end:true})
  while(state.received<360)input({inputs:new Array(Math.min(60,360-state.received)).fill(packed)})
  input()
  return {config,rows}
})

const probe=new RoomProbes(),probeRows=[]
function issue(t){probe.issue(t);probeRows.push({kind:'issue',t})}
function pong(t,clock,now){
  const sample=probe.reply(1,t,clock,now)
  probeRows.push({kind:'pong',raw:JSON.stringify({type:'pong',t,clock}),now,accepted:!!sample})
}
issue(3000);issue(6000);pong(6000,6070,6040);pong(3000,3070,6100);pong(6000,6070,6050)
pong(6010,6100,6120);issue(9000);pong(9000,9080,39001);pong(9000,9080,8999)
issue(12000);pong(12000,12040,12033)
probe.foreground(13000);probeRows.push({kind:'foreground'});pong(12000,12070,13010)
for(let i=0;i<12;i++)issue(15000+3000*i)
pong(15000,15000,15001);pong(18000,18000,18010);pong(48000,48007,48004)

const away=[true,false].map(host=>{
  const seat=host?1:0,entry={remoteSeat:seat},match={id,host,drivers:[entry],extras:[]},rows=[]
  const input=(overrides={})=>{
    const packet={type:'away',version:1,id,seq:1,away:true,...overrides},before=entry.remoteAwaySeq||0
    receiveAway(match,packet,seat,()=>{},1000)
    rows.push({raw:JSON.stringify(packet),accepted:(entry.remoteAwaySeq||0)!==before,
      seq:entry.remoteAwaySeq||0,away:!!entry.away})
  }
  input();input();input({seq:2,away:false,via:3});input({seq:3,away:false,via:seat})
  input({seq:4,away:'false'});input({id:id+1,seq:4});input({seq:4,version:2})
  input({seq:0});input({seq:4,away:true});input({seq:1e8+1})
  return {host,seat,rows}
})

// Ordinary source-generated poses only. Compare the ordering behavior of
// the original receive routines, not their geometry or contact decisions.
const road=new Duel(id,{length:-2},true,{},0,()=>false,()=>{})
const roadRows=[]
for(const data of [{time:100,warps:0},{time:99,warps:0},{time:100,warps:1},
  {time:100,warps:0},{time:100,warps:1},{time:101,warps:1,done:true},{time:102,warps:1}]){
  const packet={type:'state',id,alive:true,done:false,car:pose({s:10,v:5},true),...data},before=road.previous
  road.receive(packet);roadRows.push({raw:JSON.stringify(packet),accepted:road.previous!==before,
    time:road.theirs?.time??0,warp:road.previous?.warps??0})
}
const cityEntry=driver({},1)
const city=Object.assign(Object.create(CityMatch.prototype),{id,host:true,drivers:[cityEntry],extras:[],latency:()=>0})
const cityRows=[]
for(const data of [{seq:1,warp:0},{seq:1,warp:1},{seq:0,warp:1},{seq:2,warp:1},{seq:3,warp:0},
  {seq:4,warp:0,version:'unknown'},{seq:4,warp:0,via:3},{seq:5,warp:0,id:id+1},{seq:5,warp:0}]){
  const packet={type:'cityPose',id,version:cityProtocol,car:snapshot({x:7,z:10,altitude:0,mx:1}),...data}
  const before=cityEntry.previous
  city.receiveCity(packet,1,{city:true,time:0})
  cityRows.push({raw:JSON.stringify(packet),accepted:cityEntry.previous!==before,seq:cityEntry.previous?.seq??0})
}

const lengthBase={type:'note',data:''}
const lengthOK={...lengthBase,data:'界'.repeat(8192-JSON.stringify(lengthBase).length)}
const lengthOver={...lengthOK,data:lengthOK.data+'界'}
const lengthWitness=[lengthOK,lengthOver].map(message=>{
  const raw=JSON.stringify(message)
  const party=sendPacket({open:true,bufferSize:0,dataChannel:{bufferedAmount:0},send(){}},message)
  const qr=new Peer();qr.channel={readyState:'open',bufferedAmount:0,send(){}}
  return {chars:raw.length,bytes:Buffer.byteLength(raw),party,hotspot:qr.send(message)}
})
assert.deepEqual(lengthWitness.map(r=>[r.chars,r.party,r.hotspot]),[[8192,true,true],[8193,false,false]])
const sourceFiles=['src/party.js','src/peer.js','src/tandem.js','src/room-latency.js','src/online-pause.js','src/duel.js','src/city/session.js']
const sources=Object.fromEntries(sourceFiles.map(path=>[path,execFileSync('git',['rev-parse','HEAD:'+path],{encoding:'utf8'}).trim()]))
const result={schema:1,sources,id,cityProtocol,queues,bytes,pressures,lengthWitness,tandem,probeRows,away,roadRows,cityRows}
const raw=JSON.stringify(result,null,2)+'\n'
if(process.argv.includes('--check')){
  assert.equal(await readFile(origin,'utf8'),raw,'original JS room packet fixture changed')
  console.log('Room JS oracle verified: '+(pressures.length*queues.length*bytes.length*2)+' queue decisions, '+tandem.reduce((n,x)=>n+x.rows.length,0)+' ordered-input receipts, '+probeRows.length+' probe events, '+away.reduce((n,x)=>n+x.rows.length,0)+' away receipts, '+(roadRows.length+cityRows.length)+' pose-order receipts.')
}else{
  assert(process.argv.includes('--write'),'Use --check or explicit --write for offline fixtures')
  await writeFile(origin,raw)
}
