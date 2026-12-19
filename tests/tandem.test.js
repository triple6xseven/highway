import test from 'node:test'
import assert from 'node:assert/strict'
import { Tandem,Formation,packDrive,unpackDrive,tandemProtocol,tandemBuffer } from '../src/tandem.js'
import { Drift } from '../src/drift.js'
import { matchRules } from '../src/duel.js'
import { followRoad } from './pilot.js'

const empty={steer:0,brake:0,throttle:0,nitro:false,handbrake:0}
const basic={length:-3,hostLead:true,direction:1,challenge:false}
function duo(rules=basic,delay=0,variants=[1,1]){
  const cars=variants.map(n=>new Drift(34,n))
  const messages=[[],[]],matches=[],results=[0,0]
  let now=0,blocked=false
  for(let i=0;i<2;i++){
    const send=packet=>{
      if(blocked)return false
      assert(JSON.stringify(packet).length<1100)
      messages[1-i].push({packet,at:now+delay})
      return true
    }
    const m=new Tandem(34,matchRules(rules),i===0,{variant:variants[1-i]},0,send,()=>results[i]++)
    matches.push(m)
    m.setup(cars[i])
  }
  function frame(commands,durations=[2,2]){
    now+=1000/60
    for(let i=0;i<2;i++){
      const m=matches[i],car=cars[i]
      while(messages[i][0]?.at<=now){
        const {packet}=messages[i].shift()
        assert(m.receive(packet),JSON.stringify({packet,finished:m.finished,received:m.received,sent:m.sent,confirmed:m.confirmed}))
      }
      if(!durations[i])continue
      for(let n=0;n<durations[i];n++)m.advance(car,commands(car,m.local,i))
      m.update(car,durations[i]/120,now)
    }
  }
  return {cars,matches,frame,results,block:value=>{blocked=value}}
}

function sequence(car,tick) {
  const t=tick-268
  return t<0?{throttle:1}:t<50?{steer:.6,handbrake:1}:
    t<100?{steer:-.33,throttle:.4}:t<150?{steer:-.6,handbrake:1}:t<220?{steer:.33,throttle:.4}:empty
}
test('Open mountain resets reach both simulations and never move the other driver',()=>{
  const {cars,matches,frame}=duo({...basic,length:-4},30)
  const gas=()=>({throttle:.85})
  for(let i=0;i<90;i++)frame(gas)
  const s=cars[0].player.s
  assert.ok(s>3)
  assert.ok(matches[0].resetPass(false))
  for(let i=0;i<8;i++)frame(gas)
  assert.equal(matches[1].peer.warps,1)
  assert.ok(Math.abs(matches[1].peer.player.s-s)<.2)
  assert.ok(matches[0].resetPass(true))
  for(let i=0;i<9;i++)frame(gas)
  assert.equal(matches[1].peer.warps,2)
  assert.ok(cars[0].player.s<1&&matches[1].peer.player.s<1&&cars[1].player.s>s)
  assert.equal(duo({...basic,length:-4,challenge:true}).matches[0].resetPass(true),false)
  assert.equal(duo().matches[0].resetPass(true),false)
})

test('Packed tandem controls are bounded and reconstruct the exact packet at full range',()=>{
  let state=276
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<4096;i++){
    const raw={steer:rand()*2-1,throttle:rand(),brake:rand(),handbrake:rand(),nitro:rand()>.5}
    const bits=packDrive(raw),parsed=unpackDrive(bits,{})
    assert.equal(packDrive(parsed),bits)
    for(const key of ['steer','brake','handbrake','throttle'])assert(Math.abs(raw[key]-parsed[key])<.004)
    assert.equal(parsed.nitro,raw.nitro)
    assert(bits>=0&&bits<0x40000000)
  }
  assert.deepEqual(unpackDrive(packDrive({steer:NaN,brake:Infinity}),{}),empty)
})

test('Paired input simulations score the same transitions despite 30/60 Hz and 0–270 ms delays',()=>{
  let score
  for(const ms of [0,45,105,270]){
    const {matches,frame,cars}=duo(basic,ms)
    for(let i=0;i<350;i++)frame(sequence,[i%2?4:0,2])
    for(const m of matches){
      assert(m.team.score>200)
      assert.equal(m.team.transitions,1)
      assert.equal(m.team.score,score??=m.team.score)
      assert(m.team.duration>.6)
      assert(!m.finished)
    }
    assert.equal(cars[0].hits+cars[1].hits,0)
  }
})

