import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {Arcade} from '../src/arcade.js'
import {convoy} from '../src/convoy.js'
import {Duel,driveLabel,driveOptions,freeHandling,profile} from '../src/duel.js'
import {awayDelivery,ghostCoverage,idleDrive,protectedSelf,receiveAway,setAway} from '../src/online-pause.js'
import {LanParty,sendPacket} from '../src/party.js'
import {TickClock} from '../src/physics/version.js'
import {CrewContact,resetRoadCar} from '../src/ride-contact.js'

// Run the actual online handlers without mounting the game's DOM. All other
// logic is the real Arcade, convoy, pause delivery, contact and party queue.
const source=readFileSync(new URL('../src/online.js',import.meta.url),'utf8')
function code(from,to){
  const first=source.indexOf(from),last=source.indexOf(to,first+1)
  assert(first>=0&&last>first,'Find production handler '+from)
  return source.slice(first,last)
}
const room=runInNewContext(`({host,activeRace,notify,schedule})=>{
  const friend={},friendCaps={handles:true},open=null,saved={}
  const compatibleDrive=()=>true,save=()=>{},onPhysics=()=>{},close=()=>{throw Error('Unexpected room close')}
  const crew={route:()=>false}
  let peer,match,rules,revision=0
  const send=m=>peer.send(m),spread=m=>host?peer.broadcast(m):send(m)
  const awayDelivery=(match,targets)=>schedule(match,targets)
  ${code('  const away=awayDelivery','  const vinyl=')}
  ${code('  function setHandling(preset)','  function clearInvite')}
  function receive(m,from){
    const now=performance.now(),lastRx=now
    ${code('else if(match&&m.id===match.id&&!match.finished){','  function makeLink(').slice(5)}
  ${code('  function makeLink(','  function hideLobby(')}
  return {
    bind(next,transport,replace=false){
      if(replace){away.cancel();match=null}
      match=next;rules=next.rules;revision=0
      peer=makeLink(class{constructor(events){Object.assign(this,transport,events)}})
      return peer
    },
    away:away.send,switchHandling,get revision(){return revision}
  }
}`,{driveLabel,driveOptions,freeHandling,receiveAway,performance})

function fixture(t){
  let now=1000
  t.mock.method(performance,'now',()=>now)
  const seats=[0,1],wires=[],timers=new Set(),live=[],arrivals=[0,0]
  const endpoints=seats.map(seat=>room({
    host:seat===0,activeRace:()=>live[seat],notify(){},
    schedule:(current,targets)=>awayDelivery(current,targets,{
      later(fn){timers.add(fn);return fn},clear:fn=>timers.delete(fn)
    })
  }))
  const advance=ms=>{now+=ms}
  function bind(id,replacing=false){
    const party=new LanParty(),links=[],pending=[]
    const channel=(from,to)=>({open:true,bufferSize:0,send(raw){
      const packet=JSON.parse(raw)
      const deliver=()=>links[to].onMessage(packet,from)
      pending.push(deliver)
      wires.push({from,to,packet,deliver})
    }})
    const channels=seats.map(seat=>channel(seat,1-seat))
    party.links.set(1,channels[0])
    for(const seat of seats){
      const rules={length:-2,traffic:false,physics:'classic'}
      const send=packet=>seat===0?party.broadcast(packet):sendPacket(channels[seat],packet)
      const m=new Duel(id,rules,seat===0,profile(),0,send,()=>assert.fail('Free ride cannot finish'))
      m.seat=seat;m.remoteSeat=1-seat;m.drivers=[m];m.extras=[]
      const race=new Arcade(17,0,{seat,traffic:false})
      race.match=m
      race.time=24
      Object.assign(race.player,{s:seat===0?620:85,v:seat===0?15:0,tank:.4})
      race.score=seat===0?40:135
      live[seat]=race
      links[seat]=endpoints[seat].bind(m,{
        multi:seat===0,get seats(){return party.seats},
        send,broadcast:packet=>party.broadcast(packet),sendTo:(to,packet)=>party.sendTo(to,packet)
      },replacing)
      m.convoy=convoy(m,{
        send,spread:send,direct:(to,packet)=>party.sendTo(to,packet),current:()=>live[seat],
        notify(){},horn(){},arrived:()=>arrivals[seat]++
      })
    }
    const pump=()=>{while(pending.length)pending.shift()()}
    return {channels,links,pump,state(){
      for(const race of live)race.match.update(race,0,now)
      pump()
    }}
  }
  const away=(seat,value)=>setAway(live[seat].match,live[seat],value,endpoints[seat].away,now)
  return {advance,arrivals,away,bind,endpoints,live,timers,wires,get now(){return now}}
}

