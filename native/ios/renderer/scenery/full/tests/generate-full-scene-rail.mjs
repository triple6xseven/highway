// Actual original grounded ZXC Sport rail trajectory, not renderer-supplied
// synthetic poses or a second solver. Archive the same pinned source tree.
import assert from 'node:assert/strict'
import {mkdtemp,rm,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const pin='2bb35b1ea71b80acae63d5effbf8e616adc08274',tree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url)),dir=await mkdtemp(join(tmpdir(),'full-scene-native-rail-'))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
try{
 assert.equal(process.argv.length,3,'explicit temporary output file')
 let rev=pin;try{git('cat-file','-e',rev+'^{commit}')}catch{rev='HEAD'}
 assert.equal(git('rev-parse',rev+':src'),tree)
 const archive=join(dir,'source.tar');git('archive','--format=tar','-o',archive,rev,'src');execFileSync('tar',['-xf',archive,'-C',dir]);await writeFile(join(dir,'package.json'),'{"type":"module"}')
 const load=p=>import(pathToFileURL(join(dir,'src',p)).href)
 const [{Drift},{startPass,activatePass,passCommand,stepPass},{setWeather},{stepSeconds},{tougeCourse,mountainSampler}]=await Promise.all([
  load('drift.js'),load('touge-run.js'),load('conditions.js'),load('physics/version.js'),load('touge-track.js')])
 const g=new Drift(668,31),course=tougeCourse(1,0),sampler=mountainSampler(0)
 assert(startPass(g,'practice',1,{index:0,preset:'sport'}));setWeather(g,'clear');assert.equal(stepSeconds,1/120)
 const clamp=(n,l,h)=>Math.max(l,Math.min(h,n)),poses=[]
 for(let n=0;n<960;n++){
  const p=g.player,steer=n<130?0:n<330?-.55:n<440?0:n<650?.65:0,target=n<700?14:7
  const cmd={steer,throttle:clamp(.12+.4*(target-p.v),0,1),brake:clamp(.3*(p.v-target-.2),0,.5),handbrake:0,nitro:false}
  assert(activatePass(g,cmd));g.step(stepSeconds,passCommand(g,cmd));stepPass(g)
  assert(!p.airborne&&!p.tumbleRoll&&!p.tumblePitch&&!p.reverseSpeed)
  const point=sampler.point(p.s,p.x,{}),roadHeading=course.heading(p.s),grade=course.grade(p.s),yaw=Math.atan2(Math.sin(roadHeading+p.yaw),Math.cos(roadHeading+p.yaw))
  poses.push({s:p.s,lateral:p.x,x:point.x,y:point.y,z:point.z,yaw,roadHeading,grade})
 }
 assert.equal(g.hits,3);assert.equal(g.pass.ticks,960);assert(Math.abs(g.player.s-71.92578902489221)<1e-10)
 await writeFile(process.argv[2],JSON.stringify({sourceRevision:pin,vehicleID:31,handling:'sport',poses}))
 console.log('PASS actual original grounded rail fixture: 960 ticks, 3 hits')
}finally{await rm(dir,{recursive:true,force:true})}
