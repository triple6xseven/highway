import test from 'node:test'
import assert from 'node:assert/strict'
import { Arcade } from '../src/arcade.js'
import { checkpoint } from '../src/checkpoint.js'

const dt=1/120
const pose=({id,generation,lane,s,x,v,airY,airPitch,brake})=>({id,generation,lane,s,x,v,airY,airPitch,brake})

function pair(seed,traffic=true){
  const host=new Arcade(seed,0,{seat:0,traffic})
  const guest=new Arcade(seed,2,{seat:1,traffic})
  host.match={previous:{car:guest.player}}
  guest.match={previous:{car:host.player}}
  return [host,guest]
}

function compareWindow(a,b){
  let count=0
  for(const car of a.traffic){
    const d=car.s-b.player.s
    if(d< -15||d>300)continue
    assert.deepEqual(pose(car),pose(b.traffic[car.id]))
    count++
  }
  return count
}

test('Arcade seats have parallel launch ramps, with optional traffic and unchanged solo state',()=>{
  const solo=new Arcade(17)
  assert.ok(!Object.hasOwn(solo,'duel'))
  assert.deepEqual(solo,new Arcade(17,0,null))
  assert.equal(solo.ramps.filter(r=>r.s===115).length,1)
  assert.ok(checkpoint(solo))
  for(const enabled of [false,true]){
    const [host,guest]=pair(17,enabled)
    assert.equal(host.player.x,-1.9)
    assert.equal(guest.player.x,1.9)
    assert.equal(host.traffic.length,enabled?40:0)
    assert.deepEqual(host.traffic,guest.traffic)
    assert.deepEqual(host.ramps,guest.ramps)
    for(const run of [host,guest]){
      assert.ok(run.ramps.some(r=>r.s===115&&r.x===run.player.x))
      for(let i=0;i<800&&!run.player.landings;i++)run.step(dt,{nitro:true})
      assert.equal(run.player.landings,1)
      assert.equal(run.hits,0)
      assert.equal(run.traffic.length,enabled?40:0)
    }
  }
  assert.equal(checkpoint(new Arcade(17,1,{seat:1,traffic:true})),'')
})

test('two parked drivers share passing streams without rear hits, clipping or passive rewards',()=>{
  const [a,b]=pair(31)
  const slots=[...a.traffic]
  let crossings=0
  for(let i=0;i<7200;i++){
    a.step(dt)
    b.step(dt)
    if(i%73===0)assert.ok(compareWindow(a,b)>20)
    for(const car of a.traffic){
      assert.equal(slots[car.id],car)
      if(Math.abs(car.s)>4.4)continue
      crossings++
      assert.ok(Math.abs(car.x-a.player.x)>2.2)
      assert.ok(Math.abs(car.x-b.player.x)>2.2)
    }
  }
  assert.ok(crossings>100)
  for(const run of [a,b]){
    assert.equal(run.player.s,0)
    assert.equal(run.player.hits,0)
    assert.equal(run.player.passes,0)
    assert.equal(run.score,0)
  }
})

test('a three-kilometre gap closes onto the same slots, poses and liveries',()=>{
  const [a,b]=pair(17)
  const slots=[...b.traffic]
  let gap=0,comparisons=0
  for(let i=0;i<120*200;i++){
    a.step(dt,a.player.s<3100?{boost:true}:{brake:true})
    b.step(dt,a.player.s<3100?{}:{boost:true})
    const d=a.player.s-b.player.s
    gap=Math.max(gap,d)
    if(gap<3000||d>250)continue
    if(i%23===0||d<=0){
      comparisons+=compareWindow(a,b)+compareWindow(b,a)
      for(const car of b.traffic)assert.equal(car,slots[car.id])
      assert.equal(a.time,b.time)
    }
    if(d<=0)break
  }
  assert.ok(gap>=3000&&comparisons>300)
  assert.ok(Math.abs(a.player.s-b.player.s)<1)
  assert.equal(a.player.v,0)
  assert.equal(a.traffic.length,40)
  assert.equal(b.traffic.length,40)
})

test('the common clock determines ramp poses without replaying prior frames',()=>{
  const [a,b]=pair(798)
  const lead=a.traffic.find(c=>c.lane===3&&c.generation===0)
  for(const offset of [-4,3]){
    const t=(115+offset-lead.s)/lead.v+a.time
    a.time=t-dt
    b.time=t-dt
    a.step(dt)
    b.step(dt)
    assert.ok(lead.airY>.5&&lead.airPitch!==0)
    assert.deepEqual(pose(lead),pose(b.traffic[lead.id]))
  }
  const fresh=new Arcade(798,1,{seat:1})
  fresh.time=900-dt
  b.time=900-dt
  b.step(dt)
  fresh.step(dt)
  assert.deepEqual(fresh.traffic.map(pose),b.traffic.map(pose))
  const other=new Arcade(799,1,{seat:1})
  other.time=900-dt
  other.step(dt)
  assert.notDeepEqual(fresh.traffic.map(pose),other.traffic.map(pose))
})

test('shared vehicles still award close passes once and allow a single impact on contact',()=>{
  for(const distance of [0,2.4,3.8]){
    const run=new Arcade(17,0,{seat:0,traffic:true})
    const car=run.traffic.find(c=>c.lane===7&&c.generation===0)
    Object.assign(run.player,{s:car.s-6,x:car.centre-distance,v:45})
    for(let i=0;i<65;i++)run.step(dt,{boost:true})
    assert.equal(run.hits,distance?0:1)
    assert.equal(run.player.passes,distance?1:0)
    assert.equal(run.player.closePasses,distance===2.4?1:0)
    assert.equal(run.score,distance===2.4?180:distance?45:0)
    if(!distance)assert.ok(run.player.invulnerable>0&&run.player.cause==='traffic')
  }
})
