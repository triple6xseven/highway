import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {EventEmitter} from 'node:events'
import {runInNewContext} from 'node:vm'
import {LanLink} from '../src/lan.js'
import {sendPacket} from '../src/party.js'
import {Crew} from '../src/crew.js'
import {matchRules} from '../src/duel.js'
import {roomAttempt} from '../src/room-attempt.js'
import {RoomProbes} from '../src/room-latency.js'
import {lobbyRules} from '../src/lobby-rules.js'
import {awayDelivery,peerSilenceMs} from '../src/online-pause.js'

// Use the actual online handlers (including the Ready button) on real
// LanLink/LanParty queues. Only DOM/startup, signaling and time are stubbed.
// Each accepted send enters an ordered local queue, never a socket.
const source=readFileSync(new URL('../src/online.js',import.meta.url),'utf8')
function code(from,to){
  const first=source.indexOf(from),last=source.indexOf(to,first+1)
  assert(first>=0&&last>first,'Find room transition '+from)
  return source.slice(first,last)
}

function fixture(t){
  let queue=[],tick=0,count=20,watchSend=null
  const handles=new Map(),written=[]
  const later=(callback,ms)=>{const h={callback,due:tick+ms};handles.set(h,callback);return h}
  const clear=h=>handles.delete(h)
  const endpoint=runInNewContext(`
  ({link,host})=>{
    const nodes={readyRace:{}},get=id=>nodes[id]
    const records={reset(){},leaveRide(){},fork(){return this},connect(){}}
    const crew=new Crew(records)
    let peer=link,friend={nick:'First driver'},match=null,inside=true,open=null,ready=false,rtt=0
    let rules=matchRules({length:-5,weather:'clear'})
    const probes=new RoomProbes(),pings=probes.samples,vinyl={driver(){}},friends={refresh(){},unpair(){},pair(){}},ghost={disconnect(){},connect(){}}
    let friendCaps={},starts=0
    const draw=()=>{},stop=()=>{},notify=()=>{},status=()=>{},unlock=()=>{},endOpen=()=>{},close=()=>{},sendProfile=()=>{}
    const incompatible=()=>false,available=()=>true,needsFleet=()=>false,freeHandling=()=>true
    const activeRace=()=>({}),guardRoamReturn=()=>{},arrived=()=>{}
    const startMatch=id=>{match={id};starts++;preparation.cancel();ready=false}
    const random=()=>nextID(),warmCity=()=>true
    ${code('  let revision=','  const vinyl=')}
    ${code('  function ruleSync(){','  function extraRequest')}
    ${code('  function joined(seat,driver)','  function statsOpen')}
    ${code('  function standDown(','  function makeLink(')}
    function edit(data){rules=matchRules({...rules,...data});ruleSync()}
    ${code('  const partyModes=','  for(const entry of get(\'format\').children)')}
    ${code("  get('readyRace').onclick=","  document.addEventListener('visibilitychange'")}
    return {get rev(){return revision},get rules(){return rules},get starts(){return starts},
      get ready(){return ready},get approved(){return [...crew.approved].sort()},get pending(){return preparation.id},
      get members(){return [...crew.members.keys()].sort()},receive,clickReady:()=>nodes.readyRace.onclick(),
      edit,joined,left,startParty,queueInitial(){ruleSync()},acceptFirst(seat,who){crew.add(seat,who,seat)}}
  }`,{Crew,matchRules,RoomProbes,roomAttempt:()=>roomAttempt({later,clear,next:()=>0,stop(){}}),awayDelivery,peerSilenceMs,
    lobbyRules:current=>lobbyRules(current,{later,clear}),
    performance:{now:()=>tick},nextID:()=>++count})
  let host
  const owned=new Map()
  function pump(){
    for(let i=0;queue.length;i++){
      assert(i<2000,'Unexpected feedback loop')
      queue.shift()()
    }
  }
  function advance(ms){
    const target=tick+ms
    for(let i=0;;i++){
      assert(i<1000,'Unexpected timer loop')
      const h=[...handles.keys()].filter(h=>h.due<=target).sort((a,b)=>a.due-b.due)[0]
      if(!h)break
      handles.delete(h)
      tick=h.due
      h.callback()
      pump()
    }
    tick=target
  }
  const link=new LanLink({
    onMessage:(data,seat)=>host.receive(data,seat),
    onOpen(){const g=owned.get(link.link.peer);host.acceptFirst(link.primary,g.who);host.queueInitial()},
    onClose(){}, preview:()=>({driver:{nick:'Host'},rules:{length:-5}}),
    request(){},extraRequest(){},joined(seat,who){host.joined(seat,who)},left(seat,primary){host.left(seat,primary)}
  })
  link.host=true
  link.peer={disconnect(){},destroy(){}}
  host=endpoint({link,host:true})
  t.after(()=>link.close())
  function join(nick){
    const who={nick,variant:0,hero:0}
    const channel=new EventEmitter()
    Object.assign(channel,{open:true,bufferSize:0,dataChannel:{bufferedAmount:0},peer:nick})
    let seat
    const uplink={get open(){return channel.open},dataChannel:{bufferedAmount:0},
      send(raw){queue.push(()=>channel.emit('data',raw))}}
    const guest=endpoint({host:false,link:{
      multi:true,get seat(){return seat},send:data=>sendPacket(uplink,data)
    }})
    channel.send=raw=>{
      const packet=JSON.parse(raw)
      written.push({nick,seat,type:packet.type,packet})
      queue.push(()=>{
        if(!channel.open)return
        if(packet.type==='allow'){seat=packet.seat;return}
        if(packet.type==='preview'||packet.type==='deny')return
        guest.receive(packet,0)
      })
      watchSend?.(nick,packet)
    }
    channel.close=()=>{if(channel.open){channel.open=false;channel.emit('close')}}
    const result={who,channel,guest,get seat(){return seat},
      emit:data=>channel.emit('data',JSON.stringify(data)),
      rulesSent:revision=>written.filter(e=>e.nick===nick&&e.packet.type==='rules'&&(revision===undefined||e.packet.revision===revision)),
      block(blocked=true){channel.dataChannel.bufferedAmount=blocked?65537:0},
      refuseVote(blocked=true){uplink.bufferSize=blocked?17:0}}
    owned.set(nick,result)
    link.watch(channel);channel.emit('open')
    result.emit({type:'knock',data:who,party:1})
    link.accept()
    pump()
    assert(seat,'admitted with actual LanLink allow')
    return result
  }
  const guests=['One','Two','Three'].map(join)
  assert.deepEqual(link.seats,[1,2,3])
  assert.deepEqual(guests.map(g=>g.guest.rev),Array(3).fill(host.rev))
  const change=weather=>{host.edit({weather});pump()}
  return {link,host,guests,join,change,pump,advance,handles,written,
    watchSend(fn){watchSend=fn},
    freshGuest(){return endpoint({host:false,link:{multi:false,send:()=>true}})},
    vote(g){g.guest.clickReady();pump()}}
}

