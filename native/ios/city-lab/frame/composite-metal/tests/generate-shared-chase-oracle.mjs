// Actual pinned City physics/Chase/pose oracles plus original makeAtmosphere.
// This qualifies bounded clear-weather stock material; no live climate,
// camera frustum culling, sky, local lighting or substitute shader.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url)),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const [sessionPath,posePath,chasePath,output]=process.argv.slice(2);assert(sessionPath&&posePath&&chasePath&&output&&process.argv.length===6)
assert.equal(git('rev-parse',pin+':src'),tree)
const loadJSON=async p=>JSON.parse(await readFile(p,'utf8'))
const [session,poses,chase,manifest]=await Promise.all([sessionPath,posePath,chasePath,join(root,'native/ios/city-lab/frame/terrain/fixtures/TerrainManifest.json')].map(loadJSON))
assert.equal(session.sourceRevision,pin);assert.equal(session.sourceTree,tree);assert.equal(poses.pin,pin);assert.equal(poses.tree,tree);assert.equal(chase.pin,pin);assert.equal(chase.tree,tree)
assert.equal(manifest.sourceRevision,pin);assert.equal(manifest.sourceTree,tree)
const work=await mkdtemp(join(tmpdir(),'source-shared-chase-'))
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 git('archive','-o',join(work,'src.tar'),pin,...paths,'package.json');execFileSync('tar',['-xf',join(work,'src.tar'),'-C',work])
 const modules=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(modules,join(work,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(work,p)).href)
 const [T,air,grid]=await Promise.all(['node_modules/three/build/three.module.js','src/city/air.js','src/city/atlas.js'].map(load));assert.equal(T.REVISION,'187')
 const u={};for(const [key,value] of Object.entries({clock:17,tideTime:0,abyss:0,magic:0,submerged:0,storm:new T.Vector4(0,0,0,0),squall:new T.Vector4(0,0,0,0),groundTint:new T.Vector3(),horizonColor:new T.Vector3(),fullMirror:1,detail:0,lampOrigin:new T.Vector4(1000,1000,0,1),lampSpread:new T.Vector3(.6,7,0),carEye:new T.Vector3(),sonar:new T.Vector4(0,0,0,0),choirChord:0,lift:0,courtPulse:0,shadowRange:0,playerShadow:0}))u[key]={value}
 const atmosphere=air.makeAtmosphere(new T.Scene(),u),camera=new T.PerspectiveCamera()
 const v4=v=>v.toArray().concat(0,0,0,0).slice(0,4)
 const vectors=()=>[v4(camera.position),...['zenith','haze','accent','marker','groundTint','lampOrigin','lampSpread','sonar','carEye','storm','squall'].map(n=>v4(u[n].value)),[u.clock.value,u.tideTime.value,u.submerged.value,u.abyss.value],[u.reach.value,u.horizonRange.value,u.twilight.value,u.detail.value],[u.fullMirror.value,u.lift.value,u.courtPulse.value,u.shadowRange.value],[u.playerShadow.value,u.choirChord.value,0,0]].map(v=>v.map(Math.fround))
 let valid=0,unsupported=0,unsupportedAbyss=0,unsupportedSubmerged=0,maxSubmerged=0,maxAbyss=0,views=0,rows=0
 const traces=chase.traces.map(trace=>{
   const name=trace.name.slice(0,trace.name.lastIndexOf('/')),raw=session.traces.find(t=>t.name===name),pose=poses.traces.find(t=>t.name===name);assert(raw)
   let clock=17
   const samples=trace.rows.map((r,i)=>{
     if(!r.permitted)return r
     const e=r.tick?raw.rows[r.tick-1].expected:raw.initial,b=e.pose.body
     assert.equal(e.ticks,r.tick);assert.equal(raw.start,trace.start)
     const m=pose?.samples[i];if(m){assert.equal(m.tick,r.tick);assert.equal(m.dt,r.dt);assert.equal(m.reset,r.reset)}
     else assert.equal(r.tick,0)
     camera.position.fromArray(r.eye);clock+=r.dt;u.clock.value=clock;u.tideTime.value=e.pose.time*.31
     u.carEye.value.set(e.controls.assists.brake,0,0) // exact source city/view.js rear-light input
     atmosphere({...b,nitro:e.controls.assists.nitro,airY:0},camera,false)
     const uniform=vectors(),submerged=u.submerged.value,abyss=u.abyss.value
     maxSubmerged=Math.max(maxSubmerged,submerged);maxAbyss=Math.max(maxAbyss,abyss)
     if(uniform[12][2]>.01)unsupportedSubmerged++
     if(uniform[12][3]!==0)unsupportedAbyss++
     const materialAllowed=uniform[12][2]<=.01&&uniform[12][3]===0
     if(materialAllowed)valid++;else unsupported++
     views++
     const patches=manifest.patches.slice().sort((a,b)=>a.owner-b.owner||a.id-b.id).map(p=>({id:p.id,owner:p.owner,origin:[Math.fround(b.x+grid.wrap(p.centerX-b.x)),Math.fround(b.z+grid.wrap(p.centerZ-b.z))],offset:p.offsetBytes,indexCount:manifest.templates.find(t=>t.id===p.topology).indexCount}))
     rows+=patches.length
     const {projection,view,...rest}=r
     return {...rest,uniform,materialAllowed,patches,models:m?.matrices??null}
   })
   return {...trace,rows:samples}
 })
 assert.equal(views,chase.coverage.total);assert.equal(valid+unsupported,views);assert(unsupported>0&&unsupported===unsupportedSubmerged&&unsupportedAbyss===0&&maxAbyss===0)
 await writeFile(output,JSON.stringify({pin,tree,valid,unsupported,unsupportedAbyss,unsupportedSubmerged,maxSubmerged,maxAbyss,views,rows,traces}))
 console.log('CITY_SHARED_CHASE_ORIGINAL',JSON.stringify({views,valid,unsupported,unsupportedAbyss,unsupportedSubmerged,maxSubmerged,maxAbyss,rows,source:pin}))
} finally {await rm(work,{recursive:true,force:true})}
