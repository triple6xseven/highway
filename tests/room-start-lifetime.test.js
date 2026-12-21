import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {LanParty} from '../src/party.js'
import {roomAttempt} from '../src/room-attempt.js'
import {RoomProbes} from '../src/room-latency.js'
import {awayDelivery} from '../src/online-pause.js'
import {lobbyRules} from '../src/lobby-rules.js'

// Exercise the actual online transitions and real bounded party send queue,
// without WebGL, any room service, or choosing a time to receive a packet.
const source=readFileSync(new URL('../src/online.js',import.meta.url),'utf8')
function code(from,to){
  const first=source.indexOf(from),last=source.indexOf(to,first+1)
  assert(first>=0&&last>first)
  return source.slice(first,last)
}
const room=runInNewContext(`
({preparation,host,peer,send,clock,awayDelivery,lobbyRules,retry})=>{
  const friend={},inside=true,records={leaveRide(){}}
  let ready=false,match=null,rules={length:-5},revision=0,count=54,warm=true,lobbies=0,starts=0,rulesReceived=false
  const away=awayDelivery(()=>match,()=>[])
  const ruleDelivery=lobbyRules(()=>host&&!match?peer:null,retry)
  const ack=new Set()
  const crew={members:new Map([[1,{}],[2,{}]]),ack,reset(){ack.clear()},
    write(){peer.broadcast({type:'crew',list:[]})},approved:new Set(),
    read(list){this.approved=new Set(list.filter(item=>item.ready).map(item=>item.seat))}}
  const vinyl={driver(){}}
  const spread=m=>host?peer.broadcast(m):send(m)
  const random=()=>++count, performance=clock, available=()=>true, needsFleet=()=>false,
    incompatible=()=>false, freeHandling=()=>true, matchRules=data=>data, draw=()=>{}, status=()=>{}, notify=()=>{}, unlock=()=>{}, endOpen=()=>{}
  const startMatch=(id)=>{match={id};ready=false;preparation.cancel();starts++}
  const stop=()=>lobbies++
  const edit=data=>{rules={...rules,...data};ruleSync()}
  const warmCity=()=>warm
  const open=null
  const probes=new RoomProbes()
  ${code('  function ruleSync(){','  function extraRequest')}
  ${code('  function standDown(','  function receive(m,from=')}
  ${code('  const partyModes=','  for(const entry of get(\'format\').children)')}
  function receive(m,from){
    ${code("    if(!host&&m.type==='crew'","    if(m.type==='pong')")}
    ${code("if(m.type==='rules'&&!host","else if(match&&m.id===match.id")}
  }
  return {receive,standDown,request:()=>startParty(-5),setWarm(value){warm=value},
    get id(){return preparation.id}, get match(){return match?.id}, get starts(){return starts}, get lobbies(){return lobbies}, get revision(){return revision}, get ready(){return ready}, get length(){return rules.length}}
}`,{RoomProbes})
function setup(){
  const party=new LanParty(),toHost=[],sent=[],timers=new Set(),frames=new Map()
  let frame=0
  const retry={later(fn,ms){assert.equal(ms,250);timers.add(fn);return fn},clear(fn){timers.delete(fn)}}
  const tickRules=()=>{for(const fn of [...timers]){timers.delete(fn);fn()}}
  const preparation=()=>roomAttempt({later:()=>0,clear(){},next(fn){frames.set(++frame,fn);return frame},
    stop(id){frames.delete(id)}})
  const warmFrames=()=>{
    for(const [id,fn] of [...frames])if(frames.delete(id))fn()
  }
  const clock={now:()=>3200}
  const hostPeer={multi:true,get seats(){return party.seats},
    broadcast:m=>party.broadcast(m),sendTo:(s,m)=>party.sendTo(s,m),setLobby(){}}
  const host=room({host:true,awayDelivery,lobbyRules,retry,preparation:preparation(),clock,peer:hostPeer})
  const guest=seat=>{
    const inbound=[],channel={open:true,bufferSize:0,send(raw){
      const packet=JSON.parse(raw)
      if(this.throwStart&&packet.type==='start'){this.throwStart=false;throw Error('Channel briefly unwritable')}
      if(this.closeOnStart&&packet.type==='start'){this.close();return}
      sent.push([seat,packet.type,packet.id])
      inbound.push(packet)
    },close(){this.open=false;this.onClose?.()}}
    party.links.set(seat,channel)
    const endpoint=room({host:false,awayDelivery,lobbyRules,preparation:preparation(),clock,peer:{seat,multi:true,setLobby(){},broadcast(){}},send(packet){toHost.push([packet,seat]);return true}})
    return {seat,endpoint,channel,pump(){while(inbound.length)endpoint.receive(inbound.shift(),0)}}
  }
  const a=guest(1),b=guest(2)
  const hostPump=()=>{while(toHost.length)host.receive(...toHost.shift())}
  const guestsPump=()=>{a.pump();b.pump()}
  const settle=()=>{guestsPump();hostPump();guestsPump()}
  const state=()=>[host,a.endpoint,b.endpoint].map(e=>e.match??'lobby')
  return {a,b,host,hostPeer,hostPump,guestsPump,settle,sent,state,party,tickRules,warmFrames,frames}
}