test('reusing a room id retires pending pause/handling, but a new room orders away before its own preset',t=>{
  const f=fixture(t),old=f.bind(11)
  const obsolete=f.live.slice()
  f.away(0,true)
  f.endpoints[0].switchHandling('sport')
  const obsoleteMessages=f.wires.slice()
  assert.deepEqual(obsoleteMessages.map(w=>w.packet.type),['away','handling'])
  old.pump()
  assert.equal(obsolete[1].match.rules.physics,'sport')
  assert.equal(ghostCoverage(obsolete[1].match,f.now),.36)

  old.channels[0].bufferSize=17
  f.away(0,false)
  const [lateRetry]=f.timers
  assert.equal(typeof lateRetry,'function')
  const next=f.bind(11,true),guest=f.live[1].match
  const n=f.wires.length
  lateRetry() // timer dequeued just before replacing the room
  for(const w of obsoleteMessages)w.deliver()
  assert.equal(f.wires.length,n)
  assert.equal(f.timers.size,0)
  assert.equal(f.endpoints[1].revision,0)
  assert.equal(guest.rules.physics,'classic')
  assert.equal(ghostCoverage(guest,f.now),1)

  next.channels[0].bufferSize=17
  f.away(0,true)
  f.away(0,true) // repeated Pause is not a transition
  f.endpoints[0].switchHandling('pro')
  assert(f.endpoints.every(e=>e.revision===0))
  next.channels[0].bufferSize=0
  f.endpoints[0].switchHandling('pro')
  const packets=f.wires.slice(n)
  assert.deepEqual(packets.map(w=>[w.packet.type,w.packet.seq??w.packet.revision]),[['away',1],['handling',1]])
  next.pump()
  for(const w of packets)w.deliver()
  assert(f.endpoints.every(e=>e.revision===1))
  assert(f.live.every(r=>r.match.rules.physics==='pro'))
  assert.equal(ghostCoverage(guest,f.now),.36)
  assert.equal(f.timers.size,0)
})

