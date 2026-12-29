// Test-only exact original SteeringPose and reduced Chase history witness
// over selected sealed original X24 source snapshots. Never native input,
// no render, music, or synthesized physical state.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url)),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
assert.equal(process.platform+' '+process.arch+' '+process.version+' '+process.versions.v8,'linux x64 v24.24.0 13.6.233.17-node.66')
const [file,out]=process.argv.slice(2),bytes=await readFile(file)
const hash=v=>createHash('sha256').update(v).digest('hex')
assert.equal(hash(bytes),'02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7')
const selected=['recover-orbital-stopped','recover-original-pass','recover-initial-twice'],tape=JSON.parse(bytes)
const dir=await mkdtemp(join(tmpdir(),'x32-warp-source-'))
try{
 const original=git('show',pin+':src/steering-pose.js')
 const view=git('show',pin+':src/city/view.js')
 assert(view.includes('const newRide=g!==last||g.warps!==warp')&&view.includes('const reset=newRide||effectiveView!==previousView')&&view.includes('rack.update(p,dt,reset,reduced,g.time,g.setup.radius)')&&view.includes('if(reset){yaw=direction;base=vertical}')&&view.includes('boom=reset?reach:Math.min(reach,T.MathUtils.damp(boom,reach,5.6,dt))'))
 await writeFile(join(dir,'steering.mjs'),original+'\n')
 const {SteeringPose}=await import(pathToFileURL(join(dir,'steering.mjs')).href)
 const smooth=(a,b,n)=>{const t=Math.max(0,Math.min(1,(n-a)/(b-a)));return t*t*(3-2*t)}
 const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
 function owner(){return {rack:new SteeringPose(),warp:null,yaw:0,base:0}}
 function sample(o,s,dt,sameLegacy=false){
  const p=s.pose,b=p.body,a=s.controls.assists,reset=o.warp===null||(!sameLegacy&&s.recoveryWarp!==o.warp),changed=o.warp!==null&&s.recoveryWarp!==o.warp
  const car={s:p.s,v:b.v,slip:p.slip,dynamics:{wheelAngle:a.wheelAngle,frontWheel:p.frontWheel,rearWheel:p.rearWheel}}
  o.rack.update(car,dt,reset,true,p.time,.35)
  const trail=Math.sin(p.slip)*smooth(.9,6.1,b.v)*(1-.52*smooth(1.38,2.7,Math.abs(p.slip)))
  const direction=b.azimuth-(p.reverse?0:trail*.44),vertical=b.altitude
  if(reset){o.yaw=direction;o.base=vertical}
  else {const error=angle(direction-o.yaw),rate=11.5+5*smooth(.06,.38,Math.abs(error));o.yaw=angle(o.yaw+error*-Math.expm1(-dt*rate));const f=1-Math.exp(-19*dt);o.base=(1-f)*o.base+f*vertical}
  o.warp=s.recoveryWarp
  return {reset,changed,words:[o.rack.angle,o.rack.frontSpin,o.rack.rearSpin,direction,o.yaw,o.base]}
 }
 const traces=[]
 let count=0,warps=0,numericalRed=0
 for(const name of selected){
  const t=tape.traces.find(x=>x.name===name);assert(t)
  const safe=owner(),legacy=owner(),rows=[]
  const capture=(phase,s,dt)=>{const a=sample(safe,s,dt),b=sample(legacy,s,dt,true);rows.push({phase,tick:s.ticks,warp:s.recoveryWarp,dt,safe:a,legacy:b});count++;if(a.changed){warps++;if(a.words.some((v,i)=>Math.abs(v-b.words[i])>1e-8))numericalRed++}}
  capture('initial',t.initial,0)
  for(const [i,row] of t.rows.entries()){
   for(const action of t.recoveries.filter(x=>x.tick===i))capture('recover',action.after,0)
   if((i+1)%2===0)capture('tick',row.expected,1/60)
  }
  traces.push({name,rows})
 }
 assert.equal(warps,4);assert(numericalRed>=2)
 const text=JSON.stringify({pin,tree,sourceTapeSHA256:hash(bytes),traces})
 await writeFile(resolve(out),text,{flag:'wx'})
 console.log('CITY_X32_ORIGINAL_WARP_WITNESS',JSON.stringify({count,warps,numericalRed,bytes:Buffer.byteLength(text),sha256:hash(text)}))
}finally{await rm(dir,{recursive:true,force:true})}