test('round start with one congested seat sends no partial launch and the same room can retry',()=>{
  const {a,b,host,guestsPump,hostPump,sent,settle,state,party}=setup()
  host.request()
  guestsPump()
  b.channel.bufferSize=17
  hostPump();guestsPump()
  assert.deepEqual(state(),['lobby','lobby','lobby'])
  assert.equal(sent.filter(([,type])=>type==='start').length,0)
  assert.equal(a.endpoint.id,null)
  b.channel.bufferSize=0
  assert.deepEqual(party.seats,[1,2])
  host.request();settle()
  assert.deepEqual(state(),[56,56,56])
  assert.equal(a.endpoint.starts,1)
  assert.equal(b.endpoint.starts,1)
})

test('an unexpected send failure rolls back only already-started guests and a new round succeeds',()=>{
  const {a,b,host,guestsPump,hostPump,sent,settle,state,party}=setup()
  host.request()
  guestsPump()
  b.channel.throwStart=true
  hostPump();guestsPump()
  assert.deepEqual(state(),['lobby','lobby','lobby'])
  assert.deepEqual(sent.filter(([,type])=>type==='start'||type==='lobby'),[[1,'start',55],[1,'lobby',55]])
  assert.equal(a.endpoint.lobbies,1)
  assert.equal(b.endpoint.starts,0)
  assert.deepEqual(party.seats,[1,2])
  host.request();settle()
  assert.deepEqual(state(),[56,56,56])
})

test('a guest leaving warm-up relays the same cancellation to a guest who already acknowledged',()=>{
  const {a,b,host,guestsPump,hostPump,sent,settle,state}=setup()
  b.endpoint.setWarm(false)
  host.request()
  guestsPump()
  hostPump()
  assert.equal(a.endpoint.id,55)
  assert.equal(b.endpoint.id,55)
  b.endpoint.standDown()
  hostPump();guestsPump()
  assert.deepEqual(state(),['lobby','lobby','lobby'])
  assert.deepEqual([host.id,a.endpoint.id,b.endpoint.id],[null,null,null])
  assert.deepEqual(sent.filter(([,type])=>type==='cancel'),[[1,'cancel',55],[2,'cancel',55]])
  b.endpoint.setWarm(true)
  host.request();settle()
  assert.deepEqual(state(),[56,56,56])
})

test('a blocked prepare reaches no guest and cannot leave a healthy guest waiting for start',()=>{
  const {a,b,host,settle,sent,state,party}=setup()
  // A rules packet fits, but Prepare also reserves one undo slot.
  b.channel.bufferSize=16
  host.request();settle()
  assert.deepEqual([host.id,a.endpoint.id,b.endpoint.id],[null,null,null])
  assert.equal(sent.filter(([,type])=>type==='prepare').length,0)
  assert.deepEqual(party.seats,[1,2])
  b.channel.bufferSize=0
  host.request();settle()
  assert.deepEqual(state(),[56,56,56])
})

test('first revision zero applies once; equal and stale rules cannot unready a prepared guest',()=>{
  const {a,host,hostPump,guestsPump,state}=setup()
  a.endpoint.receive({type:'rules',revision:0,data:{length:1000}},0)
  assert.equal(a.endpoint.length,1000)
  a.endpoint.receive({type:'rules',revision:0,data:{length:3000}},0)
  assert.equal(a.endpoint.length,1000)
  host.request();guestsPump()
  assert.equal(a.endpoint.length,-5)
  assert.equal(a.endpoint.ready,true)
  assert.equal(a.endpoint.id,55)
  for(const revision of [1,0])a.endpoint.receive({type:'rules',revision,data:{length:3000}},0)
  assert.equal(a.endpoint.length,-5)
  assert.equal(a.endpoint.ready,true)
  assert.equal(a.endpoint.id,55)
  hostPump();guestsPump()
  assert.deepEqual(state(),[55,55,55])
})

