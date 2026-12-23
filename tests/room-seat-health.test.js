import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {RoomProbes,readRoomLatency,seatQuietMs} from '../src/room-latency.js'

const source=readFileSync(new URL('../src/online.js',import.meta.url),'utf8')
function section(start,end){
  const first=source.indexOf(start),last=source.indexOf(end,first+1)
  assert(first>=0&&last>first,'Shipping badge/receive fixtures are still on the same path')
  return source.slice(first,last)
}

// Exercise the shipping receive boundary and renderer without an engine,
// a WebRTC endpoint or a user's connection. Fake elements only hold UI text.
const hudFixture=runInNewContext(`
({peer,probes,readRoomLatency})=>{
  const hud={append(node){node.parentElement=this}},badge={parentElement:hud,dataset:{},hidden:true}
  const lagValue={},lagRoute={},friend={},race={},host=true,world=()=>false
  const get=id=>id==='hud'?hud:{hidden:true}
  const lag=now=>readRoomLatency(peer,friend,false,host,probes.samples,now)
  const crew={members:new Set(peer.seats)},rules={length:-5},method='lan',network=()=>'LAN',ready=false
  const status=msg=>{connectedLine=msg}
  let t=0,nextLag=0,lastRx=0,open=null,match=null,connectedLine=''
  const performance={now:()=>t}
  const peerSilenceMs=10000,activeRace=()=>race,guardRoamReturn=()=>{},
    privateSend=()=>()=>{},send=()=>{}
  ${section('  function drawPing(enabled){','  let revision=')}
  ${section('  function drawConnectedStatus(now){','  function togglePanel(')}
  ${section('  function receive(m,from=','    if(m.type===\'print\')').trim()} }
  return {
    show(now){t=now;drawPing(true);return {text:lagRoute.textContent,value:lagValue.textContent,
      quality:badge.dataset.quality,hidden:badge.hidden,title:badge.title}},
    lobby(now){drawConnectedStatus(now);return connectedLine},
    receive(seat,now){t=now;receive({type:'state'},seat)}
  }
}
`)

test('a responsive guest cannot hide a quiet guest in the real host ping badge',()=>{
  const probes=new RoomProbes(),peer={multi:true,primary:1,seats:[1,2],connected:true}
  const hud=hudFixture({peer,probes,readRoomLatency})
  hud.receive(1,1000);hud.receive(2,1000)
  probes.samples.set(1,{ms:65,at:7800})
  probes.samples.set(2,{ms:440,at:1000})
  hud.receive(1,9700)
  const delayed=hud.show(10000)
  assert.equal(delayed.text,'Max · 1 quiet')
  assert.equal(delayed.value,'65 ms','Do not invent a ping for a silent guest or replace the healthy RTT')
  assert.equal(delayed.quality,'fair')
  assert.match(delayed.title,/No traffic from 1 of 2 drivers/)
  hud.receive(2,10080)
  const recovered=hud.show(10400)
  assert.equal(recovered.text,'Max 1/2')
  assert.equal(recovered.quality,'pending','Driving traffic recovers before the missing RTT sample')
  assert.equal(recovered.value,'65 ms')
})

test('no-pong does not mean quiet when gameplay packets arrive',()=>{
  const probes=new RoomProbes(),peer={multi:true,primary:1,seats:[1,2],connected:true}
  const hud=hudFixture({peer,probes,readRoomLatency})
  hud.receive(1,100);hud.receive(2,110)
  hud.receive(1,10000);hud.receive(2,10010)
  const badge=hud.show(10400)
  assert.equal(badge.text,'Max')
  assert.equal(badge.value,'—')
  assert.equal(badge.quality,'pending')
})

test('Max discloses a live but unmeasured guest instead of declaring the whole room healthy',()=>{
  const probes=new RoomProbes(),peer={multi:true,primary:1,seats:[1,2],connected:true}
  const hud=hudFixture({peer,probes,readRoomLatency})
  // Hold only seat 2's replies, not driving traffic. Both drivers have
  // fresh real samples first, one goes stale, then the delayed path recovers.
  probes.issue(0)
  for(const [seat,ms] of [[1,24],[2,410]]){
    probes.reply(seat,0,ms/2,ms);hud.receive(seat,ms)
  }
  assert.equal(hud.show(500).value,'410 ms')
  probes.issue(9000);probes.reply(1,9000,9012,9024)
  hud.receive(1,9024);hud.receive(2,9028)
  const partial=hud.show(9030)
  assert.equal(partial.value,'24 ms','Report the real available RTT without smoothing')
  assert.equal(partial.text,'Max 1/2')
  assert.equal(partial.quality,'pending','One fresh RTT is not an all-clear')
  assert.match(partial.title,/Fresh RTT for 1 of 2 drivers/)
  assert.match(hud.lobby(9030),/Max 24 ms \(1\/2\)/)
  probes.reply(2,9000,9250,9500);hud.receive(2,9500)
  const recovered=hud.show(9500)
  assert.equal(recovered.text,'Max');assert.equal(recovered.value,'500 ms');assert.equal(recovered.quality,'bad')
  assert.match(hud.lobby(9500),/Max 500 ms ·/)
  peer.seats=[1];probes.drop(2)
  const departed=hud.show(10000)
  assert.equal(departed.text,'Peer');assert.equal(departed.value,'24 ms');assert.equal(departed.quality,'good')
})

test('departures, reuse and foreground grace do not inherit another driver’s silence',()=>{
  const probes=new RoomProbes()
  probes.heard(1,0);probes.heard(2,1000);probes.heard(3,7000)
  probes.samples.set(2,{ms:400,at:1000})
  assert.equal(probes.quiet([1,2,3],10000),2)
  assert.equal(probes.quiet([2],1000+seatQuietMs),0)
  probes.drop(2)
  assert.equal(probes.samples.has(2),false)
  assert.equal(probes.quiet([1,3],10000),1)
  probes.heard(2,10001)
  assert.equal(probes.quiet([2,3],10400),0)
  probes.foreground(20000)
  assert.equal(probes.quiet([1,2,3],20000+seatQuietMs),0)
  probes.heard(3,20000+seatQuietMs+1)
  assert.equal(probes.quiet([1,2,3],20000+seatQuietMs+1),2)
  probes.clear()
  assert.equal(probes.quiet([1,2,3],30000),0)
})
