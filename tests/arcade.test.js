import test from 'node:test'
import assert from 'node:assert/strict'
import { Arcade,prismStation,prismLane } from '../src/arcade.js'

const dt=1/120
test('a full slalom rewards precision only once and a miss costs the sweep',()=>{
  for(const perfect of [false,true]){
    const race=new Arcade(21)
    race.player.tank=0
    race.traffic=[]
    for(let i=0;i<3;i++){
      const x=prismLane(race.seed,i)
      Object.assign(race.player,{s:prismStation(i)-.1,x:x+(!perfect&&i===1?2:0),v:45})
      race.step(dt)
      race.step(dt)
    }
    assert.equal(race.prisms,perfect?3:2)
    assert.equal(race.triples,Number(perfect))
    assert.equal(race.score,perfect?610:160)
    assert.ok(Math.abs(race.player.tank-(perfect?.64:.24))<.01)
  }
})
test('prism sets stay on the eight lanes within one lane of the previous pickup',()=>{
  for(let i=1;i<2000;i++){
    const x=prismLane(23,i)
    assert.ok(Math.abs(x)<=13.3)
    if(i%3!==0)assert.ok(Math.abs(x-prismLane(23,i-1))<3.81)
  }
})
function drive(race,seconds,input){
  for(let n=0;n<seconds*120;n++)race.step(dt,input)
}

test('Arcade waits at rest, coasts to a complete stop and lets traffic pass',()=>{
  const race=new Arcade(195)
  const p=race.player
  assert.ok(race.traffic.every(car=>car.s>24))
  drive(race,60)
  assert.equal(p.s,0)
  assert.equal(p.v,0)
  assert.equal(p.hits,0)
  assert.equal(p.passes,0)
  assert.ok(race.traffic.some(car=>car.s<0))
  drive(race,2,{boost:true})
  const speed=p.v,at=p.s
  assert.ok(speed>17)
  drive(race,1)
  assert.ok(p.s>at+12&&p.v>0&&p.v<speed)
  drive(race,32)
  assert.equal(p.v,0)
  assert.equal(p.hits,0)
  const stopped=p.s
  drive(race,20,{steer:1})
  assert.equal(p.s,stopped)
  assert.equal(p.hits,0)
})

test('the first deck launches all three builds and nitro alone can accelerate from rest',()=>{
  for(const variant of [0,1,2]){
    const race=new Arcade(1,variant)
    const p=race.player
    let peak=0
    for(let i=0;i<800&&!p.landings;i++){
      race.step(dt,{nitro:true})
      peak=Math.max(peak,p.airY)
    }
    assert.ok(peak>1.5&&peak<9)
    assert.ok(p.s>130&&p.tank<.5&&p.v>45)
    assert.equal(p.hits,0)
    assert.equal(p.landings,1)
    assert.equal(p.airY,0)
    assert.ok(race.score>=125&&race.combo>=1)
  }
})

test('grip and acceleration vary by car, braking steps the rear out and opposite lock settles it',()=>{
  const fleet=[0,1,2].map(i=>new Arcade(11,i))
  for(const race of fleet)drive(race,2.7,{boost:true})
  assert.ok(fleet[2].player.v>fleet[1].player.v&&fleet[1].player.v>fleet[0].player.v)
  for(const race of fleet)drive(race,.29,{steer:1,brake:true})
  assert.ok(fleet[1].player.vx>fleet[2].player.vx)
  for(const race of fleet){
    const p=race.player
    assert.ok(p.slip>.3&&p.roll>0&&p.pitch<0&&p.handbrake>.7)
    drive(race,.25,{steer:-1})
    assert.ok(Math.abs(p.slip)<.02)
    drive(race,3,{brake:true})
    assert.equal(p.v,0)
    assert.equal(p.vx,0)
  }
})

test('traffic and guardrail hits break the chain, slow the car and grant recovery time',()=>{
  const race=new Arcade(8)
  const p=race.player
  p.v=35
  p.x=13.3
  const other=race.traffic[35]
  other.s=4.4
  race.award('Near miss',180)
  drive(race,.1,{boost:true})
  assert.ok(p.impact>0&&p.invulnerable>1&&p.v<26)
  assert.equal(p.cause,'traffic')
  assert.equal(p.hits,1)
  assert.equal(race.combo,0)
  drive(race,.8,{boost:true,steer:1})
  assert.equal(p.hits,1)
  drive(race,3,{boost:true,steer:1})
  assert.ok(p.hits>1&&p.alive&&Math.abs(p.x)<15.1)
  assert.equal(p.cause,'rail')
})

test('close passes and air passes earn more than clean passes, once per car',()=>{
  function points(x,air){
    const race=new Arcade(55)
    const p=race.player
    p.x=x
    p.v=45
    p.tank=.25
    race.traffic[0].s=6
    if(air){p.airY=3;p.airborne=true;p.altitude=26;p.airV=2}
    drive(race,.5,{boost:true})
    assert.equal(p.hits,0)
    assert.equal(p.passes,1)
    assert.equal(race.combo,1)
    return race
  }
  const clean=points(-9.5,false)
  const close=points(-10.92,false)
  const over=points(-13.3,true)
  assert.ok(close.score>clean.score&&over.score>close.score)
  assert.equal(close.player.closePasses,1)
  assert.ok(close.player.tank>clean.player.tank)
  assert.equal(over.lastMove,'Air pass')
  assert.equal(clean.lastMove,'Clean pass')
  assert.equal(close.lastMove,'Near miss')
})

test('long runs recycle 40 stable slots over eight lanes without overlapping cars',()=>{
  const race=new Arcade(0xfbadfe,2)
  const slots=race.traffic.slice()
  assert.equal(slots.length,40)
  assert.equal(new Set(slots.map(c=>c.lane)).size,8)
  let score=0
  for(let n=0;n<36000;n++){
    race.step(dt,{steer:Math.sin(n*.013),boost:n%5000<3900,nitro:n%1240<320})
    if(n%29!==0)continue
    const p=race.player
    assert.ok(p.alive&&Number.isFinite(p.v)&&Math.abs(p.x)<15.1&&p.airY>=0&&p.airY<10)
    assert.ok(race.score>=score&&race.multiplier>=1&&race.multiplier<=5)
    score=race.score
    assert.ok(race.ramps.length>0&&race.ramps.length<=4)
    for(const c of race.traffic){
      assert.equal(slots[c.id],c)
      assert.ok(c.s-p.s<410&&Number.isFinite(c.s)&&c.v>=0)
      for(let j=c.lane*5;j<c.id;j++)assert.ok(Math.abs(c.s-slots[j].s)>4.4)
    }
  }
  assert.ok(race.score>1000&&race.player.hits>10&&race.player.landings>1)
})
