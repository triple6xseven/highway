// Source witness for the actual manually expressible input recipes used
// by the host composition tests. No alternate physics or source edits.
// This does not replace the full receipt/state parity in verify-ride.sh.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const pin='2bb35b1ea71b80acae63d5effbf8e616adc08274',tree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
let revision=pin
try{git('cat-file','-e',pin+'^{commit}')}catch{revision='HEAD'}
assert.equal(git('rev-parse',revision+':src'),tree,'exact pinned src tree required')
const temp=await mkdtemp(join(tmpdir(),'grounded-frame-recipes-'))
try{
  const archive=join(temp,'oracle.tar')
  git('archive','--format=tar','-o',archive,revision,'src')
  execFileSync('tar',['-xf',archive,'-C',temp])
  await writeFile(join(temp,'package.json'),'{"type":"module"}')
  const load=path=>import(pathToFileURL(join(temp,'src',path)))
  const [{Drift},{startPass,activatePass,passCommand,stepPass},{setWeather},{TickClock,stepSeconds},{lineLock},{getSetup}]=await Promise.all([
    load('drift.js'),load('touge-run.js'),load('conditions.js'),load('physics/version.js'),load('physics/burnout.js'),load('physics/profiles.js')])
  const make=(id,preset)=>{
    const g=new Drift(668,id)
    assert(startPass(g,'practice',1,{index:0,preset}));setWeather(g,'clear')
    assert.deepEqual(g.setup,getSetup(id,null));assert.equal(g.handling,preset);assert.equal(g.surface.grip,1)
    return g
  }
  const c=(throttle=0,brake=0,steer=0,nitro=false)=>({throttle,brake,steer,handbrake:0,nitro})
  const step=(g,input)=>{if(activatePass(g,input)){g.step(stepSeconds,passCommand(g,input));stepPass(g)}}
  const grounded=g=>!g.player.airborne&&!g.player.reverseSpeed&&!g.player.tumbleRoll&&!g.player.tumblePitch
  const pose=g=>[g.time,g.pass.ticks,g.player.s,g.player.x,g.player.v,g.player.vx,g.player.yaw]
  let rates=0,varied=0
  for(const id of [1,31])for(const preset of ['sport','pro','noobies']){
    const base=make(id,preset)
    for(let i=0;i<120;i++){step(base,c(1));assert(grounded(base))}
    for(const hz of [30,60,90,144]){
      const g=make(id,preset),clock=new TickClock()
      let last=0
      for(let i=1;i<=hz;i++){
        const t=i/hz,due=clock.add(t-last);last=t
        assert(due>=0&&due<=60)
        for(let j=0;j<due;j++){step(g,c(1));assert(grounded(g))}
      }
      assert.deepEqual(pose(g),pose(base));assert.equal(g.pass.ticks,120);assert.equal(clock.ticks,120);rates++
    }
    const g=make(id,preset)
    for(let i=0;i<4;i++)step(g,c());assert.equal(g.pass.started,false);assert.equal(g.pass.ticks,0)
    for(const [n,input] of [[40,c(1)],[12,c(.5,0,-1)],[9,c(.5)],[9,c(.5,0,1)],[8,c(0,1)],[8,c(1,0,0,true)],[9,c()]]){
      for(let i=0;i<n;i++){step(g,input);assert(grounded(g))}
    }
    assert.equal(g.pass.ticks,95);assert(g.player.s>0);varied++
  }
  for(const [id,expected] of [[1,389],[31,508]]){
    const g=make(id,'sport');let first=0
    for(let i=1;i<=600;i++){
      step(g,i<=200?c(1):c(0,1))
      if(g.player.reverseSpeed>0){assert(g.player.s>0);first=i;break}
      assert(grounded(g))
    }
    assert.equal(first,expected,`actual source reverse attempt ${id}`)
  }
  const flight=make(31,'sport');let firstFlight=0
  for(let i=1;i<=400;i++){
    step(flight,c(1,0,0,true))
    if(flight.player.airborne){firstFlight=i;break}
    assert(grounded(flight))
  }
  assert.equal(firstFlight,321)
  const overlap=make(31,'sport');step(overlap,c(1))
  assert.equal(overlap.pass.ticks,1)
  assert.equal(lineLock(overlap.player,overlap.player.dynamics,overlap.surface,c(1,1)),1)
  assert.equal(rates,24);assert.equal(varied,6)
  console.log(`PASS pinned original frame recipes: ${rates} exact cross-rate trajectories, ${varied} varied grounded touch traces, reverse 389/508, takeoff 321, loaded line-lock 2`)
}finally{await rm(temp,{recursive:true,force:true})}
