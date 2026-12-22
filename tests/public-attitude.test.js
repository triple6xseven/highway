import test from 'node:test'
import assert from 'node:assert/strict'
import {PassRecorder,StreetRecorder} from '../src/leader-recorder.js'
import {readTape,readLocalPassTape,markLocalPassTape} from '../src/world-ghost.js'
import {taggedAttitude} from '../src/recorded-attitude.js'
import {leaderReplay} from '../src/replay/leader.js'
import {carAt} from '../src/city/record-identity.js'

const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
const d=(a,b)=>Math.abs(angle(a-b))
import {film,poses,row,physicalCityTitle} from './support/public-rotation-fixture.mjs'
import {City,floorAt} from '../src/city/drive.js'
import {elevation} from '../src/city/atlas.js'
test('both measured rotations survive the public Watch sampler, the inverted seam, bounded cuts and ordinary clip reuse',()=>{
  const rec=new PassRecorder(),duration=60000,bytes=film(duration,poses,PassRecorder,rec)
  assert(taggedAttitude(new DataView(bytes.buffer)))
  const trace=readTape(bytes.buffer,'descent2',3,row(duration)),watch=leaderReplay(trace)
  const out={}
  for(let t=1000;t<5000;t+=25){
    const p=watch.read(t*.001).player
    const a=poses(t)
    assert(d(p.tumblePitch+p.airPitch,a.tumblePitch+.06)<.01,'pitch '+t)
    assert(d(p.tumbleRoll+p.roll,a.tumbleRoll+.10)<.01,'roll '+t)
    assert(Math.abs(p.s-t*.04)<1e-8)
  }
  trace.sample(2600,out);assert(out.tumblePitch)
  const plain=film(duration,()=>({}),PassRecorder,rec)
  assert(!taggedAttitude(new DataView(plain.buffer)))
  readTape(plain.buffer,'descent2',3,row(duration)).sample(2200,out)
  assert.equal(out.tumblePitch,0);assert.equal(out.tumbleRoll,0)
  const bad=bytes.slice();bad[32+9]=2
  assert.equal(readTape(bad.buffer,'descent2',3,row(duration)),null)
  const local=bytes.slice();assert(markLocalPassTape(local,'descent2',3))
  const movie=readLocalPassTape(local.buffer,'descent2',3,row(duration))
  assert.equal(movie.sample(2670,{}).tumblePitch,trace.sample(2670,{}).tumblePitch)
})
test('compaction follows the retained knot, not the earliest original attitude slot',()=>{
  const duration=600000,start=427000
  const axes=t=>poses(t-start)
  const bytes=film(duration,axes),tape=readTape(bytes.buffer,'descent2',3,row(duration))
  assert(tape.step>=200)
  for(let ms=start+1200;ms<start+4800;ms+=tape.step){
    const p=tape.sample(ms,{}),a=axes(ms)
    assert(d(p.tumblePitch+p.airPitch,a.tumblePitch+.06)<.009)
    assert(d(p.tumbleRoll+p.roll,a.tumbleRoll+.1)<.009)
  }
})
test('a late street title uses its own wrapped ring window, and a new plain session cannot inherit optical flags',()=>{
  const h=new StreetRecorder(),g={time:0,warps:0,handling:'sport',player:{x:1,z:0,v:11,roll:.1,airPitch:0,
    altitude:1,azimuth:-.5,variant:1}}
  const p=g.player,ms=133000
  const lead={name:'Street',car:carAt(1),weather:'clear',handling:'sport',value:100}
  for(let t=0;t<=ms;t+=50){
    g.time=t*.001;Object.assign(p,poses(t-130000));h.tick(g)
  }
  const bytes=h.finish(g,'jump',100),trace=readTape(bytes.buffer,'jump',null,lead)
  assert(taggedAttitude(new DataView(bytes.buffer)))
  const got=trace.sample(9000,{})
  assert(d(got.tumbleRoll+got.roll,poses(ms-500-130000).tumbleRoll+.1)<.01)
  g.warps++;Object.assign(p,{tumbleRoll:0,tumblePitch:0})
  for(let j=0;j<=11000;j+=50){g.time=(ms+50+j)*.001;h.tick(g)}
  const plain=h.finish(g,'jump',100)
  assert(!taggedAttitude(new DataView(plain.buffer)))
})

test('Watch displays the roof of a car that actually overturned on a City obstacle',()=>{
  const {bytes,player:p,hits}=physicalCityTitle(City,floorAt,elevation,StreetRecorder)
  assert.equal(hits,1);assert(Math.abs(p.tumblePitch)>3.10)
  const trace=readTape(bytes.buffer,'jump',null,{name:'Street',value:1900,car:carAt(0),weather:'clear',handling:'sport'})
  assert(trace);const film=leaderReplay(trace)
  const end=film.read(trace.duration*.001).player
  assert(d(end.tumblePitch+end.airPitch,p.tumblePitch+p.airPitch)<.01)
  assert(d(end.tumbleRoll+end.roll,p.tumbleRoll+p.roll+p.bank)<.01)
})
