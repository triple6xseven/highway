import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {followRoad} from './pilot.js'

// node tests/bench-pass-crest-grade.mjs /path/to/old/checkout
// Real input-only pilot, full standalone descent and return. Time the 120 Hz
// Drift.step solver on its quantized commands, not pilot, replay I/O or frames.
assert(process.argv[2],'Supply a baseline checkout')
const roots=[pathToFileURL(resolve(process.argv[2])+'/'),new URL('../',import.meta.url)]
async function side(root){
  const load=file=>import(new URL('src/'+file+'.js',root))
  const {Drift}=await load('drift'),{selectPass}=await load('touge-track')
  const {startPass,activatePass,passCommand,stepPass,encodePass}=await load('touge-run')
  function create(index,direction,variant){
    selectPass(index)
    const game=new Drift(668,variant)
    assert(startPass(game,'attack',direction))
    assert(activatePass(game,{throttle:.6}))
    return game
  }
  return {create,passCommand,stepPass,encodePass}
}
const sides=await Promise.all(roots.map(side)),dt=1/120
const cases=[]
for(const index of [1,8,9])for(const direction of [1,-1]){
  const variant=index%4
  const games=sides.map(s=>s.create(index,direction,variant))
  const grades=[0,0]
  for(const [j,g] of games.entries()){
    const course=g.course
    g.course={...course,grade(s){grades[j]++;return course.grade(s)}}
  }
  const tape=[]
  let command
  while(!games[0].pass.finished){
    assert(tape.length<36000)
    if(tape.length%2===0)command=followRoad(games[0],games[0].course.curvature,19)
    for(const [j,g] of games.entries()){
      const c=sides[j].passCommand(g,command)
      if(!j)tape.push({...c})
      g.step(dt,c)
      sides[j].stepPass(g)
    }
    const [a,b]=games
    assert.deepEqual(a.player,b.player)
    assert.deepEqual(a.judge,b.judge)
    assert.equal(a.hits,b.hits)
    assert.equal(a.score,b.score)
    assert.equal(a.pass.finished,b.pass.finished)
  }
  const reference=sides[0].encodePass(games[0])
  assert(reference.length>0,'Expected a valid timed replay')
  assert.equal(sides[1].encodePass(games[1]),reference)
  cases.push({index,direction,variant,grades,tape})
}
const median=arr=>+arr.toSorted((a,b)=>a-b)[Math.floor(arr.length*.5)].toFixed(3)
for(const index of [1,8,9]){
  const routes=cases.filter(x=>x.index===index)
  const ms=[[],[]]
  for(let n=0;n<19;n++)for(const j of n%2?[1,0]:[0,1]){
    let elapsed=0
    for(const r of routes){
      const g=sides[j].create(index,r.direction,r.variant)
      const t=performance.now()
      for(const cmd of r.tape)g.step(dt,cmd)
      elapsed+=performance.now()-t
      assert(g.player.s>=g.course.length)
    }
    if(n>=4)ms[j].push(elapsed)
  }
  console.log(JSON.stringify({index,ticks:routes.reduce((n,r)=>n+r.tape.length,0),
    gradeCalls:[0,1].map(j=>routes.reduce((n,r)=>n+r.grades[j],0)),
    pairedRuns:ms[0].length,medianSolverMs:ms.map(median)}))
}