test('Party Start cannot prepare on refused rules; only the affected seat catches up',()=>{
  const {a,b,host,settle,sent,state,tickRules}=setup()
  b.channel.bufferSize=17
  host.request();settle()
  assert.deepEqual(state(),['lobby','lobby','lobby'])
  assert.deepEqual([a.endpoint.revision,b.endpoint.revision],[1,0])
  assert.deepEqual(sent.filter(([,type])=>type==='rules').map(([seat])=>seat),[1])
  host.request() // still refused: must not send Prepare or replace the same revision
  assert.equal(host.revision,1)
  assert.equal(sent.filter(([,type])=>type==='prepare').length,0)
  host.receive({type:'ready',yes:true,revision:0},2)
  assert.equal(host.ready,false)
  b.channel.bufferSize=0
  tickRules();settle()
  assert.deepEqual([a.endpoint.revision,b.endpoint.revision],[1,1])
  assert.deepEqual(sent.filter(([,type])=>type==='rules').map(([seat])=>seat),[1,2])
  host.request();settle()
  assert.deepEqual(state(),[55,55,55])
})

test('a silent channel close during send cannot commit the host or strand another guest',()=>{
  const {a,b,host,guestsPump,hostPump,sent,state,party}=setup()
  host.request();guestsPump()
  b.channel.closeOnStart=true
  b.channel.onClose=()=>{
    party.links.delete(b.seat)
    host.standDown() // LanLink.left calls this synchronously when the owner is still live.
  }
  hostPump();guestsPump()
  assert.deepEqual(state(),['lobby','lobby','lobby'])
  assert.deepEqual(party.seats,[1])
  assert.equal(host.starts,0)
  assert.equal(a.endpoint.lobbies,1)
  assert.deepEqual(sent.filter(([,type])=>type==='cancel'||type==='lobby'),[[1,'cancel',55],[1,'lobby',55]])
})

test('the start queue also detects a silent close before the seat-removal callback',()=>{
  const {a,b,host,guestsPump,hostPump,state}=setup()
  host.request();guestsPump()
  b.channel.closeOnStart=true
  hostPump();guestsPump()
  assert.deepEqual(state(),['lobby','lobby','lobby'])
  assert.equal(host.starts,0)
  assert.equal(a.endpoint.lobbies,1)
})

test('cold City cannot start before its own ACK; stale Start and duplicate Prepare preserve the current warm-up',()=>{
  const {a,b,host,guestsPump,hostPump,state,warmFrames,frames}=setup()
  a.endpoint.setWarm(false)
  host.request()
  guestsPump()
  hostPump()
  assert.equal(a.endpoint.id,55)
  const [before]=frames.keys()
  a.endpoint.receive({type:'prepare',id:55,revision:a.endpoint.revision,party:true},0)
  assert.deepEqual([...frames.keys()],[before])
  a.endpoint.receive({type:'start',id:54,at:4000},0)
  a.endpoint.receive({type:'start',id:55,at:4000},0)
  // The host can resend the roster while a cold guest is still warming.
  a.endpoint.receive({type:'crew',list:[{seat:1,ready:false},{seat:2,ready:false}]},0)
  assert.equal(a.endpoint.id,55)
  assert.equal(a.endpoint.ready,true)
  assert.deepEqual(state(),['lobby','lobby','lobby'])
  a.endpoint.setWarm(true)
  warmFrames();hostPump();guestsPump()
  assert.deepEqual(state(),[55,55,55])
  a.endpoint.receive({type:'start',id:55,at:4000},0)
  assert.equal(a.endpoint.starts,1)
  assert.equal(b.endpoint.starts,1)
})

test('host reserves the attempt before closing lobby admission; reentrant departure prevents any prepare',()=>{
  const {host,hostPeer,settle,sent,state}=setup()
  hostPeer.setLobby=open=>{
    if(!open)host.standDown()
  }
  host.request()
  settle()
  assert.deepEqual(state(),['lobby','lobby','lobby'])
  assert.equal(host.id,null)
  assert.equal(sent.filter(([,type])=>type==='prepare'||type==='start').length,0)
})

test('cancel after ACK returns a host that has already committed to the lobby',()=>{
  const {a,b,host,hostPump,guestsPump,sent,state}=setup()
  host.request()
  guestsPump() // ACKs are already ordered ahead of this guest's cancellation.
  b.endpoint.standDown()
  hostPump()
  assert.equal(host.match,55,'the host committed before the cancellation was delivered')
  guestsPump()
  assert.deepEqual(state(),[55,55,'lobby'])
  hostPump();guestsPump()
  assert.deepEqual(state(),['lobby','lobby','lobby'])
  assert(sent.some(([,type,id])=>type==='lobby'&&id===55))
})
