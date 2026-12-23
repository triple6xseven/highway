import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {LanLink} from '../src/lan.js'
import {RoomProbes,roomPingIntervalMs} from '../src/room-latency.js'
import {peerSilenceAction} from '../src/online-pause.js'

const online=readFileSync(new URL('../src/online.js',import.meta.url),'utf8')
function section(start,end){
  const first=online.indexOf(start),last=online.indexOf(end,first+1)
  assert(first>=0&&last>first)
  return online.slice(first,last)
}

// Real host onOpen → LanParty.broadcast → LanLink.drop → vacant. A
// PeerJS send can synchronously close its channel without throwing.
const fixture=runInNewContext(`
({LanLink,RoomProbes,peerSilenceAction,roomPingIntervalMs})=>{
  const no=()=>{},cleaners={cancel:no,clear:no,reset:no,unpair:no,disconnect:no}
  const vinyl=cleaners,records=cleaners,away=cleaners,ghost=cleaners,friends=cleaners,social=cleaners,
    crew=cleaners,badge={},probes=new RoomProbes(),sendProfile=no,draw=no,teardown=no,live=no,
    notify=no,paired=no,get=()=>({}),send=no,activeRace=()=>({}),host=true,open={id:1},
    document={hidden:false},rules={},revision=0
  let peer,friend,friendCaps,match,ready,timer,lastRx,nextLag,now=100
  const intervals=new Map(),closes=[],wire=[]
  let index=0
  const performance={now:()=>now},setInterval=(cb,ms)=>{intervals.set(++index,cb);return index},
    clearInterval=id=>intervals.delete(id),spread=msg=>peer.broadcast(msg),
    close=reason=>closes.push(reason)
  ${section('  function vacant(){','  function sendProfile(){')}
  ${section('  function makeLink(Link,extra={}){','  function hideLobby(){')}
  peer=makeLink(LanLink,{preview:()=>({openRide:1}),vacant})
  peer.host=peer.multi=true
  function join(name,closeOnPing){
    const c={peer:name,open:true,close(){this.open=false},send(raw){
      wire.push([name,JSON.parse(raw).type])
      if(closeOnPing)peer.drop(c)
    }}
    peer.connected=true;peer.link=c
    peer.connections.set(name,{c,seat:1,published:true})
    peer.party.links.set(1,c)
    peer.open()
    return c
  }
  return {join,wire,intervals,closes,peer,
    tick(ms){now+=ms;for(const cb of [...intervals.values()])cb()}}
}
`)

test('a guest leaving during its first heartbeat cannot start a 30s watchdog for an empty open ride',()=>{
  const r=fixture({LanLink,RoomProbes,peerSilenceAction,roomPingIntervalMs})
  r.join('first',true)
  assert.equal(r.peer.connected,false)
  const vacantTimers=r.intervals.size
  r.tick(33000)
  assert.equal(r.closes.length,0,'keep the open ride available for the next guest')
  assert.equal(vacantTimers,0,'the vacant host must have no peer heartbeat')
  const next=r.join('next',false)
  assert.equal(r.intervals.size,1)
  r.tick(roomPingIntervalMs)
  assert.deepEqual(Array.from(r.wire,entry=>entry.join(':')),['first:ping','next:ping','next:ping'])
  r.peer.drop(next)
  assert.equal(r.intervals.size,0)
})
