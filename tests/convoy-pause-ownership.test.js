import test from 'node:test'
import assert from 'node:assert/strict'
import {Arcade,warpGap} from '../src/arcade.js'
import {convoy} from '../src/convoy.js'
import {Crew} from '../src/crew.js'
import {Duel,profile} from '../src/duel.js'
import {awayDelivery,idleDrive,receiveAway,setAway} from '../src/online-pause.js'
import {LanParty,sendPacket} from '../src/party.js'
import {resetRoadCar} from '../src/ride-contact.js'
import {TickClock} from '../src/physics/version.js'

function setup(t){
  let now=1000
  t.mock.method(performance,'now',()=>now)
  const seats=[0,1,2],party=new LanParty(),wire=seats.map(()=>[]),traffic=[]
  const rosters=[1,2].map(seat=>({seat,who:profile({nick:'Driver '+seat})}))
  const channel=(from,to)=>({open:true,send(raw){
    const packet=JSON.parse(raw),entry={from,to,packet}
    traffic.push(entry)
    wire[to].push(entry)
  }})
  const inbound=seats.slice(1).map(seat=>channel(seat,0))
  for(const seat of seats.slice(1))party.links.set(seat,channel(0,seat))
  const rooms=seats.map(seat=>{
    const host=seat===0,rules={length:-2,traffic:false,physics:'classic'}
    const send=(packet,except)=>host?party.broadcast(packet,except):sendPacket(inbound[seat-1],packet)
    const race=new Arcade(17,0,{seat,traffic:false})
    Object.assign(race.player,{s:[620,85,70][seat],v:host?15:0,tank:.4})
    race.time=24
    race.score=seat*40
    const match=race.match=new Duel(19,rules,host,profile(),0,send,()=>assert.fail('Free ride cannot finish'))
    const crew=new Crew({})
    for(const entry of rosters)crew.members.set(entry.seat,entry)
    crew.attach(match,{seat,primary:party.primary,sendTo:(to,data)=>party.sendTo(to,data)})
    const notices=[],moves=[]
    match.convoy=convoy(match,{send,spread:send,direct:(to,data)=>party.sendTo(to,data),
      current:()=>race,notify:text=>notices.push(text),horn(){},arrived:()=>moves.push(race.player.s)})
    const away=awayDelivery(()=>race.match,except=>host?
      party.seats.filter(s=>s!==except).map(s=>m=>party.sendTo(s,m)):[send])
    return {match,race,notices,moves,setPaused:value=>setAway(match,race,value,away.send,now),receive(packet,from){
      if(packet.type==='away')receiveAway(match,packet,from,away.send,now)
      else if(packet.type==='convoy')match.convoy.receive(packet,from)
      else if(!crew.route(party,match,packet,from))match.receive(packet)
    }}
  })
  const drain=seat=>{
    while(wire[seat].length){
      const {packet,from}=wire[seat].shift()
      rooms[seat].receive(packet,from)
    }
  }
  const clock=new TickClock()
  return {rooms,traffic,drain,wire,advance(ms){now+=ms},tickAway(seat){
    idleDrive(rooms[seat].race,clock,now,true)
  },publish(){
    for(const {race,match} of rooms)match.update(race,0,now)
    seats.forEach(drain)
  }}
}

