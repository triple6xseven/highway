import test from 'node:test'
import assert from 'node:assert/strict'
import {orbitalReferenceInput} from '../scripts/orbital-reference-input.js'
import {boardKey} from '../bridge/leaderboard.js'
import {Drift} from '../src/drift.js'
import {setWeather} from '../src/conditions.js'
import {stepSeconds} from '../src/physics/version.js'
import {PassRun} from '../src/pass-run.js'
import {passSlide} from '../src/pass-slide.js'
import {passTable} from '../src/pass-standings.js'
import {PassRecorder} from '../src/leader-recorder.js'
import {ghostHeader,poseSize,readTape} from '../src/world-ghost.js'
import {activatePass,passCommand,startPass,stepPass} from '../src/touge-run.js'
import {tougeLength} from '../src/mountain-contract.js'

const index=14
const near=(a,b,tolerance)=>assert(Math.abs(a-b)<=tolerance, a+' vs '+b)
const nearAngle=(a,b,tol)=>near(Math.atan2(Math.sin(a-b),Math.cos(a-b)),0,tol)
const cm=(v,i)=>((v.getInt8(i)<<16)+v.getUint16(i+1))*.01
const clip=(v,k)=>Math.max(-k,Math.min(k,Math.round(v||0)))||0

// Compare the true post-step pose at every recorded knot, not a resampled
// spline or a line synthesized from an elapsed time and a drift total.
class AuditedRecorder extends PassRecorder{
  knots=[]
  write(g,run,station){
    const p=g.player
    this.knots[this.count]={station,elapsed:run.elapsed,actual:p.s,x:p.x,yaw:p.yaw,v:p.v,
      airY:p.airY,pitch:p.airPitch,roll:p.roll+(p.bank||0),
      steer:p.dynamics.wheelAngle??p.steer,brake:p.brake,nitro:p.nitro>.1}
    super.write(g,run,station)
  }
}
function drive(direction,drift,commands,replay){
  const g=new Drift(668,1),p=g.player
  assert(startPass(g,'practice',direction,{index,preset:'sport'}))
  setWeather(g,'clear')
  assert.deepEqual([p.x,p.s,p.v,g.warps??0],[0,0,0,0])
  assert(g.course.banked)
  const recorder=new AuditedRecorder(),pilot=orbitalReferenceInput(direction,drift)
  let result,bytes,clean=0,peakSlip=0,highest=0,maxBank=0
  const run=new PassRun((card,tape)=>{result=card;bytes=tape},recorder)
  run.bind(g,index)
  let ticks=0
  for(;ticks<16000&&!result;ticks++){
    if(!replay)commands.push(Object.freeze(pilot(g)))
    const cmd=commands[ticks]
    assert(cmd,'the original command trace must cover the real finish')
    if(!activatePass(g,cmd))continue
    g.step(stepSeconds,passCommand(g,cmd))
    stepPass(g)
    run.tick(g)
    if(!result){
      assert(run.score>=highest,'forward progress does not retract earned points')
      highest=run.score
    }
    clean+=Number(run.slideState===passSlide.clean)
    peakSlip=Math.max(peakSlip,Math.abs(p.slip))
    maxBank=Math.max(maxBank,Math.abs(p.bank))
  }
  assert(result?.valid&&bytes)
  assert.equal(g.hits,0)
  assert.equal(g.warps??0,0)
  assert.equal(ticks,commands.length,'the input-only replay finishes on the same tick')
  assert(maxBank>.39,'the actual banked deck influences the chassis')
  return {result,bytes,knots:recorder.knots,clean,highest,peakSlip,ticks}
}

function physicalTape(trace){
  const {bytes,result,knots}=trace,v=new DataView(bytes.buffer)
  const step=v.getUint16(16),count=(bytes.byteLength-ghostHeader)/poseSize
  assert.equal(step,50)
  assert.equal(v.getUint8(5),index)
  assert.equal(v.getUint32(8),result.time)
  assert.equal(v.getUint32(12),result.drift)
  assert.equal(count,1+Math.ceil(result.time/step))
  assert.equal(cm(v,ghostHeader),0)
  assert.equal(cm(v,bytes.byteLength-poseSize),tougeLength)
  let movingSteer=0,braking=0,last=-1
  for(let n=0;n<count;n++){
    const i=ghostHeader+n*poseSize,p=knots[n]
    const station=cm(v,i)
    assert(station>=last&&station-last<=4)
    last=station
    // First/last pylons are timing lines. Ordinary knots must come directly
    // from a game position and stay within a native half tick of sampling.
    if(n>0&&n<count-2){
      near(station,p.actual,.0051)
      near(p.elapsed,n*step,5)
    }
    near(station,p.station,.0051)
    near(cm(v,i+3),p.x,.0051)
    near(v.getUint16(i+10)*.01,p.v,.0051)
    near(v.getInt16(i+6)*.01,p.airY,.0051)
    nearAngle(v.getInt16(i+8)*Math.PI/32767,p.yaw,.000049)
    assert.equal(v.getInt8(i+12),clip(p.pitch*96,127))
    assert.equal(v.getInt8(i+13),clip(p.roll*96,127))
    assert.equal(v.getInt8(i+14),clip(p.steer*128,127))
    assert.equal(v.getUint8(i+15),(p.nitro?64:0)|clip(p.brake*63,63),'no hidden warp/cut')
    movingSteer+=Number(Math.abs(p.steer)>.015)
    braking+=Number(p.brake>.02)
  }
  assert(movingSteer>20)
  return braking
}

for(const direction of [1,-1])test('Orbital '+(direction===1?'downhill':'uphill')+
    ': distinct clean, input-driven pace and drift traces are byte-reproducible',()=>{
  const results=[]
  for(const drift of [false,true]){
    const commands=[]
    const first=drive(direction,drift,commands,false)
    const repeat=drive(direction,drift,Object.freeze(commands),true)
    assert.deepEqual(first,repeat)
    const {result,clean,highest,peakSlip,bytes}=first
    physicalTape(first)
    if(drift){
      assert(result.drift>250&&clean>60&&peakSlip>.46&&peakSlip<.8)
      assert(highest>250)
      assert(commands.some(c=>c.handbrake>.8),'real handbrake entries are in the effective replay')
    }else{
      assert.equal(result.drift,0)
      assert.equal(clean,0)
      assert(commands.every(c=>!c.handbrake))
    }
    const kind=passTable(direction),row={...result,name:'ReflexCore',weather:result.forecast}
    assert.equal(boardKey(new URL('https://example.test/records-v1/'+kind+'/clear/standard/'+index)),null)
    assert.equal(readTape(bytes.buffer,kind,index,row),null,'a local Orbital clip is not a Global record')
    results.push(result)
  }
  assert(results[0].time+5000<results[1].time,'pace and drift are different physical drives')
  console.log(results.map(({time,drift})=>({direction,time,drift})))
})
