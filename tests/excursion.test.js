import test from 'node:test'
import assert from 'node:assert/strict'
import {CityMatch,introduction,cityAdmission,rendezvous} from '../src/city/session.js'
import {City} from '../src/city/drive.js'
import {Exploration} from '../src/city/exploration.js'
import {climbs,approach,crest,sameRoad,returnGate,entryGate} from '../src/city/climbs.js'
import {ridgePoint,validLocation,passGrid,drivingUp} from '../src/city/ridge-road.js'
import {wrap,clamp,angle} from '../src/city/atlas.js'
import {ReplayTape} from '../src/replay/tape.js'
import {PassRun} from '../src/pass-run.js'
import {sites} from '../src/city/street-plan.js'

test('Map travel, repeated recovery and summit retries use the current road',()=>{
  const game=new City(1)
  game.travel('glass')
  Object.assign(game.player,{x:361,z:122})
  for(let i=0;i<3;i++){
    const spot=game.recoveryPoint()
    assert.ok(spot&&Math.hypot(spot.x-361,spot.z-122)<5)
    game.travel(game.lastStop,0,spot)
  }
  for(const gate of climbs)for(const direction of [1,-1]){
    const first=passGrid(game,gate,direction)
    assert.ok(validLocation(first))
    const blocked={match:{drivers:[{previous:{car:first}}]}}
    const free=passGrid(blocked,gate,direction)
    assert.ok(validLocation(free))
    assert.ok(Math.hypot(first.x-free.x,first.z-free.z)>4)
    game.travel(gate.id,0,first)
    const run=new PassRun()
    run.bind(game,gate.index)
    assert.equal(drivingUp(game.player),direction===-1)
    assert.ok(run.armed&&run.previous<0)
    for(let i=0;i<300&&run.waiting;i++){game.step(1/120,{throttle:1});run.tick(game)}
    assert.ok(run.valid)
  }
})

test('Summit portal and city retry have equal rolling starts even after using all nitro',()=>{
  for(const g of climbs){
    const game=new City(1,1,'sport'),p=game.player
    const state=()=>[p.x,p.z,p.azimuth,p.v,p.mx,p.mz,p.rpm,p.gear,p.tank,p.nitro,p.empty,p.shift,
      p.dynamics.frontWheel,p.dynamics.rearWheel,p.invulnerable]
    game.travel(g.id,0,ridgePoint(g,entryGate.d-.05,entryGate.side))
    p.mz=31*g.dir
    p.tank=.29
    game.step(1/120)
    assert.ok(game.portalStart)
    const expected=state()
    assert.equal(p.tank,1)
    assert.equal(p.v,12)
    assert.ok(Math.abs(p.climb-crest-9)<.001)
    Object.assign(p,{tank:0,empty:true,nitro:1,gear:5,shift:.2,rpm:7230})
    assert.ok(game.startRidge(g,1))
    assert.deepEqual(state(),expected)
    const run=new PassRun()
    run.bind(game,g.index)
    assert.ok(run.waiting&&run.elapsed===0)
    for(let i=0;i<130&&run.waiting;i++){game.step(1/120,{throttle:1});run.tick(game)}
    assert.ok(run.valid&&!run.waiting)
  }
})

test('Pass recovery keeps the clock and drift score on the same road in either direction',()=>{
  const gate=climbs[0]
  for(const direction of [1,-1]){
    const game=new City(1,1,'sport'),p=game.player
    const here=ridgePoint(gate,direction===1?crest+.4:approach-.4,1)
    if(direction===1)here.azimuth=angle(here.azimuth+Math.PI)
    game.travel(gate.id,0,here)
    const run=new PassRun()
    run.bind(game,0)
    for(let i=0;i<500;i++){game.step(1/120,{throttle:.6});run.tick(game)}
    assert.ok(run.valid&&run.direction===direction)
    const {started,high}=run
    run.score=run.points=310
    assert(run.recover(game))
    assert.ok(run.valid&&run.started===started&&run.score===310&&run.high===high)
    for(let i=0;i<155;i++){game.step(1/120,{throttle:.5});run.tick(game)}
    assert.ok(run.valid&&run.score>=310&&run.high>high&&run.started===started)
  }
})

