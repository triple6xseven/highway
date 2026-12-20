import test from 'node:test'
import assert from 'node:assert/strict'
import orbitTrack from '../src/orbit-pass/track.js'
import {OrbitRun,groundHeight,obstaclePose,orbitStep,platformAt} from '../src/orbit-pass/engine.js'

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const lane=(x,speed,p)=>({
  steer:clamp(.65*(x-p.x)-.072*p.vx,-1,1),
  throttle:clamp(.16+.27*(speed-p.vs),0,1),
  brake:clamp(.18*(p.vs-speed-1.3),0,1)
})
// These are ordinary bounded controls from road position, not teleports,
// built-in driving assists, frame-perfect hazard timing or reset skips.
function target(s){
  if(s<130)return [0,30]
  if(s<167.7)return [4.1,25]
  if(s<262)return [0,30]
  if(s<304.5)return [6.49,28]
  if(s<374)return [1,30]
  if(s<411.8)return [-5.55,12]
  if(s<445)return [5.4,12]
  if(s<578)return [0,30]
  return [-5.62,30]
}
function pilot(p){
  const [x,speed]=target(p.s)
  return lane(x,speed,p)
}

const flat={
  width:14,finish:950,platforms:[{from:0,to:1000,y:0}],
  ramps:[],obstacles:[],checkpoints:[]
}
function until(game,done,command,fps=120,max=80){
  for(let n=0;n<max*fps&&game.status==='drive'&&!done(game.snapshot);n++)
    game.step(1/fps,command(game.snapshot))
  return game.snapshot
}

test('published Orbit Pass is finishable through all five physical ramp launches with three hearts',()=>{
  for(const fps of [30,60,120,144]){
    const game=new OrbitRun(orbitTrack),launches=[]
    game.start()
    let last=game.snapshot
    const result=until(game,()=>false,p=>{
      if(!last.airborne&&p.airborne)launches.push(p.s)
      last=p
      return pilot(p)
    },fps)
    assert.equal(result.status,'finished',JSON.stringify({fps,result}))
    assert.equal(result.hearts,3)
    assert.equal(result.hits,0)
    assert.equal(result.checkpoint,2)
    assert.equal(launches.length,orbitTrack.ramps.length)
    for(let i=0;i<launches.length;i++)
      assert(Math.abs(launches[i]-orbitTrack.ramps[i].to)<1.1,'launch must occur at the crest')
    assert(result.elapsed>24&&result.elapsed<34)
  }
})

test('binary keyboard or touch pedals can clear the authored pass without hitting a hazard',()=>{
  const game=new OrbitRun(orbitTrack)
  game.start()
  const finish=until(game,()=>false,p=>{
    const [x,speed]=target(p.s),dx=x-p.x-.125*p.vx
    return {steer:Math.abs(dx)<.15?0:Math.sign(dx),throttle:p.vs-speed<.02,brake:p.vs-speed>1.3}
  },30)
  assert.equal(finish.status,'finished')
  assert.equal(finish.hearts,3)
})

test('coasting at the start cannot finish; driving off a deck spends exactly three hearts',()=>{
  const game=new OrbitRun(orbitTrack)
  game.step(1,{throttle:1})
  assert.equal(game.snapshot.elapsed,0)
  assert(game.start())
  assert.equal(game.start(),false)
  for(let n=0;n<180;n++)game.step(1/60)
  assert.equal(game.snapshot.s,0)
  assert.equal(game.snapshot.hearts,3)
  assert.equal(game.snapshot.status,'drive')
  const seen=[]
  until(game,()=>false,p=>{
    if(seen.at(-1)!==p.hearts)seen.push(p.hearts)
    return {steer:1,throttle:1}
  })
  assert.deepEqual(seen,[3,2,1])
  assert.equal(game.status,'failed')
  assert.equal(game.snapshot.hearts,0)
  assert.equal(game.snapshot.hits,3)
  const ended=game.snapshot
  game.step(.25,{throttle:1,jump:true})
  assert.deepEqual(game.snapshot,ended)
  game.retry()
  assert.deepEqual(game.snapshot,new OrbitRun(orbitTrack).snapshot)
})

test('a fall past the open-world checkpoint retries from the exact last safe deck without rewinding time',()=>{
  const game=new OrbitRun(orbitTrack)
  game.start()
  const at=until(game,p=>p.checkpoint===1,pilot)
  assert.equal(at.checkpoint,1)
  const struck=until(game,p=>p.hits>0,()=>({steer:1,throttle:.4}))
  const marker=orbitTrack.checkpoints[0]
  assert.equal(struck.checkpoint,1)
  assert.equal(struck.hearts,2)
  assert.equal(struck.hits,1)
  assert.equal(struck.status,'drive')
  assert.equal(struck.s,marker.s)
  assert.equal(struck.x,marker.x)
  assert.equal(struck.y,groundHeight(orbitTrack,marker.s))
  assert.equal(struck.vs,0)
  assert(!struck.airborne&&struck.elapsed>at.elapsed)
})

test('time, states, and sweeper positions are invariant under normal render frame groupings',()=>{
  const sample=(fps)=>{
    const g=new OrbitRun(flat)
    g.start()
    for(let i=0;i<4*fps;i++)g.step(1/fps,{throttle:12,steer:.1})
    return g.snapshot
  }
  const baseline=sample(120)
  for(const fps of [30,60,75,144])assert.deepEqual(sample(fps),baseline)
  assert.equal(baseline.elapsed,4)
  const hazard={s:20,x:0,width:1,depth:2,height:1,axis:'x',period:2,phase:0,amplitude:2}
  assert.deepEqual(obstaclePose(flat,hazard,.5),{x:2,s:20,y:0})
  assert.deepEqual(obstaclePose(flat,hazard,1.5),{x:-2,s:20,y:0})
})

test('jump responds to a brief edge without auto-hopping when held; moving obstacles consume hearts',()=>{
  const game=new OrbitRun(flat)
  game.start()
  game.step(orbitStep*.32,{jump:true})
  game.step(orbitStep*.68,{jump:false})
  assert(game.snapshot.airborne,'a tap between physics ticks still jumps')
  const land=until(game,p=>!p.airborne,()=>({jump:true}))
  assert.equal(land.y,0)
  for(let i=0;i<120;i++)game.step(orbitStep,{jump:true})
  assert.equal(game.snapshot.airborne,false)
  game.step(orbitStep)
  game.step(orbitStep,{jump:true})
  assert(game.snapshot.airborne)

  const sweeper={s:22,x:0,width:2,depth:2,height:1.75,axis:'x',period:2.5,phase:.8,amplitude:.35}
  const obstacle=new OrbitRun({...flat,obstacles:[sweeper]})
  obstacle.start()
  const hit=until(obstacle,p=>p.hits>0,()=>({throttle:true}))
  assert.equal(hit.hits,1)
  assert.equal(hit.hearts,2)
  assert.equal(hit.s,0)
})
test('render and contact share ramp heights, but gap endpoints are not driveable deck',()=>{
  const t=orbitTrack,r=t.ramps[0],p=t.platforms[0]
  assert.equal(platformAt(t,r.to),null)
  assert.equal(groundHeight(t,r.to,p),p.y+r.rise)
  assert.equal(groundHeight(t,(r.from+r.to)/2),p.y+r.rise*.5)
  assert.equal(groundHeight(t,r.to+.1),null)
})
