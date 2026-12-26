// node tests/bench-city-solver-debt.mjs /path/to/previous/checkout
// Run both production simulators on identical inputs. Count work separately
// from paired timing; neither is a browser/GPU or physical-device FPS test.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
assert(process.argv[2],'Supply the baseline checkout')
const roots=[pathToFileURL(resolve(process.argv[2])+'/'),new URL('../',import.meta.url)]
async function runtime(root){
  const load=f=>import(new URL('src/'+f+'.js',root))
  const [{City},{ReplayTape},{setWeather},{solidsAt}]=await Promise.all(
    ['city/drive','replay/tape','conditions','city/blocks'].map(load))
  return {City,ReplayTape,setWeather,solidsAt}
}
const sides=await Promise.all(roots.map(runtime))
const {bodyWallCandidates}=await import('../src/city/walls.js')
const routes=[['roofs',0,'sport','clear'],['lyra',31,'pro','rain'],['orbital',2,'downhill','cycle'],
  ['glass',1,'adrenaline','mist'],['ridge4',12,'sport','rain'],['marble',0,'noobies','clear']]
const count=3600,dt=1/120
const commands=Array.from({length:count},(_,i)=>({throttle:i%700<550?1:.25,steer:i<1500?0:.45*Math.sin(i/90),
  brake:i%700>650?.65:0,handbrake:i%550>480?.7:0,nitro:i%1300>1220}))
function init(side,[name,id,preset,weather]){
  const game=new side.City(581,id,preset)
  assert(game.travel(name));side.setWeather(game,weather)
  return game
}
const exp=Math.exp,totals=[0,0],visits=[0,0]
let ticks=0,air=0,hits=0,landings=0
for(const route of routes){
  const games=sides.map(s=>init(s,route)),tapes=sides.map(s=>new s.ReplayTape())
  for(let i=0;i<count;i++){
    for(let j=0;j<2;j++){
      const g=games[j],p=g.player,c=commands[i]
      // Count the broad phase at the public sampled pose (the exact solver
      // itself samples the integrated pose during step), not a timing proxy.
      if(!p.ridge)visits[j]+=(j?bodyWallCandidates:sides[j].solidsAt)(p.x,p.z).length
      // Include a variable dt segment, plus fixed-step steering and roof flight.
      Math.exp=x=>{totals[j]++;return exp(x)}
      try{g.step(i%19===17?1/100:dt,c)}finally{Math.exp=exp}
      tapes[j].tick(g,c)
    }
    const [a,b]=games
    assert.deepEqual(b.player,a.player);assert.equal(b.hits,a.hits);assert.equal(b.score,a.score)
    assert.deepEqual({...b.line},{...a.line});assert.deepEqual(b.wheels.patches,a.wheels.patches)
    ticks++;if(a.player.airborne)air++
  }
  for(const key of ['data','stations','highlights'])assert.deepEqual(tapes[0][key],tapes[1][key])
  hits+=games[1].hits;landings+=games[1].player.landings
}
assert(air&&hits&&landings)
function batch(side){
  const games=routes.map(r=>init(side,r))
  const start=process.threadCpuUsage()
  for(let i=0;i<count;i++)for(const g of games)g.step(dt,commands[i])
  const t=process.threadCpuUsage(start);return (t.user+t.system)*.001
}
const ms=[[],[]]
for(let i=-5;i<19;i++)for(const j of i%2?[1,0]:[0,1]){
  const t=batch(sides[j]);if(i>=0)ms[j].push(t)
}
const q=(xs,t)=>+xs.toSorted((a,b)=>a-b)[Math.ceil(xs.length*t)-1].toFixed(2)
console.log(JSON.stringify({ticks,air,hits,landings,identicalReplays:routes.length,expCalls:totals,
  sampledWallCandidates:visits,pairedRuns:ms[0].length,medianCpuMs:ms.map(x=>q(x,.5)),
  p95CpuMs:ms.map(x=>q(x,.95)),faster:ms[0].filter((v,i)=>ms[1][i]<v).length}))
