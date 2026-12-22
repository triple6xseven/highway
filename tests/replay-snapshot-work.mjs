import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {performance} from 'node:perf_hooks'
import {ReplayTape} from '../src/replay/tape.js'

// node tests/replay-snapshot-work.mjs /path/to/baseline
// Measure snapshot decoding only. Both versions use identical local fixtures.
const base=process.argv[2]
const Old=base?(await import(pathToFileURL(resolve(base,'src/replay/tape.js')))).ReplayTape:null
const carFields=(p,i,n,city)=>{
  const phase=n*.11+i
  p.s=n*.3
  p.x=city?1079.7-((n+17*i)%101)*.1:Math.sin(phase)*5
  p.z=Math.cos(phase)*19
  if(city&&(n+i)%101===0)p.x=-1079.9
  for(const name of ['azimuth','yaw','heading','slip','bank'])p[name]=((n+i)%2?-1:1)*(3.1-i*.03)
  p.altitude=Math.sin(phase)+30
  p.roll=Math.sin(phase+.2)
  p.vx=Math.cos(phase+.6)*12
  p.v=p.vx+14
  p.gear=n%6+1
  p.reverse=n%7===1
  p.airborne=n%13===1
  p.alive=n%121!==0
  p.ridge=city&&n%300>120?1+i:0
  p.climb=p.ridge?700+n:0
  p.dynamics=n%89===0?null:{wheelAngle:p.roll,frontWheel:p.v,rearWheel:p.v-1,
    yawRate:p.slip,rpm:1000+100*n,ax:p.vx,ay:p.roll}
}
function recorded(Tape,city,seats,flow=false){
  const game={city,player:{variant:0},traffic:[],ramps:[],bots:[],time:0}
  const friends=Array.from({length:seats-1},(_,i)=>({nick:'Driver '+i,variant:0}))
  const rivals=friends.map(friend=>({friend,remote:{},previous:true,lastReceived:Number.MAX_SAFE_INTEGER}))
  if(rivals.length)game.match={...rivals[0],extras:rivals.slice(1)}
  if(flow){
    game.traffic=Array.from({length:48},(_,i)=>({id:i,lane:i%4}))
    game.ramps=Array.from({length:6},(_,i)=>({s:i*9,x:i*.5,length:6,height:2+i*.1}))
  }
  const tape=new Tape()
  for(let n=0;n<4320;n++){
    game.time=n/120
    game.warps=Math.floor(n/1176)
    carFields(game.player,0,n,city)
    for(const [i,d] of rivals.entries())carFields(d.remote,i+1,n,city)
    for(const [i,c] of game.traffic.entries()){
      c.s=game.player.s+8*i
      c.x=Math.sin(i+n*.02)*9
      c.yaw=c.x*.02
    }
    tape.tick(game,{steer:Math.sin(n*.001),throttle:1},.4)
  }
  return tape
}
function snapshot(s){
  // The earlier film had no full-roll field: non-tumbling samples are
  // semantically upright even if that field was absent from its render pose.
  const body=p=>({...p,tumbleRoll:p.tumbleRoll??0,tumblePitch:p.tumblePitch??0})
  const peer=(s.match??s.ghost)?.drivers.map(({friend,remote,away,gap})=>({friend,remote:body(remote),away,gap}))
  return {player:body(s.player),peer,bots:s.bots.map(body),anchor:s.anchor,time:s.time,weather:s.weather,
    controls:s.controls,ramps:s.ramps,traffic:s.traffic,warps:s.warps,lastStop:s.lastStop}
}
// The older recorder interleaved all 72 traffic slots in every mode. Compare
// the same logical cells byte-for-byte, independent of the physical layout.
function packed(tape){
  if(tape.stride===undefined)return new Uint8Array(tape.data.buffer)
  const slots=tape.stations.length,traffic=72*8,ramp=9*5,core=26+4*55
  const dense=new Float32Array(slots*(core+traffic+ramp))
  const row=core+traffic+ramp
  for(let i=0;i<slots;i++){
    const from=i*tape.stride,to=i*row
    if(tape.riderData){
      const carStart=26+55
      dense.set(tape.data.subarray(from,from+carStart),to)
      tape.riderData.forEach((lane,n)=>dense.set(lane.subarray(i*55,(i+1)*55),to+carStart+n*55))
      dense.set(tape.data.subarray(from+carStart,from+(tape.rampStart??tape.stride)),to+core)
      tape.flowBanks.forEach((bank,n)=>dense.set(bank.subarray(i*64,(i+1)*64),to+core+n*64))
    }else{
      dense.set(tape.data.subarray(from,from+tape.rampStart),to)
      if(tape.flowData)dense.set(tape.flowData.subarray(i*traffic,(i+1)*traffic),to+core)
    }
    if(tape.rampData)dense.set(tape.rampData.subarray(i*ramp,(i+1)*ramp),to+core+traffic)
    else if(tape.rampStart!==undefined)dense.set(tape.data.subarray(from+tape.rampStart,from+tape.stride),to+core+traffic)
  }
  return new Uint8Array(dense.buffer)
}
const oldAndNew=(a,b,t,cut)=>assert.deepEqual(snapshot(a.read(t,cut)),snapshot(b.read(t,cut)))
const times=Float64Array.from({length:30000},(_,i)=>(i/60)%30)
function measure(tape,bouts=30000){
  let check=0
  const start=performance.now()
  for(let i=0;i<bouts;i++){
    const s=tape.read(times[i])
    check+=s.player.x+(s.match?.remote?.v??0)
  }
  return [performance.now()-start,check]
}
for(const [name,city,seats,flow] of [
  ['City four drivers',true,4,false],['City solo',true,1,false],['Standalone with traffic',false,1,true]
]){
  const candidate=recorded(ReplayTape,city,seats,flow)
  const baseline=Old&&recorded(Old,city,seats,flow)
  if(baseline){
    // V7 packs reverse+airborne in one word and reuses the saved slot for
    // body roll. Compare every decoded field across that schema change;
    // only equal schemas have meaningful byte-for-byte lane parity.
    if(candidate.report().version===baseline.report().version)assert.deepEqual(packed(candidate),packed(baseline))
    assert.deepEqual(new Uint8Array(candidate.stations.buffer),new Uint8Array(baseline.stations.buffer))
    assert.deepEqual(candidate.marks(),baseline.marks())
    // Timed, fractional, backwards and camera cuts through the ring.
    for(let i=0;i<6000;i++){
      const t=i<3600?i/120:(i*17%3600)/120
      oldAndNew(candidate,baseline,t,i%241===0)
    }
  }
  for(const tape of [candidate,baseline])if(tape){
    for(let n=0;n<3;n++)measure(tape,6000)
  }
  const samples={candidate:[],baseline:[]}
  for(let n=0;n<7;n++){
    let checks=[]
    for(const [key,tape] of n%2?[['baseline',baseline],['candidate',candidate]]:[['candidate',candidate],['baseline',baseline]]){
      if(!tape)continue
      const [elapsed,check]=measure(tape)
      samples[key].push(elapsed)
      checks.push(check)
    }
    if(baseline)assert.equal(checks[0],checks[1])
  }
  const med=list=>list.length?+(list.sort((a,b)=>a-b)[list.length>>1]).toFixed(2):null
  console.log(JSON.stringify({name,framesPerTrial:30000,parityFrames:baseline?6000:0,
    baselineMs:med(samples.baseline),candidateMs:med(samples.candidate),drivers:seats}))
}
