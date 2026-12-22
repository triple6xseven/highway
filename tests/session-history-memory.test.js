import test from 'node:test'
import assert from 'node:assert/strict'
import {ReplayTape} from '../src/replay/tape.js'
import {DriveRewind} from '../src/drive-rewind.js'
import {City} from '../src/city/drive.js'
import {Drift} from '../src/drift.js'
import {Race} from '../src/race.js'
import {Arcade} from '../src/arcade.js'
import {startPass} from '../src/touge-run.js'

const tick=(t,g,count=6)=>{for(let i=0;i<count;i++)t.tick(g,{})}

test('30-second City and Downhill tapes do not reserve an unused highway traffic window',()=>{
  const hill=new Drift(312)
  assert.ok(startPass(hill,'practice',1))
  for(const game of [new City(41),hill]){
    const tape=new ReplayTape()
    tick(tape,game,3700)
    assert.equal(tape.duration,30)
    assert.ok(tape.bytes>0&&tape.bytes<1024*1024)
    assert.equal(tape.read(tape.duration).player.s,game.player.s)
    tape.clear()
    tape.clear() // also safe if both Home and pagehide retire a drive
    assert.equal(tape.read(0),null)
    assert.equal(tape.bytes,0)
    assert.equal(tape.owner,null)
    assert.deepEqual(tape.drivers,[])
  }
})

test('a late rear-only first sample preserves traffic and the last empty sample across ring wrap',()=>{
  const race=new Race(41),tape=new ReplayTape()
  race.traffic=[];race.rearTraffic=[{id:73,s:8,x:2,yaw:.25,lane:1}]
  tick(tape,race,3600)
  const sparse=tape.bytes
  assert.ok(sparse<1024*1024)
  race.lookBack=true
  tick(tape,race)
  assert.equal(tape.read(29.95).traffic.length,0)
  assert.equal(tape.read(30).traffic[0].id,73)
  race.rearTraffic[0].s=12
  tick(tape,race)
  assert.ok(Math.abs(tape.read(29.975).traffic[0].s-10)<.001)
  assert.ok(tape.bytes>sparse&&tape.bytes<2*1024*1024)
  race.lookBack=false
  tick(tape,race)
  assert.equal(tape.read(30).traffic.length,0)
  tape.clear()
  tick(tape,race)
  assert.equal(tape.bytes,sparse,'new ride must not purchase a traffic window for the departed one')
})

test('retiring a rewind drops the old ride, match and backing ring; same-ride cuts reuse it',()=>{
  const g=new City(1),w=new DriveRewind()
  g.match={city:true,seat:0,drivers:[]}
  w.record(g)
  assert.equal(w.owner,g)
  assert.equal(w.match,g.match)
  const data=w.data
  assert.ok(data.byteLength>90000)
  g.warps++
  w.record(g)
  assert.equal(w.data,data)
  w.release();w.release()
  assert.equal(w.owner,null)
  assert.equal(w.match,null)
  assert.equal(w.data,null)
  assert.equal(w.begin(g),false)
  for(let i=0;i<20;i++)w.record(g)
  assert.notEqual(w.data,data)
  assert.ok(w.begin(g))
})

test('solo history grows one independent rider ring when a peer first appears; wrap drops stale poses',()=>{
  const game=new City(41),tape=new ReplayTape()
  tick(tape,game,3606)
  const solo=tape.bytes,slots=601,carLane=slots*55*4
  const driver=i=>({previous:true,lastReceived:Infinity,remote:{...game.player,x:20*i},
    friend:{nick:'D'+i,variant:i}})
  assert.equal(tape.riderData.filter(Boolean).length,0)
  assert.ok(solo<600000)
  game.match={...driver(1),extras:[driver(2),driver(3)]}
  tick(tape,game)
  assert.equal(tape.bytes,solo+3*carLane)
  assert.equal(tape.read(29.95).match,null)
  assert.deepEqual(tape.read(30).match.drivers.map(d=>d.friend.nick),['D1','D2','D3'])
  game.match=null
  tick(tape,game,3606)
  assert.equal(tape.read(0).match,null)
  assert.equal(tape.read(30).match,null)
  tape.clear()
  assert.equal(tape.bytes,0)
})

test('ordinary traffic buys eight-car history banks on demand; late rear cars retain their lanes at capacity',()=>{
  const game=new Drift(13),tape=new ReplayTape(),slots=601,bank=slots*8*8*4
  tick(tape,game)
  const solo=tape.bytes
  const car=i=>({id:i,s:i+30,x:i*.1,yaw:i*.02,brake:i%2,lane:i%4})
  game.traffic=Array.from({length:8},(_,i)=>car(i))
  tick(tape,game)
  assert.equal(tape.bytes,solo+bank)
  game.lookBack=true
  game.rearTraffic=Array.from({length:64},(_,i)=>car(i+8))
  tick(tape,game)
  assert.equal(tape.bytes,solo+9*bank)
  assert.equal(tape.read(.075).traffic.length,8)
  const full=tape.read(.1).traffic
  assert.deepEqual(full.map(c=>c.id),Array.from({length:72},(_,i)=>i))
  assert.equal(full[71].lane,3)
  game.lookBack=false
  tick(tape,game,3606)
  assert.equal(tape.read(0).traffic.length,8)
})

test('empty samples do not buy a ramp ring; late moving truck ramps survive wrap and reuse',()=>{
  const hill=new Drift(312)
  assert.ok(startPass(hill,'practice',1))
  for(const game of [new City(41),hill]){
    const tape=new ReplayTape()
    tick(tape,game,3606)
    const empty=tape.bytes,slots=601
    const ramp={s:40,x:2,length:6,height:1.75,truck:true}
    game.ramps.push(ramp)
    tick(tape,game)
    assert.equal(tape.bytes,empty+slots*9*5*4)
    assert.deepEqual(tape.read(29.95).ramps,[])
    assert.deepEqual(tape.read(30).ramps,[ramp])
    ramp.s=44
    tick(tape,game)
    assert.equal(tape.read(29.975).ramps[0].s,42)
    ramp.s=100
    tick(tape,game)
    assert.equal(tape.read(29.975).ramps[0].s,44,'cut instead of interpolating unrelated ramps')
    game.ramps.length=0
    tick(tape,game,3606)
    assert.deepEqual(tape.read(0).ramps,[])
    assert.deepEqual(tape.read(30).ramps,[])
    tape.clear()
    tick(tape,game)
    assert.equal(tape.bytes,empty)
  }
})

test('Highway and Arcade reserve the ramp lane at ride entry even when between ramps',()=>{
  for(const game of [new Race(41),new Arcade(41)]){
    // Isolate ramp allocation from traffic banks appearing in the first tick.
    game.traffic=[];game.bots=[];game.ramps=[]
    const tape=new ReplayTape()
    tape.begin(game)
    const atEntry=tape.bytes,storage=tape.rampData
    assert.ok(storage instanceof Float32Array)
    const ramp={s:40,x:2,length:6,height:1.75,truck:false}
    game.ramps.push(ramp)
    tick(tape,game)
    assert.equal(tape.rampData,storage)
    assert.equal(tape.bytes,atEntry)
    assert.deepEqual(tape.read(0).ramps,[ramp])
  }
})
