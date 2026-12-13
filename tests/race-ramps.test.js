import test from 'node:test'
import assert from 'node:assert/strict'
import { Race } from '../src/race.js'

const dt=1/120
function approach(moving,dx,past,v=54){
  const race=new Race(19,0,{seat:0,traffic:moving,lives:3})
  // Both centre lanes have a launch ramp. Test the outside edge on each.
  const ramp=race.ramps.find(r=>r.truck===moving&&(moving||r.x*dx>=0))
  Object.assign(race.player,{s:ramp.s+past,x:ramp.x+dx,v})
  return {race,ramp,p:race.player}
}

test('a tyre on the deck edge launches on fixed and moving ramps, a clear miss stays grounded',()=>{
  for(const moving of [false,true])for(const offset of [2.4,2.64]){
    for(const dir of [-1,1]){
      const {race,p,ramp}=approach(moving,dir*offset,-9)
      while(p.s<ramp.s+1)race.step(dt)
      assert.equal(p.airborne,offset===2.4)
      assert.equal(p.hits,0)
      if(p.airborne)assert(p.airY>1&&p.airV>0)
      else assert.equal(p.airY,0)
    }
  }
})

test('crossing a lip from the side gives no phantom jump and cab contact uses both bumpers',()=>{
  const {race,p}=approach(false,0,-.1)
  race.step(dt)
  assert(!p.airborne&&p.airY===0)
  for(const [offset,past,expected] of [[2.21,1.4,1],[2.35,1.4,0],[0,4.92,1],[0,5.55,0]]){
    const truck=approach(true,offset,past,34)
    truck.race.step(dt)
    assert.equal(truck.p.hits,expected)
    assert(!truck.p.airborne)
    assert.equal(truck.p.lives,3-expected)
  }
})

test('Race guests align traffic and carriers while preserving independent race times after clock drift',()=>{
  for(const shift of [.18,-.13]){
    const guest=new Race(45,0,{seat:1,traffic:true,lives:3})
    const host=new Race(45,0,{seat:0,traffic:true,lives:3})
    host.time=1+shift
    guest.time=1
    const m=guest.match={host:false,latency:()=>40}
    for(let i=0;i<360;i++){
      if(i%6===0){
        m.lastReceived=1200+1000*guest.time
        m.lastSend=m.lastReceived-10
        m.mine={time:(guest.time-.01)*1000}
        m.previous={time:(host.time-.02)*1000,done:false}
      }
      host.step(dt)
      guest.step(dt)
    }
    assert(Math.abs(guest.time-4)<1e-8)
    for(const list of ['traffic','ramps']){
      for(const car of guest[list]){
        const same=host[list].find(c=>c.id===car.id)
        assert(same&&Math.abs(car.s-same.s)<.12)
      }
    }
    const before=guest.trafficOffset
    m.previous={done:true,time:1000}
    for(let i=0;i<60;i++)guest.step(dt)
    assert.equal(guest.trafficOffset,before)
  }
})