test('three guests: busy guest learns only current rules, stale Ready cannot count and healthy approvals do not churn',t=>{
  const r=fixture(t),[a,b,c]=r.guests
  for(const g of r.guests)r.vote(g)
  assert(r.host.ready)
  const before=r.host.rev
  c.block()
  r.change('mist')
  r.change('rain')
  const latest=r.host.rev
  assert.equal(latest,before+2)
  assert.equal(r.host.ready,false)
  assert.equal(c.guest.rev,before)
  assert.equal(c.guest.rules.weather,undefined)
  c.emit({type:'ready',yes:true,revision:before})
  r.pump()
  assert(!r.host.approved.includes(3))
  r.vote(a);r.vote(b)
  assert.deepEqual(Array.from(r.host.approved),[1,2])
  assert(a.guest.ready&&b.guest.ready)
  assert.equal(a.rulesSent(latest).length,1)
  r.advance(1000)
  assert(a.guest.ready&&b.guest.ready)
  c.block(false)
  r.advance(2500)
  assert.equal(c.guest.rev,latest,'busy guest must converge without another edit')
  assert.equal(c.guest.rules.weather,'rain')
  assert.equal(c.rulesSent(latest-1).length,0,'superseded refused revisions never leak')
  assert.equal(c.rulesSent(latest).length,1)
  assert.equal(a.rulesSent(latest).length,1,'healthy seats must not receive the busy peer retry')
  assert(!c.guest.ready)
  assert(!r.host.ready)
  c.emit({type:'ready',yes:true,revision:before})
  r.pump()
  assert(!r.host.ready)
  r.vote(c)
  assert(r.host.ready)
  assert.deepEqual(Array.from(r.host.approved),[1,2,3])
  r.advance(3000)
  assert(a.guest.ready&&b.guest.ready&&c.guest.ready)
})