test('Either driver can climb and descend every city pass without replacing the connection or moving the other driver',()=>{
  const queue=[]
  const link=seat=>({seat,send:packet=>queue.push({seat,packet})})
  const pair=[0,1].map(i=>new CityMatch(7,{},i===0,{},0,link(i),new Map(),true))
  const parked=pair.map(m=>m.remote)
  const races=pair.map(m=>new City(7,0,'sport',null,{},m))
  let now=performance.now()
  function send(i){
    now+=330
    pair[i].update(races[i],.016,now)
    const {seat,packet}=queue.shift()
    pair[1-seat].receiveCity(packet,seat,races[1-seat])
    assert.equal(pair[1-seat].previous.seq,packet.seq)
    return packet
  }
  for(const g of climbs){
    const i=g.index%2,r=races[i],other=races[1-i],peer=pair[1-i]
    const before=other.warps
    r.travel(g.id)
    const street=send(i)
    for(const d of [6,64,200,crest+2,450,28]){
      const dest=ridgePoint(g,d)
      if(d===450||d===28)dest.azimuth=angle(dest.azimuth+Math.PI)
      r.travel(g.id,0,dest)
      const msg=send(i)
      assert.equal(msg.car.length,street.car.length+2)
      assert.equal(peer.previous.car.ridge,g.pose)
      assert.equal(peer.previous.car.climb,d)
      assert.equal(peer.remote,parked[1-i])
      assert.equal(other.warps,before)
      assert.equal(r.match,pair[i])
    }
    const late=peer.previous.seq
    r.travel(g.id)
    send(i)
    peer.receiveCity({...street,seq:late},i,other)
    assert.equal(peer.previous.car.ridge,0)
    assert.equal(peer.previous.seq,late+1)
    assert.equal(peer.remote,parked[1-i])
  }
})

test('Street, ascent, actual steering turnaround and descent form one continuous Sport drive',()=>{
  const g=climbs[0],game=new City(1,0,'sport')
  game.travel(g.id)
  const p=game.player,warps=game.warps
  const cards=[],run=new PassRun(row=>cards.push(row))
  run.bind(game,-1)
  let phase=0,entered=false
  for(let i=0;i<43000;i++){
    if(phase===0&&p.climb>=crest+6)phase=1
    if(phase===1&&Math.abs(angle(p.azimuth-Math.PI))>Math.PI-.14)phase=2
    const target=phase===1?6.6:Math.min(17,7+Math.max(0,Math.abs(p.climb-crest)-9)*.26)
    const aim=ridgePoint(g,p.climb+(phase===2?-1:1)*clamp(p.v*.63,5,17),phase===0&&p.climb>crest-28?-4.5:0)
    const diff=angle(Math.atan2(wrap(aim.x-p.x),-wrap(aim.z-p.z))-p.azimuth)
    const height=p.altitude
    game.step(1/120,{throttle:clamp(.19+(target-p.v)*.17,0,.7),brake:clamp((p.v-target-.04)*.18,0,.54),steer:phase===1?1:clamp(diff*3.1,-.97,.97)})
    run.tick(game)
    assert(Math.abs(p.altitude-height)<.05)
    if(p.ridge){
      if(!entered)assert(p.v>5)
      entered=true
      assert(validLocation(p))
    }else if(entered)break
  }
  assert.equal(phase,2)
  assert.deepEqual(cards.map(r=>[r.direction,r.valid]),[[-1,true],[1,true]])
  for(const r of cards)assert(r.time>130000&&r.time<185000)
  assert.equal(p.ridge,0)
  assert(p.v>10&&p.s>5000)
  assert.equal(game.hits,0)
  assert.equal(game.warps,warps)
})

test('Entrance clearance, safe regroup, compact mountain replays and route validation',()=>{
  const game=new City(123),tape=new ReplayTape()
  for(const g of climbs){
    assert(!sites.some(o=>Math.abs(g.x-o.x)<6.5&&Math.abs(g.z+g.dir*43-o.z)<47))
    game.travel(g.id,0,ridgePoint(g,crest-.05))
    const pose=introduction(7,game)
    assert(cityAdmission(pose,7))
    const invalid=pose.car.slice()
    invalid[invalid.length-1]=12000
    assert(!cityAdmission({...pose,car:invalid},7))
    assert(!cityAdmission({...pose,car:[...pose.car,0]},7))
    const dest=rendezvous(game.player)
    assert(validLocation(dest))
    assert(sameRoad(dest,game.player))
    assert(Math.abs(game.player.climb-dest.climb)>6)
    assert(!sameRoad(dest,{ridge:0}))
    const old=game.warps
    assert(!game.travel(g.id,0,{...dest,altitude:-10}))
    assert.equal(game.warps,old)
    for(let i=0;i<18;i++)tape.tick(game,{})
    const frame=tape.read(tape.duration).player
    assert.equal(frame.ridge,g.pose)
    assert(Math.abs(frame.climb-game.player.climb)<.01)
    assert(tape.bytes<2*1024*1024)
  }
})

