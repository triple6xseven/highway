import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {LanLink} from '../src/lan.js'
import {lobbyRules} from '../src/lobby-rules.js'
import {linkTransport} from '../src/link/route-peer.js'

function channel(peer){
  return Object.assign(new EventEmitter(),{
    peer,open:true,packets:[],
    send(raw){this.packets.push(JSON.parse(raw))},
    close(){if(this.open){this.open=false;this.emit('close')}},
    knock(){this.emit('data',JSON.stringify({type:'knock',party:1,data:{nick:peer}}))}
  })
}

function host(lobby,c){
  lobby.host=true
  lobby.watch(c)
  c.emit('open')
  c.knock()
  assert.equal(lobby.requested,c)
}

for(const incoming of ['first','extra'])test('LAN admission does not publish a '+(incoming==='first'?'first':'second')+' seat lost while refreshing the directory',t=>{
  const notices=[]
  const lobby=new LanLink({
    onOpen:()=>notices.push('open'), onClose:()=>notices.push('close'),
    extraRequest(){},joined:seat=>notices.push('joined '+seat),left:seat=>notices.push('left '+seat),request(){},
    preview:()=>({rules:{length:-5}})
  })
  let broken
  lobby.peer={disconnect(){},destroy(){},bridge:{advertise(){
    if(broken&&[...lobby.party.links.values()].includes(broken)){
      const closed=broken
      broken=null
      closed.close()
    }
  }}}
  t.after(()=>lobby.close())
  const a=channel('a')
  if(incoming==='extra'){
    host(lobby,a)
    lobby.accept()
    assert.deepEqual(notices,['open'])
  }
  broken=channel('retiring')
  const retired=broken
  host(lobby,retired)
  lobby.accept()
  assert.equal(retired.open,false)
  assert.deepEqual(notices,incoming==='first'?['close']:['open'])
  assert.deepEqual(lobby.seats,incoming==='first'?[]:[1])
  if(incoming==='extra'){
    const next=channel('replacement')
    host(lobby,next)
    lobby.accept()
    assert.deepEqual(notices,['open','joined 2'])
    retired.emit('close')
    assert.equal(lobby.party.links.get(2),next)
    next.close()
    assert.deepEqual(notices,['open','joined 2','left 2'])
  }
})

const source=readFileSync(new URL('../src/online.js',import.meta.url),'utf8')
const at=source.indexOf('  function makeLink('),end=source.indexOf('  function hideLobby(',at)
assert(at>=0&&end>at)
const makeLobby=runInNewContext(`
({LanLink,lobbyRules})=>{
  const events=[],idle=()=>{},rules={length:-5}
  const teardown=idle,paired=idle,receive=idle
  let peer=null,open=null,host=true,quick=null,discovery=null,revision=0,lastRx=0,timer=null
  const probes={foreground:()=>events.push('foreground'),heard:()=>events.push('heard')}
  const ruleDelivery=lobbyRules(()=>peer),send=m=>peer?.send(m)===true
  const sendProfile=()=>send({type:'profile'})
  const performance={now:()=>15}
  function close(reason){events.push(reason);const old=peer;peer=null;ruleDelivery.cancel();old?.close()}
  ${source.slice(at,end)}
  peer=makeLink(LanLink,{preview:()=>({rules}),extraRequest:idle,request:idle})
  peer.peer={disconnect(){},destroy(){}}
  return {events,link:peer,state:()=>({peer,lastRx})}
}
`)

test('a closure during initial rules must not run the retired host onOpen tail',t=>{
  const {events,link,state}=makeLobby({LanLink,lobbyRules})
  t.after(()=>link.close())
  const c=channel('driver')
  const send=c.send
  c.send=function(raw){
    send.call(this,raw)
    if(this.packets.at(-1).type==='rules')this.close()
  }
  host(link,c)
  link.accept()
  assert.deepEqual(c.packets.map(p=>p.type),['preview','allow','profile','rules'])
  assert.deepEqual([...events],['Your friend left the room.'])
  assert.equal(state().peer,null)
  assert.equal(state().lastRx,0)
})

function hybrid(t){
  t.mock.timers.enable({apis:['setInterval','setTimeout']})
  for(const [name,value] of [['location',{origin:'https://triple6xseven.github.io'}],['WebSocket',class{close(){}}]]){
    const original=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{value,configurable:true})
    t.after(()=>original?Object.defineProperty(globalThis,name,original):delete globalThis[name])
  }
  const offered=[]
  class Direct extends EventEmitter{
    open=true
    connect(target){const c=channel(target);offered.push(c);return c}
    disconnect(){this.open=false;this.emit('disconnected')}
    destroy(){}
  }
  const Hybrid=linkTransport(Direct,{id:'fixture',tag:'fixture'},'qa','room-')
  const peer=new Hybrid('qa-guest',{})
  t.after(()=>peer.destroy())
  const {direct,bridge}=peer
  direct.emit('open')
  return {peer,direct,bridge,offered}
}

test('retired native signalling cannot pass a late incoming channel to the surviving bridge room',t=>{
  const {peer,direct,bridge}=hybrid(t),offered=[]
  peer.on('connection',c=>offered.push(c))
  bridge.open=true;bridge.emit('open')
  direct.disconnect()
  const retired=channel('old'),current=channel('new')
  direct.emit('connection',retired)
  bridge.emit('connection',current)
  assert.equal(retired.open,false)
  assert.deepEqual(offered,[current])
})

test('handoff to a drive preserves the admitted link, not other queued directory offers',async t=>{
  const {peer,offered}=hybrid(t)
  const live=peer.connect('room-0',{})
  await Promise.resolve()
  const [direct]=offered
  direct.emit('open')
  assert.equal(live.open,true)
  const retired=peer.connect('room-1',{})
  peer.disconnect()
  await Promise.resolve()
  assert.equal(live.open,true)
  assert.equal(retired.ended,true)
  assert.equal(peer.connect('room-2',{}),undefined)
  assert.deepEqual([...peer.pending.keys()],['room-0'])
  assert.deepEqual(offered,[direct])
})
