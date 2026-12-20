import test from 'node:test'
import assert from 'node:assert/strict'
import { Arcade, builds, warpGap } from '../src/arcade.js'
import { arcadeHeight } from '../src/arcade-track.js'
import { Duel, profile } from '../src/duel.js'
import { CrewContact, RideContact } from '../src/ride-contact.js'
import { models } from '../src/garage.js'

const dt = 1/120
const run = (variant = 0, seat = 0, traffic = false) => new Arcade(321,variant,{seat,traffic})
const peer = (s,v=0,x=1.9,age=0) => ({lastReceived:1000-age,previous:{car:{s,v,x}}})

test('all garage builds take the outside edge of each launch ramp, but clear misses stay on the road', () => {
  assert.ok(models.length>=32,'Keep all original garage models')
  assert.equal(builds.length,models.length)
  for(const [variant] of models.entries()){
    assert.equal(profile({variant}).variant,variant)
    for(const seat of [0,1])for(const offset of [0,2.4,2.62])for(const speed of [23,78]){
      const race=run(variant,seat)
      const p=race.player,ramp=race.ramps.find(r=>r.x===p.x)
      Object.assign(p,{s:ramp.s-ramp.length-.7,v:speed,x:p.x+(seat?offset:-offset)})
      for(let tick=0;tick<120&&p.s<ramp.s;tick++)race.step(dt,{boost:true})
      assert(p.s>=ramp.s)
      assert.equal(p.airborne,offset!==2.62)
      if(p.airborne)assert(p.airY>=ramp.height-.01)
      else assert.equal(p.airY,0)
      assert.equal(p.hits,0)
    }
  }
})

test('a descending car catches the deck and clears its lip, and a high flight stays above it', () => {
  for(const above of [false,true]){
    const race=run()
    const p=race.player,ramp=race.ramps[0],s=ramp.s-3
    const airY=above?3:.8
    Object.assign(p,{s,v:48,airY,airV:-7,airborne:true,altitude:arcadeHeight(s)+airY,flight:.25})
    race.step(dt)
    assert.equal(p.airborne,above)
    if(above){
      assert(p.airY>2.5&&p.airV<0)
    }else{
      const deck=ramp.height*(1+(p.s-ramp.s)/ramp.length)
      assert(Math.abs(p.airY-deck)<1e-8)
      for(let i=0;i<10&&p.s<ramp.s;i++)race.step(dt)
      assert(p.airborne&&p.airY>=ramp.height)
      assert.equal(p.landings,0)
    }
  }
})

test('Orbit accelerates hardest and Vesper rotates further under braking', () => {
  const values=models.map((_,variant)=>{
    const race=run(variant)
    for(let i=0;i<247;i++)race.step(dt,{boost:true})
    const speed=race.player.v
    // Compare turn-in at the same entry speed and elevation on every build.
    const corner=run(variant)
    corner.player.v=42
    for(let i=0;i<26;i++)corner.step(dt,{brake:true,steer:1})
    return {speed,slip:corner.player.slip}
  })
  assert.equal(new Set(values.map(v=>v.speed)).size,models.length)
  assert.equal(values[3].speed,Math.max(...values.map(v=>v.speed)))
  assert.equal(values[3].slip,Math.min(...values.map(v=>v.slip)))
  assert.equal(values[4].slip,Math.max(...values.map(v=>v.slip)))
})

test('catch up only uses a recent, reachable leader, including the third guest', () => {
  const race=run()
  race.time=9
  const p=race.player
  p.s=10
  assert(!race.canCatchUp(1000))
  const near=peer(p.s+warpGap-.1), leader=peer(514,45,-5.7), stale=peer(720,37,1.9,1000)
  race.match={drivers:[near,leader,stale]}
  assert.equal(race.catchTarget(1000),leader.previous.car)
  stale.lastReceived=1000
  stale.previous.car.s=10000
  assert.equal(race.catchTarget(1000),leader.previous.car)
  race.match.paused=true
  assert(!race.catchUp(1000))
  race.match.paused=false
  assert(!race.catchUp(2000))
  assert.equal(race.warps,0)
  assert.equal(p.s,10)
  leader.previous.car.s=p.s+warpGap
  assert(race.canCatchUp(1000))
  leader.previous.car.s--
  assert(!race.canCatchUp(1000))
})

