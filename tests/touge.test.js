import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Drift } from '../src/drift.js'
import { checkpoint } from '../src/checkpoint.js'
import { followRoad } from './pilot.js'
import { tougeCourse,tougeLength as L,tougeHeading,tougeGrade,tougeHeight,
  tougeVertical,tougeCurvature,routePoint,tougeKnots,mountainRibbon,passIndex,selectPass } from '../src/touge-track.js'
import { activatePass,startPass,passCommand,stepPass,encodePass,decodePass,verifyPass,tougeKey } from '../src/touge-run.js'
import { stepSeconds as dt } from '../src/physics/version.js'

const near=(a,b,tolerance=1e-6)=>assert(Math.abs(a-b)<tolerance,`${a} is not within ${tolerance} of ${b}`)
const out=()=>({set(x,y,z){Object.assign(this,{x,y,z});return this}})
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)

test('bearing span reuse remains exact across knot endpoints, wraps, seeks and interleaved routes',()=>{
  let seed=55221
  for(let id=0;tougeCourse(1,id);id++){
    const knots=tougeKnots(id),other=tougeCourse(1,(id+1)%8)
    const nearKnots=knots.flatMap(([k])=>[k-1e-8,k,k+1e-8])
    const seeks=Array.from({length:500},()=>(seed=(1664525*seed+1013904223)>>>0)/4294967296*L*19-L*9)
    for(const dir of [1,-1]){
      const course=tougeCourse(dir,id)
      for(const s of [...nearKnots,...nearKnots.toReversed(),...seeks,-1e9,1e9]){
        other.heading(-s) // another route may be sampled between any two rows
        const world=course.station(s),d=world-L*Math.floor(world/L)
        let i=0
        while(i+2<knots.length&&knots[i+1][0]<=d)i++
        const [start,a]=knots[i],[end,b]=knots[i+1],t=(d-start)/(end-start)
        // The banked deck needs C2 plan turns for continuous off-centre
        // contact acceleration. Keep the original cubic bytes on every other route.
        const yaw=id===14?a+(b-a)*(t*t*t*(10+t*(-15+6*t))):a+(b-a)*t*t*(3-2*t)
        assert.equal(course.heading(s),yaw+(dir===1?0:Math.PI))
      }
    }
  }
})

test('Analytic tangent, grade and curvature agree at every bend and both course seams',()=>{
  let maxK=0,maxSlope=0
  for(let i=-500;i<2800;i+=.25){
    for(const [sample,derivative] of [[tougeHeight,tougeGrade],[tougeGrade,tougeVertical],[tougeHeading,tougeCurvature]]){
      const eps=.0001
      near((sample(i+eps)-sample(i-eps))/(2*eps),derivative(i))
    }
    near(tougeHeading(i),tougeHeading(i+L))
    near(tougeHeight(i)-tougeHeight(i+L),139.2)
    maxK=Math.max(maxK,Math.abs(tougeCurvature(i)))
    maxSlope=Math.max(maxSlope,Math.abs(tougeGrade(i)))
  }
  assert(maxSlope>.09 && maxSlope<.10 && 1/maxK>28 && 1/maxK<30)
})
test('Switchbacks turn past 160 degrees without intersecting the road or the shoulders',()=>{
  assert(tougeHeading(270)-tougeHeading(396)>160*Math.PI/180)
  let min=Infinity
  const samples=[]
  for(let s=-100;s<L+200;s+=2){
    const p=routePoint(s,0,{})
    for(let i=0;i<samples.length-25;i++){
      const other=samples[i]
      min=Math.min(min,(p.x-other.x)**2+(p.z-other.z)**2)
    }
    samples.push(p)
  }
  assert(Math.sqrt(min)>45)
})
test('Baked route, physical road width and rendered ribbon agree at hairpins, over bridges and after thousands of passes',async()=>{
  const {instance}=await WebAssembly.instantiate(await readFile(new URL('../public/road.wasm',import.meta.url)))
  const w=instance.exports,n=w.columns(),rows=w.rows()
  const data=new Float32Array(w.memory.buffer,w.update(0,0),n*rows*5)
  const ribbon=mountainRibbon(data,n,rows)
  const initial=ribbon.vertices
  for(const direction of [1,-1]){
    const c=tougeCourse(direction)
    for(const s of [-1,0,279.7,360,600,905,1010,1185.5,1600,1880,2223,L-.002,L,1e8]){
      ribbon.update(s,c)
      assert.equal(ribbon.vertices,initial)
      assert(initial.every(Number.isFinite))
      const here=ribbon.at(0,0,out())
      near(Math.hypot(here.x,here.y,here.z),0)
      for(let j=0;j<rows;j+=4){
        const d=(j-16)*2
        const local=ribbon.at(d,c.halfWidth,out())
        const world=routePoint(c.station(s+d),direction*c.halfWidth,{})
        near(distance(local,here),distance(world,routePoint(c.station(s),0,{})),.002)
        const i=(j*n+n/2)*5
        near(local.x,initial[i],.001)
        near(local.y,initial[i+1],.001)
        near(local.z,initial[i+2],.001)
        near(distance(local,ribbon.at(d,-c.halfWidth,out())),2*c.halfWidth,.001)
      }
    }
  }
})

