import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {climbByIndex,crest,entryGate,approach} from '../src/city/climbs.js'
import {ridgePoint,validLocation,ridgeSurfaceAtPose} from '../src/city/ridge-road.js'
import {ridgeBank,ridgePitch} from '../src/city/ridge-surface.js'
import {angle,clamp,elevation,wrap} from '../src/city/atlas.js'
import {Exploration} from '../src/city/exploration.js'
import {streetGates} from '../src/city/street-descent-gates.js'
import {PassRun} from '../src/pass-run.js'
import {PassRecorder,cityPose} from '../src/leader-recorder.js'
import {readPose,snapshot,driver,moveCityDriver} from '../src/city/session.js'
import {readTape} from '../src/world-ghost.js'
import {setWeather} from '../src/conditions.js'
import {stepSeconds} from '../src/physics/version.js'

const index=14,gate=climbByIndex(index)
test('legacy blue-ring discovery unlocks exactly one physical Orbital City pass',()=>{
  const values=new Map([['highway.city.orbit1','1'],['highway.city.explore1','ridge7|ridge13']])
  const book=new Exploration().load({getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)},[])
  assert(book.passes.has('ridge14'))
  assert(book.passes.has('ridge7')&&book.passes.has('ridge13'))
  assert(!book.passes.has('orbital-descent'))
  assert(!streetGates.some(g=>g.id==='orbital-descent'))
  assert(values.has('highway.city.orbit1'),'retain the previous public discovery key')
})

test('normal street ingress, timed banked descent, ghost recording and physical City return',()=>{
  const game=new City(1,0,'sport'),p=game.player,book=new Exploration().load(null,[])
  const x=gate.x-entryGate.side*gate.dir,z=gate.z-3*gate.dir
  setWeather(game,'clear')
  assert(game.travel('glass',0,{x,z,altitude:elevation(x,z),azimuth:gate.dir>0?Math.PI:0}))
  const initialWarps=game.warps
  assert.equal(p.ridge,0)
  function enter(){
    for(let i=0;i<1400&&!game.portalStart;i++){
      game.step(stepSeconds,{throttle:.65})
      book.visit(game,false)
    }
    assert.equal(game.player,p)
    assert.equal(p.ridge,gate.pose)
    assert(game.portalStart&&p.climb>crest&&validLocation(p))
  }
  enter()
  assert.equal(game.warps,initialWarps+1,'only ordinary left-lens summit handoff may warp')
  assert(book.passes.has(gate.id))
  let receipt,film
  const run=new PassRun((r,b)=>{if(!receipt){receipt=r;film=b}},new PassRecorder())
  run.bind(game,index)
  let minBank=Infinity,maxBank=-Infinity,maxSlope=0
  for(let i=0;i<33000&&p.ridge;i++){
    const aim=ridgePoint(gate,p.climb-clamp(p.v*.63,4,16),0)
    const delta=p.climb<8?angle((gate.dir<0?Math.PI:0)-p.azimuth):
      angle(Math.atan2(wrap(aim.x-p.x),-wrap(aim.z-p.z))-p.azimuth)
    game.step(stepSeconds,{throttle:clamp(.19+(15-p.v)*.17,0,.7),brake:clamp((p.v-15.04)*.18,0,.54),steer:clamp(delta*3.1,-.97,.97)})
    run.tick(game)
    if(p.ridge){
      assert(validLocation(p))
      minBank=Math.min(minBank,p.bank);maxBank=Math.max(maxBank,p.bank)
      if(game.ground.banked)maxSlope=Math.max(maxSlope,Math.abs(game.ground.crossSlope))
    }
  }
  assert.equal(p.ridge,0,'wheels really reach the street, without replacing the City')
  assert.equal(game.warps,initialWarps+1)
  assert.equal(game.hits,0)
  assert(minBank<-.35&&maxBank>.35&&maxSlope>.44,'the chassis follows both physical opposing banks')
  assert(receipt?.valid&&receipt.index===index&&film,'the real timed pass records a valid finish')
  const tape=readTape(film.buffer,'ridgeDown2',index,{...receipt,weather:'clear',name:'test'},2)
  assert(tape,'native City film should decode under its distinct City board')
  let bankMin=Infinity,bankMax=-Infinity,major=0
  const sample={}
  for(let ms=0;ms<tape.duration;ms+=113){
    const q=cityPose(tape,ms,sample)
    assert(q?.ridge===gate.pose&&validLocation(q))
    if(q.banked){
      bankMin=Math.min(bankMin,q.bank);bankMax=Math.max(bankMax,q.bank)
      const plane=ridgeSurfaceAtPose(q,{})
      assert(Math.abs(q.altitude-plane.y-q.airY)<.025,'ghost height references its own banked lane, not centreline')
      if(Math.abs(q.bank)>.2){
        assert(Math.abs(q.bank+q.roll-tape.sample(ms,{}).roll)<1e-8,'do not count the recorded deck bank twice as body roll')
        major++
      }
    }
  }
  assert(bankMin<-.35&&bankMax>.35&&major>100)
  assert(game.travel('glass',0,{x,z,altitude:elevation(x,z),azimuth:gate.dir>0?Math.PI:0}))
  enter()
  assert.equal(book.passes.size,1,'re-entering the road cannot duplicate its discovery')
  console.log('native Orbital drive',JSON.stringify({elapsed:receipt.time,minBank,maxBank,maxSlope,bankMin,bankMax,major}))
})

test('a grounded banked City pose survives park, wire decoding, peer attitude and reversing heading',()=>{
  const game=new City(3,0,'sport'),p=game.player
  const road=ridgePoint(gate,crest-748,5)
  for(const direction of [1,-1]){
    const target={...road,azimuth:angle(road.azimuth+(direction===1?Math.PI:0))}
    assert(game.travel(gate.id,0,target))
    const contact=ridgeSurfaceAtPose(p,{})
    const pitch=ridgePitch(contact,p.azimuth),bank=ridgeBank(contact,p.azimuth)
    assert(Math.abs(p.bank-bank)<.00001&&Math.abs(bank)>.35)
    assert(Math.abs(p.grade-pitch)<.00001)
    assert(Math.abs(p.altitude-contact.y)<.00001)
    const decoded=readPose(snapshot(p))
    assert(decoded?.banked&&Math.abs(decoded.bank-bank)<.0002)
    const peer=driver({},1)
    Object.assign(peer.remote,decoded,{bank:0})
    peer.previous={car:decoded};peer.lastReceived=0
    moveCityDriver(peer,p,stepSeconds,0,1)
    assert(Math.abs(peer.remote.bank-decoded.bank)<.00001)
  }
  // Old City and summit fields stay in their published neutral frame.
  assert(game.travel('orbital'))
  assert.equal(p.bank,0)
  assert.equal(readPose(snapshot(p)).bank,0)
})