test('catch up preserves earned metres, snaps the transmitted pose and shields against immediate contact', () => {
  const race=run(3)
  const p=race.player
  race.time=31
  const packets=[]
  const rules={length:-2,traffic:false,collisions:true}
  const match=race.match=new Duel(45,rules,true,profile(),0,m=>{packets.push(m);return true},assert.fail)
  const guest=new Duel(45,rules,false,profile(),0,()=>true,assert.fail)
  const leader=peer(1322,0)
  const parked=peer(1300,0,-1.9)
  match.drivers=[leader,parked]
  Object.assign(p,{s:85.5,v:70,vx:4,airborne:true,airY:3,airV:-7,roll:.2,slip:.3,tank:.4})
  race.award('Jump',135)
  race.collectedInSet=2
  match.update(race,dt,1000)
  guest.receive(packets.shift())
  assert(race.catchUp(1000))
  assert(!race.catchUp(1000))
  assert(p.s<1322&&p.s>=1280)
  assert(Math.abs(p.x+1.9)>=2.7||Math.abs(p.s-1300)>=12)
  assert.equal(p.v,0)
  assert.equal(p.airborne,false)
  assert.equal(p.vx,0)
  assert.equal(p.airY,0)
  assert.equal(p.slip,0)
  assert.equal(p.tank,.4)
  assert.equal(p.invulnerable,2)
  assert.equal(p.s-race.skipped,85.5)
  assert.equal(race.prisms,0)
  assert.equal(race.collectedInSet,0)
  assert.equal(race.combo,0)
  assert.equal(race.score,135)
  match.update(race,dt,1001)
  assert.equal(packets.length,1)
  const packet=packets.shift()
  assert.equal(packet.travel,85)
  assert.equal(packet.warps,1)
  guest.receive(packet)
  assert.equal(guest.remote.s,p.s)
  assert.equal(guest.remote.x,p.x)
  assert.equal(guest.remote.invulnerable,2)
  const bumper={type:'state',id:45,time:31000,car:{...p,s:p.s-3,v:41,invulnerable:0}}
  match.receive(bumper)
  match.contact.step(race,match,performance.now())
  assert.equal(p.hits,0)
  assert.equal(packets.length,0)
  for(let i=0;i<245;i++)race.step(dt)
  match.receive({...bumper,time:Math.round(race.time*1000)})
  match.contact.step(race,match,performance.now())
  assert.equal(p.hits,1)
  assert.equal(packets[0].type,'bump')
})

test('rear traffic and the following driver see the same models crossing a ramp, with fixed memory', () => {
  const front=run(0,0,true),back=run(1,1,true)
  front.match={previous:{car:back.player}}
  back.match={previous:{car:front.player}}
  front.player.s=260
  front.updateRear(true)
  const pool=front.rearTraffic.slice()
  assert.equal(pool.length,32)
  let compared=0,air=0
  for(let i=0;i<600;i++){
    if(i%30===0){
      front.updateRear(false)
      front.updateRear(true)
    }
    front.step(dt)
    back.step(dt)
    if(i%6)continue
    for(const [slot,c] of front.rearTraffic.entries()){
      assert.equal(c,pool[slot])
      if(c.s<=0||c.s>=front.player.s)continue
      const other=back.traffic[c.id]
      for(const field of ['generation','s','x','v','airY','airPitch'])assert.equal(c[field],other[field])
      compared++
      if(c.airY>0)air++
    }
  }
  assert(compared>1000&&air>0)
  assert.equal(front.score,0)
  assert.equal(front.hits,0)
  assert.equal(front.traffic.length,40)
  front.updateRear(false)
  const frozen=pool.map(c=>c.s)
  front.step(dt)
  assert.deepEqual(pool.map(c=>c.s),frozen)
})

test('all four parked drivers get the same eight traffic streams with clearance at each seat',()=>{
  const cars=[0,1,2,3].map(seat=>run(seat,seat,true))
  for(const [seat,race] of cars.entries()){
    const drivers=[1,2,3].map(delta=>({previous:{car:cars[(seat+delta)%4].player}}))
    race.match={drivers,extras:drivers.slice(1),previous:drivers[0].previous}
  }
  const lanes=new Set()
  for(let i=0;i<1200;i++){
    for(const race of cars)race.step(dt)
    if(i%5)continue
    for(const c of cars[0].traffic){
      if(Math.abs(c.s)>4.2)continue
      lanes.add(c.lane)
      for(const race of cars){
        const other=race.traffic[c.id]
        assert.equal(other.s,c.s)
        assert.equal(other.x,c.x)
        assert(Math.abs(c.x-race.player.x)>1.87)
      }
    }
  }
  assert.equal(lanes.size,8)
  for(const race of cars)assert.equal(race.player.hits,0)
})

test('two simultaneous rear-end hits in a four-car party reach only each affected driver once',()=>{
  const cars=[0,1,2,3].map(seat=>run(seat,seat))
  for(const [seat,race] of cars.entries()){
    race.time=5
    Object.assign(race.player,{s:seat%2?34:37,v:seat%2?40:0,x:seat<2?-9.5:9.5})
  }
  const drivers=cars.slice(1).map((r,i)=>({
    remoteSeat:i+1,previous:{time:5000,car:{...r.player}},lastReceived:990,
    contact:new RideContact()
  }))
  const match={id:78,drivers}
  const notices=[]
  const host=new CrewContact((seat,m)=>{
    assert.equal(m.id,78)
    assert.equal(m.type,'bump')
    assert.equal(m.seq,1)
    notices.push(seat)
    drivers[seat-1].contact.receive(m)
    return true
  })
  host.step(cars[0],match,1000)
  host.step(cars[0],match,1010)
  assert.deepEqual(notices.sort(),[1,2,3])
  for(const d of drivers)d.contact.step(cars[d.remoteSeat],{host:false},1010)
  for(const [i,race] of cars.entries()){
    const p=race.player
    assert.equal(p.hits,1)
    assert(p.alive&&p.invulnerable>0)
    if(i%2)assert(p.v<40)
    else assert(p.v>0&&p.v<=12)
  }
})