test('duplicate Rules does not reset local Ready, accepted revision or active preparation',t=>{
  const r=fixture(t),[a]=r.guests
  r.vote(a)
  assert(a.guest.ready)
  const current=a.rulesSent().at(-1).packet
  a.guest.receive(structuredClone(current),0)
  assert(a.guest.ready,'an exact rules replay must not unready a prepared guest')
  assert.equal(a.guest.rev,current.revision)
  const id=1337
  a.guest.receive({type:'prepare',id,revision:current.revision},0)
  assert.equal(a.guest.pending,id)
  a.guest.receive(structuredClone(current),0)
  assert.equal(a.guest.pending,id,'duplicate must not cancel an acknowledged preparation')
  assert(a.guest.ready)
  a.guest.receive({...current,revision:0, data:{...r.host.rules,weather:'mist'}},0)
  assert.equal(a.guest.pending,id)
  assert.equal(a.guest.rules.weather,undefined)
})

test('pending admission cannot leak to a replacement on a reused numeric seat',t=>{
  const r=fixture(t),[a,b,c]=r.guests
  c.block()
  r.change('rain')
  const retired=r.host.rev
  const pending=[...r.handles.values()]
  c.channel.close()
  r.pump()
  assert.deepEqual(r.link.seats,[1,2])
  const replacement=r.join('New Three')
  assert.equal(replacement.seat,3)
  const latest=r.host.rev
  assert(latest>retired)
  assert.equal(replacement.guest.rev,latest)
  for(const callback of pending)callback()
  r.advance(3000)
  assert.equal(replacement.rulesSent(retired).length,0)
  assert.equal(replacement.rulesSent(latest).length,1)
  c.emit({type:'ready',yes:true,revision:latest})
  r.pump()
  assert(!r.host.approved.includes(3),'departed channel cannot approve replacement seat')
  r.vote(a);r.vote(b)
  replacement.emit({type:'ready',yes:true,revision:retired})
  r.pump()
  assert(!r.host.ready)
  r.vote(replacement)
  assert(r.host.ready)
})

test('first revision zero really applies, and the same v1 snapshot does not clear Ready twice',t=>{
  const r=fixture(t),g=r.freshGuest()
  const v1={type:'rules',data:{length:-5,weather:'mist'},revision:0}
  g.receive(v1,0)
  assert.equal(g.rules.weather,'mist','first zero revision from an established direct link is authoritative')
  g.clickReady()
  assert(g.ready)
  g.receive(structuredClone(v1),0)
  assert(g.ready,'replay of the first real rule snapshot is a no-op')
  assert.equal(g.rules.weather,'mist')
})

test('reentrant departure during a rules send does not put an old revision behind the new snapshot',t=>{
  const r=fixture(t),[a,b,c]=r.guests
  const editing=r.host.rev+1
  r.watchSend((nick,packet)=>{
    if(nick===a.who.nick&&packet.type==='rules'&&packet.revision===editing){
      r.watchSend(null)
      c.channel.close()
    }
  })
  r.change('mist')
  const afterDeparture=r.host.rev
  assert.equal(afterDeparture,editing+1,'departure triggers the actual room resync')
  assert.deepEqual(r.link.seats,[1,2])
  assert.equal(b.rulesSent(editing).length,0,'older publish must stop after ownership is replaced')
  assert.equal(b.rulesSent(afterDeparture).length,1)
  r.advance(3000)
  for(const g of [a,b]){
    assert.equal(g.guest.rev,afterDeparture)
    assert.equal(g.guest.rules.weather,'mist')
  }
})


test('a guest stays not-Ready when its click is refused, can click again after the queue drains',t=>{
  const r=fixture(t),[a,b,c]=r.guests
  r.vote(a);r.vote(b)
  c.refuseVote()
  r.vote(c)
  assert.equal(c.guest.ready,false,'local Ready must not promise a state that was not queued')
  assert.deepEqual(Array.from(r.host.approved),[1,2])
  c.refuseVote(false)
  r.vote(c)
  assert.equal(c.guest.ready,true)
  assert.equal(r.host.ready,true)
})