test('A complete uphill challenge verifies the other vehicle and finishes once on each peer',()=>{
  const {frame,matches,results,cars}=duo({...basic,direction:-1,hostLead:false,challenge:true},82,[3,2])
  assert.equal(matches[1].lead,true)
  assert.equal(cars[1].player.s,8)
  const driver=car=>followRoad(car,car.course.curvature,15)
  for(let i=0;i<11500&&!matches.every(m=>m.finished);i++)frame(driver,[i%2?4:0,2])
  assert.deepEqual(results,[1,1])
  for(const [i,m] of matches.entries()){
    assert.equal(m.team.score,0)
    assert.equal(m.theirs.done,true)
    assert.equal(m.remoteDistance,cars[1-i].player.s)
    assert.equal(cars[i].hits,0)
    assert(m.mine.done&&m.finished)
    assert.equal(m.sent,m.local)
  }
})
test('Both drivers resolve a downhill duel from inputs, time and guardrail penalties',()=>{
  const {frame,matches,results,cars}=duo({length:-4},62,[1,3])
  assert.deepEqual(cars.map(c=>c.player.x),[-1.8,1.8])
  for(let i=0;i<12000&&!matches.every(m=>m.finished);i++)
    frame((car,n,j)=>followRoad(car,car.course.curvature,j?14:16))
  const [a,b]=matches.map(m=>m.result)
  assert.deepEqual(results,[1,1])
  assert(a.local.finished&&a.remote.finished)
  assert.deepEqual(a.local,b.remote)
  assert.deepEqual(b.local,a.remote)
  assert.equal(a.winner,0)
  assert.equal(b.winner,1)
})

test('Stationary peers, opposite slides, lane overlap, poor pace and contact cannot accumulate tandem points',()=>{
  const team=new Formation(false)
  const lead={impact:false,drifting:true,x:0,s:10,v:18,vx:0,heading:0,slip:.26,transition:-1}
  const chase={...lead,s:2}
  for(const change of [{v:0},{slip:-.26},{s:9},{v:13-1e-4},{impact:true},{drifting:false},{x:5},{s:-8}]){
    for(let t=0;t<240;t++)team.step(lead,{...chase,...change},t/120)
    assert.equal(team.score,0)
    assert.equal(team.duration,0)
  }
  for(let t=0;t<80;t++)team.step(lead,chase,t/120)
  assert(team.score>0)
  team.step(lead,{...chase,impact:true},1)
  assert.equal(team.chain,0)
})
test('Reject client scores, jumps, duplicate packets, malformed controls, bad acknowledgements and incompatible rooms',()=>{
  const m=duo().matches[0]
  const good={type:'tandem',version:tandemProtocol,id:34,from:0,ack:0,inputs:[packDrive({throttle:1})]}
  for(const bad of [{type:'state',car:{s:999}},{type:'result',winner:1},{id:1},{version:'old'},
    {inputs:[]},{inputs:[255]},{inputs:[.2]},{inputs:[0x40000000]},{inputs:[-1]},
    {inputs:Array(61).fill(0)},{ack:1},{from:6},{from:-1}]){
    assert.equal(m.receive({...good,...bad}),false)
  }
  assert(m.receive({...good,score:99999999999,done:true}))
  assert.equal(m.receive(good),false)
  assert.equal(m.team.score,0)
  assert.equal(m.theirs.done,false)
  assert.equal(m.received,1)
})

test('Buffer saturation stops before overwrite and both peers can recover after a stalled sender',()=>{
  const {frame,block,matches}=duo()
  block(true)
  for(let i=0;i<330;i++)frame(sequence)
  for(const m of matches){
    assert(m.waiting && m.local<tandemBuffer)
    assert.equal(m.sent,0)
    assert.equal(m.team.score,0)
  }
  block(false)
  for(let i=0;i<520;i++)frame(sequence)
  for(const m of matches){
    assert(!m.waiting)
    assert(m.consumed>840)
    assert(m.team.score>200)
    assert.equal(m.history.length,tandemBuffer)
  }
})
