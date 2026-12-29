import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Drift} from '../../../../../src/drift.js'
import {configureDrive} from '../../../../../src/physics/session.js'
import {scoreDrift,driftFeedback} from '../../../../../src/physics/drift-score.js'
import {startLesson,judgeLesson,activateLesson,lessonCue,lessons} from '../../../../../src/academy.js'
import {ruleset} from '../../../../../src/physics/version.js'
import {curvatureAt} from '../../../../../src/drift-track.js'
import {followRoad} from '../../../../../tests/pilot.js'
import {LightHeat,observeDriver} from '../../../../../src/city/light-heat.js'
import {lightStreets} from '../../../../../src/city/light-course.js'
import {elevation} from '../../../../../src/city/atlas.js'
const out=process.argv[2];mkdirSync(out,{recursive:true})
const dt=1/120
const pose=p=>({s:p.s,x:p.x,slip:p.slip,v:p.v,vx:p.vx,heading:p.heading,yaw:p.yaw,yawRate:p.dynamics.yawRate,rearSlip:p.dynamics.rearSlip,rearLoad:p.dynamics.rearLoad,longitudinal:p.dynamics.longitudinal,alive:p.alive,airborne:p.airborne,recovering:!!p.dynamics.recovering})
const state=g=>({...g.judge,...Object.fromEntries(['chain','comboTime','grace','entry','links','direction','multiplier','drifting','points','score','bestChain','switches'].map(k=>[k,g[k]]))})
const academy=l=>Object.fromEntries(['index','started','complete','failed','progress','held','peak','topSpeed','initiated','countered','right','linked','steer','throttle','brake','handbrake'].map(k=>[k,l[k]]))
const controls=input=>({steer:input.steer||0,throttle:input.throttle||0,brake:input.brake||0,handbrake:input.handbrake||0})
let tests=[],n=0,passed=0
function collect(id,index,run,preset='sport'){
 const g=new Drift(668,id); configureDrive(g,preset)
 if(index>=0)assert(startLesson(g,index))
 const initial=pose(g.player),rows=[]
 let previousHits=g.hits,priorReset=false,currentInput
 const reset=g.resetChain.bind(g),original=g.award.bind(g);g.resetChain=()=>{priorReset=true;reset()}
 g.award=(dt,rail=false,landing,angularProof=false)=>{
  const o={p:pose(g.player),time:g.time,dt,curvature:g.curvature,cooldown:g.cooldown,width:g.course?.halfWidth??8.4,
    corridor:g.course?.divided?Object.values(g.course.corridorBounds(g.player.s,g.player.x)).slice(0,2):null,
    rail:!!rail,angularProof,catchRules:g.surface?.version===ruleset,landing:landing?{s:landing.s,x:landing.x,v:landing.v,vx:landing.vx}:null,resetByContact:priorReset}
  original(dt,rail,landing,angularProof);priorReset=false
  rows.push({o,judge:state(g),feedback:driftFeedback(g)})
 }
 for(let i=0;i<run.length;i++){
  const input=currentInput=controls(run.input(g,i))
  if(g.lesson&&!activateLesson(g,input))continue
  g.step(dt,input)
  if(g.lesson){
   const o={p:pose(g.player),time:g.time,dt,entry:g.entry,grace:g.grace,curvature:g.curvature,hits:g.hits,direction:g.direction,links:g.links,switches:g.switches,drifting:g.drifting,rejoin:g.judge.rejoin,input,pace:null}
   judgeLesson(g,dt,input)
   if(g.lesson.pace){const p=g.lesson.pace.player;o.pace={s:p.s,x:p.x,slip:p.slip,v:p.v,drifting:g.lesson.pace.drifting}}
   Object.assign(rows.at(-1),{lesson:o,expected:academy(g.lesson),cue:lessonCue(g,false)})
   if(g.lesson.complete||g.lesson.failed)break
  }
  previousHits=g.hits
 }
 if(g.lesson?.complete)passed++
 tests.push({id,index,initial,rows});n+=rows.length
}
for(const index of [0,1,2,3,4,5,7])for(let car=0;car<5;car++)collect(car,index,{length:270,input:(g,i)=>{const flip=[3,4].includes(index)&&i>=100,dir=flip?-1:1,frame=flip?i-100:i;return frame<50?{steer:.6*dir,handbrake:1}:{steer:-.33*dir,throttle:.4}}})
collect(1,6,{length:13500,input:g=>followRoad(g,curvatureAt)})
for(let i=0;i<8;i++)collect(1,i,{length:272,input:(g,j)=>{if(j===270)g.player.x=9;return {brake:1}}})
for(const preset of ['sport','pro','noobies'])for(let car=0;car<5;car++)collect(car,-1,{length:400,input:(g,i)=>({steer:i<100?.6:i<200?-.6:i<300?.4:0,handbrake:i%100<48?1:0,throttle:i%100>=48?.4:0})},preset)
assert.equal(passed,36)
writeFileSync(out+'/drift.json',JSON.stringify({lessons,tests}))
const graph=lightStreets()
function random(seed){let s=seed>>>0;return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)}
function storm(seed,kind){
 const h=new LightHeat(1,random(seed),false),p=h.cars[0],grid={x:p.x,z:p.z},frames=[]
 const start={x:p.x,z:p.z}
 const state=()=>({elapsed:h.elapsed,ring:{x:h.ring.x,z:h.ring.z},radius:h.ring.radius,charge:p.charge,rank:p.rank,pickups:p.pickups,phase:h.phase,finish:h.finish?.id??null,cells:h.cells.map(q=>q.id),place:p.place,out:p.out||null,revision:h.revision,runner:{x:p.x,z:p.z}})
 const initial=state();let car={x:grid.x,z:grid.z},warp=11,lastRefills=0
 for(let i=0;i<5000&&h.phase!=='done';i++){
  if(kind==='fetch'){
   const q=h.finish??h.cells[0]
   if(q){const d=Math.hypot(car.x-q.x,car.z-q.z),k=Math.min(1,4.2/Math.max(1e-10,d));car={x:car.x+(q.x-car.x)*k,z:car.z+(q.z-car.z)*k}}
  }else if(kind==='storm'){
    car={x:Math.min(1040,car.x+4),z:car.z}
  }else if(kind==='warp'&&i===20)warp++
  const hasCar=kind!=='absent',airY=kind==='fetch'&&i<120?4.1:0
  const driver=hasCar?{point:car,warp,airY,ridge:false,prototype:false}:null
  const game={player:hasCar?{x:car.x,z:car.z,altitude:elevation(car.x,car.z)+airY,azimuth:0,ridge:false,prototype:false}:null,warps:warp}
  h.advance(1/30,p=>observeDriver(game,h,p,0))
  const refill=!p.place && p.pickups>lastRefills
  lastRefills=p.pickups
  frames.push({driver,readout:state(),refill})
 }
 return {seed,kind,initial,frames}
}
const storms=[storm(123,'fetch'),storm(123,'park'),storm(987,'storm'),storm(321,'warp'),storm(125,'absent')]
assert(storms[0].frames.at(-1).readout.out===null)
assert(storms[1].frames.at(-1).readout.out==='timeout')
assert(storms[2].frames.at(-1).readout.out==='storm')
assert(storms[3].frames.at(-1).readout.out==='left')
assert(storms[4].frames.at(-1).readout.out==='left')
writeFileSync(out+'/storm.json',JSON.stringify(storms))
console.log('SOLO_ORIGINAL_EVENT_TAPE_PASS driftTicks='+n+' lessonsComplete='+passed+' stormTicks='+storms.reduce((n,r)=>n+r.frames.length,0)+' sourceJunctions='+graph.length)