test('The secret return bay is one-way, leaves the turnaround open and never credits the descent',()=>{
  const game=new City(1),discoveries=new Exploration()
  let raw=''
  const store={getItem:()=>raw,setItem:(key,value)=>{raw=value}}
  discoveries.load(store,['ridge1','glass'])
  assert(discoveries.passes.has('ridge1'))
  assert(discoveries.places.size)
  for(const g of climbs){
    game.travel(g.id,0,ridgePoint(g,entryGate.d-1,entryGate.side))
    game.player.mz=31*g.dir
    for(let i=0;i<8;i++)game.step(1/120)
    assert(game.portalStart&&game.player.climb>crest&&game.player.mz*g.dir<0)
    assert(validLocation(game.player))
    const downhill=ridgePoint(g,approach+3)
    downhill.azimuth=angle(downhill.azimuth+Math.PI)
    game.travel(g.id,0,downhill)
    const before=game.warps
    game.player.mz=-34*g.dir
    for(let i=0;i<640&&game.player.ridge;i++)game.step(1/120)
    assert.equal(game.player.ridge,0)
    assert.equal(game.warps,before)
    assert.equal(game.returnAt,-1)
    game.travel(g.id,0,ridgePoint(g,returnGate.d-1,returnGate.side))
    assert(!discoveries.visit(game))
    game.climbing=game.summit=true
    discoveries.visit(game)
    const p=game.player,n=game.warps,s=p.s
    p.mz=49*g.dir
    for(let i=0;i<8;i++)game.step(1/120)
    assert.equal(game.warps,n+1)
    assert(validLocation(p)&&p.climb>20&&p.climb<52)
    assert(!game.climbing&&!game.summit&&!p.airborne&&p.s-s<4)
    assert(p.mz*g.dir<0&&p.v<=24.1)
    for(let i=0;i<320;i++)game.step(1/120)
    assert.equal(p.ridge,0)
    assert.equal(game.warps,n+1)
    game.travel(g.id,0,ridgePoint(g,returnGate.d-1))
    p.mz=49*g.dir
    for(let i=0;i<8;i++)game.step(1/120)
    assert(p.climb>returnGate.d)
  }
  assert.equal(new Exploration().load(store,[]).passes.size,climbs.length)
})


test('all connected signs, clues, replay links and physical entries share stable identities',async()=>{
  const {passes}=await import('../src/touge-track.js')
  const {gateTile}=await import('../src/city/climbs.js')
  const {trailAt}=await import('../src/city/trails.js')
  const {linkToRide,parseRide}=await import('../src/replay/route.js')
  const {passSignRows,passSignKind}=await import('../src/city/ridge-art.js')
  assert.equal(climbs.length,17)
  assert.equal(climbs.length,passes.length)
  assert.equal(passSignRows,Math.max(...climbs.map(g=>g.index))+1)
  assert.equal(new Set(climbs.map(g=>g.id)).size,climbs.length)
  for(const g of climbs){
    assert.equal(g.name,passes[g.index][0])
    assert.equal(g.number,String(g.index+1).padStart(2,'0'))
    assert(g.clue&&!g.clue.includes(g.name))
    assert(![32,33].includes(passSignKind+g.index))
    assert.equal(gateTile(g.x,g.z+45*g.dir),g)
    if(g.index>=8)for(let d=-15;d<=100;d+=3)assert.equal(trailAt(g.x,g.z+g.dir*d,8),null,'No cross-country trail may be swallowed by '+g.name)
    const link=linkToRide({city:true,lastStop:g.id},'https://example.test/highway/')
    assert.deepEqual(parseRide(new URL(link).hash),{id:'city',spot:g.id})
  }
  assert.equal(parseRide('#ride/city/ridge99'),null)
})

test('old 8/8 discoveries survive real entries into all new roads and sequential stale-tab writes',()=>{
  let raw=climbs.slice(0,8).map(g=>g.id).join('|')
  const store={getItem:()=>raw,setItem:(key,v)=>{assert.equal(key,'highway.city.explore1');raw=v}}
  const readers=climbs.slice(8).map(()=>new Exploration().load(store,[]))
  for(const [i,g] of climbs.slice(8).entries()){
    const exp=readers[i],game=new City(1)
    assert.equal(exp.passes.size,8)
    assert.equal(exp.routes,17)
    assert.equal(climbs.length,17)
    game.travel(g.id)
    assert.equal(exp.visit(game),undefined)
    let found
    for(let n=0;n<1500&&!found;n++){game.step(1/120,{throttle:.68});found=exp.visit(game)}
    assert.equal(found,g,'physical street-to-pass crossing: '+g.name)
    assert.equal(exp.visit(game),undefined)
  }
  assert.deepEqual([...new Exploration().load(store,[]).passes].sort(),climbs.map(g=>g.id).sort())
})
