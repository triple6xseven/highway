import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {LanParty} from '../src/party.js'
import {roomAttempt} from '../src/room-attempt.js'
import {awayDelivery} from '../src/online-pause.js'

// Exercise the actual online transitions and real bounded party send queue,
// without WebGL, any room service, or choosing a time to receive a packet.
const source=readFileSync(new URL('../src/online.js',import.meta.url),'utf8')
function code(from,to){
  const first=source.indexOf(from),last=source.indexOf(to,first+1)
  assert(first>=0&&last>first)
  return source.slice(first,last)
}
const room=runInNewContext(`
({preparation,host,peer,send,clock,awayDelivery})=>{
  const friend={},inside=true,records={leaveRide(){}}
  let ready=false,match=null,rules={length:-5},revision=0,count=54,warm=true,lobbies=0,starts=0
  const away=awayDelivery(()=>match,()=>[])
  const ack=new Set()
  const crew={members:{size:2},ack,reset(){ack.clear()},write(){peer.broadcast({type:'crew'})},approved:new Set()}
  const spread=m=>host?peer.broadcast(m):send(m)
  const random=()=>++count, performance=clock, available=()=>true, needsFleet=()=>false,
    incompatible=()=>false, freeHandling=()=>true, matchRules=data=>data, draw=()=>{}, status=()=>{}, notify=()=>{}, unlock=()=>{}, endOpen=()=>{}
  const startMatch=(id)=>{match={id};ready=false;preparation.cancel();starts++}
  const stop=()=>lobbies++
  const edit=data=>{rules={...rules,...data};ruleSync()}
  const warmCity=()=>warm
  const open=null
  let rtt=0,offset=0
  ${code('  function ruleSync(){','  function extraRequest')}
  ${code('  function standDown(','  function receive(m,from=')}
  ${code('  const partyModes=','  for(const entry of get(\'format\').children)')}
  function receive(m,from){
    if(m.type==='crew')ready=false
    ${code("if(m.type==='rules'&&!host","else if(match&&m.id===match.id")}
  }
  return {receive,standDown,request:()=>startParty(-5),setWarm(value){warm=value},
    get id(){return preparation.id}, get match(){return match?.id}, get starts(){return starts}, get lobbies(){return lobbies}}
}`)
function setup(){
  const party=new LanParty(),toHost=[],sent=[]
  const preparation=()=>roomAttempt({later:()=>0,clear(){},next:()=>0,stop(){}})
  const clock={now:()=>3200}
  const host=room({host:true,awayDelivery,preparation:preparation(),clock,peer:{multi:true,get seats(){return party.seats},
    broadcast:m=>party.broadcast(m),setLobby(){}}})
  const guest=seat=>{
    const inbound=[],channel={open:true,bufferSize:0,send(raw){
      const packet=JSON.parse(raw)
      if(this.throwStart&&packet.type==='start'){this.throwStart=false;throw Error('Channel briefly unwritable')}
      if(this.closeOnStart&&packet.type==='start'){this.close();return}
      sent.push([seat,packet.type,packet.id])
      inbound.push(packet)
    },close(){this.open=false;this.onClose?.()}}
    party.links.set(seat,channel)
    const endpoint=room({host:false,awayDelivery,preparation:preparation(),clock,peer:{setLobby(){},broadcast(){}},send(packet){toHost.push([packet,seat]);return true}})
    return {seat,endpoint,channel,pump(){while(inbound.length)endpoint.receive(inbound.shift(),0)}}
  }
  const a=guest(1),b=guest(2)
  const hostPump=()=>{while(toHost.length)host.receive(...toHost.shift())}
  const guestsPump=()=>{a.pump();b.pump()}
  const settle=()=>{guestsPump();hostPump();guestsPump()}
  const state=()=>[host,a.endpoint,b.endpoint].map(e=>e.match??'lobby')
  return {a,b,host,hostPump,guestsPump,settle,sent,state,party}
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
  b.channel.bufferSize=17
  host.request();settle()
  assert.deepEqual([host.id,a.endpoint.id,b.endpoint.id],[null,null,null])
  assert.equal(sent.filter(([,type])=>type==='prepare').length,0)
  assert.deepEqual(party.seats,[1,2])
  b.channel.bufferSize=0
  host.request();settle()
  assert.deepEqual(state(),[56,56,56])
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