test('old catch-up confirms no move after handoff; current catch-up, Recover and Ghost preserve earned distance',t=>{
  const f=fixture(t),old=f.bind(17)
  old.state()
  const retired=f.live[1]
  retired.match.convoy.action('catch')
  const request=f.wires.findLast(w=>w.packet.kind==='catch')
  assert(request)
  request.deliver()
  const retiredGrant=f.wires.findLast(w=>w.packet.kind==='arrive')
  assert(retiredGrant,'real host picked a clear lane')
  assert.equal(retired.warps,0)

  const next=f.bind(17,true)
  const race=f.live[1],m=race.match,host=f.live[0]
  const credit=race.player.s,score=race.score
  next.state()
  assert.equal(race.catchTarget(f.now),m.previous.car)
  m.convoy.action('catch') // reuses the same request sequence in the new room
  assert.equal(f.wires.at(-1).packet.seq,retiredGrant.packet.seq)
  // Drive the real old callbacks *before* pumping the matching new grant.
  retiredGrant.deliver()
  retired.match.convoy.receive(retiredGrant.packet,0)
  assert.equal(race.warps,0)
  assert.equal(retired.warps,0)
  assert.deepEqual(f.arrivals,[0,0])

  next.pump()
  const freshGrant=f.wires.findLast(w=>w.packet.kind==='arrive')
  assert.notEqual(freshGrant,retiredGrant)
  const s=race.player.s
  assert(s>credit+120)
  assert.equal(race.warps,1)
  assert.deepEqual(f.arrivals,[0,1])
  assert.equal(race.player.invulnerable,2)
  freshGrant.deliver()
  assert.equal(race.warps,1)
  assert.equal(race.player.s,s)
  assert.equal(race.player.s-race.skipped,credit)
  assert.equal(race.score,score)
  assert.equal(race.player.tank,.4)

  // This is the local Recover action, not retrying or restarting a pass.
  const hostBefore={s:host.player.s,time:host.time,score:host.score,warps:host.warps}
  resetRoadCar(race)
  assert.equal(race.warps,2)
  assert.equal(race.player.s,s)
  assert.equal(race.player.s-race.skipped,credit)
  assert.equal(race.player.invulnerable,1.5)
  f.away(1,true)
  next.pump()
  assert.equal(ghostCoverage(host.match,f.now),.36)
  const clock=new TickClock(),t0=race.time
  for(let i=0;i<2;i++){
    f.advance(250)
    idleDrive(race,clock,f.now)
    next.pump()
  }
  assert(race.time>=t0+.49)
  assert.equal(clock.ticks,0,'Ghost only advances traffic time, not the parked car')
  assert.equal(race.player.s,s)
  assert.equal(race.score,score)
  assert.deepEqual({s:host.player.s,time:host.time,score:host.score,warps:host.warps},hostBefore)

  f.away(1,false)
  next.pump()
  const resume=f.wires.findLast(w=>w.packet.type==='away')
  const grace=host.match.safeUntil
  f.advance(250)
  resume.deliver()
  assert.equal(host.match.safeUntil,grace,'same revision does not restart grace')
  assert(ghostCoverage(host.match,f.now)<1)
  assert(protectedSelf(m,grace-1))
  assert(!protectedSelf(m,grace))
  assert.equal(ghostCoverage(host.match,grace),1)
})

test('in-flight old-lane contact respects Catch-up and Recover shields, not ordinary driving',t=>{
  const f=fixture(t),round=f.bind(27)
  round.state()
  const [host,guest]=f.live,m=guest.match
  m.convoy.action('catch')
  const request=f.wires.findLast(w=>w.packet.kind==='catch')
  assert(request)
  request.deliver()
  const grant=f.wires.findLast(w=>w.packet.kind==='arrive')
  assert(grant)

  // Before the accepted change reaches the guest, a third car catches
  // its old lane. Generate the same real host impulse for all three cases.
  const behind=host.match.previous.car
  host.match.drivers.push({remoteSeat:2,previous:{time:24000,car:{...behind,s:behind.s-3,v:38}},lastReceived:f.now})
  let bump
  const contact=new CrewContact((seat,packet)=>{
    if(seat===1)bump=packet
    return true
  })
  contact.step(host,host.match,f.now)
  assert(bump?.dv>0,'host produces a real rear-end impulse for the guest')
  for(const action of ['catch-up','recover','none']){
    let race=guest,link=round.links[1]
    if(action==='catch-up'){
      grant.deliver()
      assert.equal(race.warps,1)
      assert.equal(race.player.invulnerable,2)
    }else{
      const fresh=f.bind(27,true)
      race=f.live[1]
      link=fresh.links[1]
      if(action==='recover'){
        resetRoadCar(race)
        assert.equal(race.player.invulnerable,1.5)
      }
    }
    const p=race.player,before={v:p.v,x:p.x,score:race.score,hits:race.hits}
    const deliver=()=>{
      link.onMessage(bump,0)
      race.match.contact.step(race,race.match,f.now)
    }
    const status=()=>({v:p.v,x:p.x,score:race.score,hits:race.hits})
    deliver()
    if(action!=='none'){
      assert.deepEqual(status(),before,action+' keeps the car shielded')
      p.invulnerable=0
      deliver()
      assert.deepEqual(status(),before,action+' retires the obsolete impulse even after the shield expires')
    }else{
      assert(p.v>before.v,'the same in-window impulse still applies to an ordinary driving guest')
      const after=status()
      deliver()
      assert.deepEqual(status(),after,'a live impulse applies only once')
    }
  }
})