test('an in-flight Catch-up request belongs to the guest’s current Pause/Resume revision',t=>{
  const r=setup(t),[host,guest,other]=r.rooms
  r.publish()
  assert(guest.race.canCatchUp(performance.now()))
  const credit=guest.race.player.s,score=guest.race.score
  guest.match.convoy.action('catch')
  other.match.convoy.action('catch')
  r.drain(0)
  const grant=(seat,seq)=>r.traffic.find(e=>e.from===0&&e.to===seat&&e.packet.kind==='arrive'&&e.packet.seq===seq)
  assert(grant(1,1)&&grant(2,1),'real host grants both requests before any reply is delivered')
  assert(r.wire[1].some(e=>e===grant(1,1)),'the accepted reply is still in flight')

  guest.setPaused(true)
  r.drain(0)
  assert(host.match.drivers.find(d=>d.remoteSeat===1).away)
  r.advance(170)
  r.tickAway(1)
  guest.setPaused(false)
  r.drain(0)
  assert(!host.match.drivers.find(d=>d.remoteSeat===1).away)
  assert(!guest.match.localAway)
  assert.equal(guest.match.awaySeq,2)
  assert(guest.race.canCatchUp(performance.now()),'range and pose freshness still permit the old grant')

  r.drain(2)
  assert.equal(other.race.warps,1,'another guest’s current request still works')
  r.drain(1)
  assert.equal(guest.race.warps,0,'a confirmation from before the local pause must not move this guest')
  assert.equal(guest.race.player.s,credit)
  assert.deepEqual(guest.notices,[],'no stale catch-up feedback')
  assert.deepEqual(guest.moves,[])

  r.advance(1600) // Allow the existing request cooldown and reservation to expire.
  for(const {race} of r.rooms)race.time=26
  r.publish()
  guest.match.convoy.action('catch')
  guest.setPaused(false) // A repeated Resume is not a new lifetime.
  r.drain(0)
  assert(grant(1,2),'host grants a newly requested catch-up')
  r.drain(1)
  assert.equal(guest.race.warps,1)
  assert(guest.race.player.s>credit+warpGap)
  assert.equal(guest.race.player.s-guest.race.skipped,credit)
  assert.equal(guest.race.score,score)
  assert.equal(guest.moves.length,1)
})

test('Recover retires a queued Catch-up approval without disturbing another seat',t=>{
  const r=setup(t),[host,guest,other]=r.rooms
  r.publish()
  for(const seat of [guest,other])seat.match.convoy.action('catch')
  r.drain(0)
  const grant=(seat,seq)=>r.traffic.find(e=>e.from===0&&e.to===seat&&e.packet.kind==='arrive'&&e.packet.seq===seq)
  assert(grant(1,1)&&grant(2,1),'real host approves both lane changes')
  const {race,match}=guest,credit=race.player.s,score=race.score,tank=race.player.tank,session=match.id
  const pauseSeq=match.awaySeq
  resetRoadCar(race) // the Arcade gamepad Recover action calls this helper
  assert.equal(race.warps,1)
  assert.equal(race.player.invulnerable,1.5)
  assert.equal(match.awaySeq,pauseSeq,'no Pause/Resume transition invalidates this grant')
  assert(race.canCatchUp(performance.now()),'Recover leaves the approval otherwise usable')
  const position={s:race.player.s,x:race.player.x,v:race.player.v,shield:race.player.invulnerable}

  r.drain(2)
  assert.equal(other.race.warps,1,'real grant for another seat still moves that car')
  assert.equal(host.race.warps,0)
  r.drain(1)
  assert.equal(race.warps,1,'the delayed grant cannot overwrite the Recover')
  assert.deepEqual({s:race.player.s,x:race.player.x,v:race.player.v,shield:race.player.invulnerable},position)
  assert.deepEqual([race.score,race.player.tank,match.id],[score,tank,session])
  assert.deepEqual(guest.moves,[])
  assert.deepEqual(guest.notices,[])

  r.advance(1600) // Existing retry cooldown and host reservation expire.
  for(const {race} of r.rooms)race.time=26
  r.publish()
  match.convoy.action('catch')
  r.drain(0)
  assert(grant(1,2),'the same seat can ask again after Recover')
  r.drain(1)
  assert.equal(race.warps,2)
  assert(race.player.s>credit+warpGap)
  assert.equal(race.player.s-race.skipped,credit)
  assert.deepEqual([race.score,race.player.tank,match.id],[score,tank,session])
  assert.equal(guest.moves.length,1)
})