function drive(direction,variant,every=1,bump=false,ghost){
  const game=new Drift(668,variant)
  assert(startPass(game,'attack',direction,{preset:'pro'},ghost))
  assert(!activatePass(game,{steer:1}))
  assert(activatePass(game,{throttle:.6}))
  assert.equal(game.handling,'sport')
  assert.equal(game.surface.counterAssist,1)
  let command
  for(let tick=0;tick<24000&&!game.pass.finished;tick++){
    if(tick%every===0)command=followRoad(game,game.course.curvature,15)
    if(bump&&tick>350&&tick<480)command.steer=1
    game.step(dt,passCommand(game,command))
    stepPass(game)
    assert(Math.abs(game.player.x)<game.course.halfWidth)
    if(ghost)near(game.player.s,game.ghost.remote.s)
  }
  assert(game.pass.finished && game.pass.ticks<21000)
  assert.equal(game.pass.invalid,false)
  assert.equal(checkpoint(game),'')
  return game
}
test('Both directions, all five stock cars, zero contacts, reproducible input ghosts',()=>{
  for(const d of [1,-1])for(let car=0;car<5;car++){
    const game=drive(d,car)
    assert.equal(game.hits,0)
    const ghost=encodePass(game)
    assert(verifyPass(ghost,d))
    assert(!decodePass(ghost,-d))
    assert(ghost.length<132000)
  }
})
test('A direct rail impact records its penalty and the best run drives alongside the player',()=>{
  const touch=new Drift(668,0)
  startPass(touch,'practice',1)
  const p=touch.player
  Object.assign(p,{v:30,vx:6,yaw:.31,x:touch.course.halfWidth-1.35})
  assert(touch.guardrail())
  near(p.yaw,.31)
  assert(p.dynamics.yawRate<0 && p.v>26 && p.v<30)
  const energy=p.v**2+p.vx**2+touch.setup.inertia/touch.setup.mass*p.dynamics.yawRate**2
  assert(energy<30**2+6**2)
  const game=drive(1,0,1,true)
  assert.equal(game.hits,1)
  const json=encodePass(game)
  const t=decodePass(json,1)
  assert.equal(t.expectedHits,1)
  assert(verifyPass(json,1))
  assert.equal(drive(1,0,1,true,json).pass.lead,0)
  for(const bad of [{format:999},{direction:-1},{course:-1},{ruleset:'classic'},{profile:{variant:-1}},
    {ticks:33333333},{inputs:'[]'},{hits:0},{check:0}]){
    assert.equal(verifyPass(JSON.stringify({...JSON.parse(json),...bad}),1),false)
  }
  assert.notEqual(tougeKey('attack',1),tougeKey('slide',1))
  assert.notEqual(tougeKey('attack',1),tougeKey('attack',-1))
})
test('Free practice can stop, the grade affects forces and discontinuities disqualify an attack',()=>{
  const game=new Drift()
  assert(startPass(game,'practice',-1,{preset:'pro'}))
  assert.equal(game.handling,'pro')
  for(let i=0;i<90;i++)game.step(dt,{brake:1})
  assert.equal(game.player.v,0)
  assert(game.player.dynamics.gradeForce<0)
  assert.equal(encodePass(game),'')
  const trial=new Drift()
  assert(startPass(trial,'attack',1))
  activatePass(trial,{throttle:1})
  trial.player.s=2401
  trial.step(dt,{})
  stepPass(trial)
  assert(trial.pass.finished && trial.pass.invalid)
  assert.equal(encodePass(trial),'')
})

test('standalone split-buffer ribbon preserves indexed position and UV bytes on all eight routes',async()=>{
  const {instance}=await WebAssembly.instantiate(await readFile(new URL('../public/road.wasm',import.meta.url)))
  const w=instance.exports,n=w.columns(),rows=w.rows()
  const source=new Float32Array(w.memory.buffer,w.update(0,0),n*rows*5)
  const legacy=mountainRibbon(source,n,rows),split=mountainRibbon(source,n,rows,true)
  const position=new Float32Array(n*rows*3),uv=new Float32Array(n*rows*2)
  const staticUv=split.uv.slice(),activeBefore=passIndex,positionBuffer=split.vertices
  try{
    for(let i=0;i<8;i++){
      selectPass(i)
      for(const direction of [1,-1])for(const rear of [false,true])for(const s of [-1,0,73.4,668,1745,L-.002,L,1e8]){
        const course=tougeCourse(direction)
        legacy.update(s,course,rear)
        split.update(s,course,rear)
        for(let v=0;v<n*rows;v++){
          const a=v*5,b=v*3,c=v*2
          position[b]=legacy.vertices[a]
          position[b+1]=legacy.vertices[a+1]
          position[b+2]=legacy.vertices[a+2]
          uv[c]=legacy.vertices[a+3]
          uv[c+1]=legacy.vertices[a+4]
        }
        assert.equal(split.vertices,positionBuffer)
        assert(Buffer.from(split.vertices.buffer).equals(Buffer.from(position.buffer)))
        assert(Buffer.from(split.uv.buffer).equals(Buffer.from(uv.buffer)))
        const a=split.at(20,1,out()),b=legacy.at(20,1,out()); assert.deepEqual([a.x,a.y,a.z],[b.x,b.y,b.z])
      }
    }
  }finally{selectPass(activeBefore)}
  assert.deepEqual(split.uv,staticUv)
  assert.equal(split.vertices.byteLength,legacy.vertices.byteLength*3/5)
})
