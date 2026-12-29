// Diagnostic-only instrumentation on a pinned disposable original JS tree.
// No source state values are injected into the game.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'../../../../../')
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'})
assert.equal(git('rev-parse',pin+':src').trim(),tree)
assert.equal(process.version,'v24.24.0')
assert.equal(process.platform+' '+process.arch+' '+process.versions.v8,'linux x64 13.6.233.17-node.66')
const [destination]=process.argv.slice(2);assert(destination&&process.argv.length===3)
const work=await mkdtemp(join(tmpdir(),'x37-angular-js-'))
const load=n=>import(pathToFileURL(join(work,'src',n+'.js')).href)
const word=v=>new BigUint64Array(new Float64Array([v]).buffer)[0].toString(16).padStart(16,'0')
const entries=[]
let tick=0
globalThis.x37Probe=(phase,...values)=>{if(tick)entries.push([tick,phase,...values.map(word)].join('\t'))}
const instrument=async (name,edits)=>{
 const path=join(work,'src/physics',name+'.js')
 let src=await readFile(path,'utf8')
 for(const [old,add] of edits){
   assert.equal(src.split(old).length,2,'source anchor drift: '+old)
   src=src.replace(old,old+'\n'+add)
 }
 await writeFile(path,src)
}
try{
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').trim().split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(work,'src.tar'),pin,...paths)
 execFileSync('tar',['-xf',join(work,'src.tar'),'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
 await instrument('vehicle',[
   ['  loadAxles(p,d,setup,road,dt)','  globalThis.x37Probe("axles",u,w,d.yawRate,d.frontWheel,d.rearWheel,d.frontLoad,d.rearLoad,d.transfer,d.gradeForce,d.deflection,d.heaveRate)'],
   ['  d.yawRate+=moment/setup.inertia*dt','  globalThis.x37Probe("moment",a,b,c,s,frontY,d.ax,d.ay,moment,setup.inertia,yawRate,moment/setup.inertia*dt,d.yawRate)']
 ])
 await instrument('tires',[
   ['  const alpha=lateralWork?Math.atan2(v,scale):v','  globalThis.x37Probe(front?"F.input":"R.input",u,v,load,rest,skew,loadFactor,wheel,scale,spinning,alpha,d.frontLoad,d.rearLoad)'],
   ['      response=(alpha*stored>0?stored:0)*(1-k)+k*alpha','      globalThis.x37Probe(front?"F.flex":"R.flex",length,-dt*Math.max(11,Math.abs(u))/length,Math.exp(-dt*Math.max(11,Math.abs(u))/length),k,stored,alpha,response)'],
   ['  const side=lateralWork?-Math.sin(shape*Math.atan(stiffness*response)):-response','  globalThis.x37Probe(front?"F.lateral":"R.lateral",response,contact,limit,corner,stiffness,shape,stiffness*response,Math.atan(stiffness*response),side)'],
   ['  if (brake>0 && next*free<0) next=0','  globalThis.x37Probe(front?"F.force":"R.force",torque,brake,free,stopping,braked,demand,lateral,sideDemand,combined,share,fx,fy,next)']
 ])
 const [drive,conditions]=await Promise.all(['city/drive','conditions'].map(load))
 const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear')
 assert(g.travel('orbital',0,{x:-236,z:-60,azimuth:0}))
 for(let i=1;i<=240;i++){
   tick=i
   g.step(1/120,{throttle:.55,brake:0,steer:0,handbrake:0,nitro:false})
   globalThis.x37Probe('final',g.player.azimuth,g.player.dynamics.yawRate,g.player.mx,g.player.mz,g.player.s)
 }
 // Instrumented source must reproduce the original independent X36
 // checkpoint and source words; logging may not change the path.
 assert.equal(word(g.recovery.azimuth),'bc6eda6f3ae1e8ac')
 assert.equal(g.recovery.s,24.17562463427847)
 const data=entries.join('\n')+'\n'
 await writeFile(destination,data,{flag:'wx'})
 console.log('X37_JS_ANGULAR_TRACE',entries.length,createHash('sha256').update(data).digest('hex'))
}finally{delete globalThis.x37Probe;await rm(work,{recursive:true,force:true})}
