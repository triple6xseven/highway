import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {orbitalReferenceInput} from '../scripts/orbital-reference-input.js'

// node tests/bench-orbital-deck-profile.mjs /path/to/old/checkout
// One actual driver input stream feeds both simulations. Time the entire game
// step separately from the deck sampler; equality checks and the pilot are
// outside timers and V8 is warmed before the alternating measurements.
assert(process.argv[2],'Supply a baseline checkout')
const roots=[pathToFileURL(resolve(process.argv[2])+'/'),new URL('../',import.meta.url)]
async function side(root){
  const load=file=>import(new URL('src/'+file+'.js',root))
  const {Drift}=await load('drift'),{tougeCourse}=await load('touge-track')
  const {startPass,activatePass,stepPass}=await load('touge-run')
  const {PassRun}=await load('pass-run'),{PassRecorder}=await load('leader-recorder')
  function create(dir){
    const g=new Drift(668,1)
    assert(startPass(g,'practice',dir,{index:14,preset:'sport'}))
    return g
  }
  return {create,tougeCourse,activatePass,stepPass,PassRun,PassRecorder}
}
const sides=await Promise.all(roots.map(side))
const cases=[]
let ends=0
for(const dir of [1,-1])for(const drift of [false,true]){
  const games=sides.map(s=>s.create(dir)),pilot=orbitalReferenceInput(dir,drift)
  const results=[null,null],clips=[null,null],commands=[]
  const runs=sides.map((s,j)=>new s.PassRun((card,tape)=>{results[j]=card;clips[j]=tape},new s.PassRecorder()))
  for(const [j,g] of games.entries())runs[j].bind(g,14)
  while(!results[0]&&commands.length<16000){
    const cmd=pilot(games[0])
    commands.push(cmd)
    for(const [j,g] of games.entries()){
      if(!sides[j].activatePass(g,cmd))continue
      g.step(1/120,cmd)
      sides[j].stepPass(g)
      runs[j].tick(g)
    }
    assert.deepEqual(games[0].player,games[1].player)
    assert.deepEqual(games[0].judge,games[1].judge)
    assert.equal(runs[0].score,runs[1].score)
    assert.deepEqual(results[0],results[1])
  }
  assert(results[0]?.valid && clips[0]?.byteLength>0)
  assert.deepEqual(clips[0],clips[1])
  ends+=clips[0].byteLength
  cases.push({dir,drift,commands,result:results[0]})
}
// Moving stations + negative/looped world + off-axis lanes both ways,
// including multiple calls at the same station by physics, chassis and camera.
const rows=16000
const stations=Float64Array.from({length:rows},(_,i)=>(i-1000)*.3222)
const lanes=Float64Array.from({length:rows},(_,i)=>7.12*Math.sin(i/117))
const courses=sides.map(s=>[s.tougeCourse(1,14),s.tougeCourse(-1,14)])
const count=[]
for(const [j,cs] of courses.entries()){
  const sin=Math.sin,cos=Math.cos
  let ns=0,nc=0
  Math.sin=v=>{ns++;return sin(v)}
  Math.cos=v=>{nc++;return cos(v)}
  try{
    const out={}
    for(const c of cs)for(let i=0;i<rows;i++)c.surface(stations[i],lanes[i],out)
  }finally{Math.sin=sin;Math.cos=cos}
  count[j]={sin:ns,cos:nc}
}
assert.equal(count[1].sin*2,count[0].sin)
assert.equal(count[0].cos,count[1].cos)
const points=[{},{}]
for(let k=0;k<2;k++)for(let i=0;i<rows;i++){
  for(let j=0;j<2;j++)courses[j][k].surface(stations[i],lanes[i],points[j])
  assert.deepEqual(points[0],points[1])
}
const times=[[],[]],solvers=[[],[]]
let sum=0
for(let n=0;n<36;n++)for(const j of n%2?[1,0]:[0,1]){
  const o={}
  let t=performance.now()
  for(let r=0;r<4;r++)for(const c of courses[j])for(let i=0;i<rows;i++){
    c.surface(stations[i],lanes[i],o)
    sum+=o.y
  }
  const elapsed=performance.now()-t
  if(n>=7)times[j].push(elapsed)
  t=0
  for(const {commands,dir} of cases){
    const g=sides[j].create(dir),then=performance.now()
    for(const c of commands)g.step(1/120,c)
    t+=performance.now()-then
  }
  if(n>=7)solvers[j].push(t)
}
assert(Number.isFinite(sum))
const median=a=>a.toSorted((x,y)=>x-y)[a.length>>1]
const pairs=ms=>({median:ms.map(a=>+median(a).toFixed(3)),faster:ms[0].filter((v,i)=>ms[1][i]<v).length,paired:ms[0].length})
console.log(JSON.stringify({ticks:cases.reduce((n,r)=>n+r.commands.length,0),clipsBytes:ends,
  finishes:cases.map(({dir,drift,result:{time,drift:score}})=>({dir,drift,time,score})),
  stations:rows*2,trig:count,samplerMs:pairs(times),fullGameStepMs:pairs(solvers)},null,2))
