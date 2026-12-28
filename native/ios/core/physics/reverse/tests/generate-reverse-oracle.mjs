// Execute the actual, unchanged standalone web game, not a second copy of the reverse equations.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp, writeFile, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const pin='2bb35b1ea71b80acae63d5effbf8e616adc08274', tree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const output=process.argv[2];assert(output&&process.argv.length===3)
let rev=pin
try {git('cat-file','-e',pin+'^{commit}')} catch {rev='HEAD'}
assert.equal(git('rev-parse',rev+':src'),tree,'Unqualified source tree')
const dir=await mkdtemp(join(tmpdir(),'ios-reverse-'))
try {
  const archive=join(dir,'src.tar')
  git('archive','-o',archive,rev,'src');execFileSync('tar',['-xf',archive,'-C',dir])
  await writeFile(join(dir,'package.json'),'{"type":"module"}')
  const load=(p)=>import(pathToFileURL(join(dir,'src',p)).href)
  const [{Drift},{startPass,activatePass,passCommand,stepPass},{setWeather},{stepSeconds,ruleset}]=await Promise.all([
    load('drift.js'),load('touge-run.js'),load('conditions.js'),load('physics/version.js')])
  const cmd=(steer=0,throttle=0,brake=0,handbrake=0)=>({steer,throttle,brake,handbrake,nitro:false})
  function run(name) {
    const g=new Drift(668,31);assert(startPass(g,'practice',1,{index:0,preset:'sport'}));setWeather(g,'clear')
    const rows=[];let entered=0,clipped=false,postClip=0,returned=false,residual=false,steered=false
    for(let i=0;i<4000;i++) {
      const p=g.player,d=p.dynamics
      // Steer only after backing actually starts. No artificial state restoration.
      const k=name==='straight'?0:name==='left'?-.8:name==='angled-clip'?(p.s<1?.3:0):.8
      const n=i<200?cmd(0,1)
        : name==='release' && entered>65?cmd(0,.8)
        : cmd(entered?k:0,0,1)
      if(clipped)postClip++
      const before=p.s
      assert(activatePass(g,n));g.step(stepSeconds,passCommand(g,n));stepPass(g)
      const backing=p.s<before
      if(backing){entered++;steered||=p.steer===k&&k!==0;residual||=n.throttle>0;clipped||=p.s===0}
      if(entered&&!backing&&n.throttle>0&&p.v>0)returned=true
      rows.push({command:n,backing,s:p.s,x:p.x,yaw:p.yaw,v:p.v,vx:p.vx,speed:p.reverseSpeed||Math.hypot(p.v,p.vx),
        hold:p.reverseHold||0,reverse:p.reverseSpeed||0,steer:p.steer,heading:p.heading,slip:p.slip,
        longitudinal:d.longitudinal,lateral:d.lateral,yawRate:d.yawRate,frontWheel:d.frontWheel,rearWheel:d.rearWheel,
        hits:g.hits,cooldown:g.cooldown,impact:p.impact,gear:p.gear,rpm:p.rpm,
        roll:p.roll,pitch:p.pitch,stationary:p.s===0,tick:g.pass.ticks})
      if((name==='release'&&returned&&p.v>1.5)||(name!=='release'&&postClip>=2))break
    }
    assert(entered>60);assert(name==='release'?(returned&&residual):clipped, JSON.stringify({name,entered,clipped,returned,residual,last:rows.at(-1)}))
    if(name!=='straight')assert(steered)
    if(name==='angled-clip'){
      const at=rows.findIndex(r=>r.backing&&r.stationary)
      assert(at>0)
      const prev=rows[at-1],last=rows[at]
      // Off either rail and far below the yaw cap, neither rail correction
      // nor a saturated angle can mask a missing sub-tick clip fraction.
      assert(Math.abs(last.x)<2 && last.hits===0 && Math.abs(last.yaw)>.01 && Math.abs(last.yaw)<.5)
      assert(prev.s>0 && prev.s<prev.reverse*stepSeconds*Math.cos(last.yaw))
    }
    return {name,rows}
  }
  const scenarios=['straight','left','right','release','angled-clip'].map(run)
  await writeFile(output,JSON.stringify({pin,ruleset,scenarios}))
  console.log('Pinned web reverse oracle:',scenarios.map(x=>x.name+':'+x.rows.length).join(', '))
} finally {await rm(dir,{recursive:true,force:true})}
