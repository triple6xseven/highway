import test from 'node:test'
import assert from 'node:assert/strict'
import {ReplayTape} from '../src/replay/tape.js'
import {DriveRewind} from '../src/drive-rewind.js'
import {City} from '../src/city/drive.js'
import {Drift} from '../src/drift.js'
import {Race} from '../src/race.js'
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
