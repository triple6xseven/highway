// Actual original bundled City walls: source full list, actual collider
// records, genuine City.step trajectories and direct component probes.
// No modifications to the original source or a substitute impulse solver.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
const output=process.argv[2];assert(output&&process.argv.length===3)
const work=await mkdtemp(join(tmpdir(),'native-city-wall-pin-'))
const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
const load=name=>import(pathToFileURL(join(work,'src',name+'.js')).href)
try{
 const archive=join(work,'src.tar');git('archive','-o',archive,pin,...paths);execFileSync('tar',['-xf',archive,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
 const [drive,blocks,conditions,walls,atlas]=await Promise.all(['city/drive','city/blocks','conditions','city/walls','city/atlas'].map(load))
 const dt=1/120,ids=[170,171,188,189],qualified=(x,z)=>ids.includes(blocks.chunkIndex(x,z))
 function city(start){const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');if(start)assert(g.travel('orbital',0,start));return g}
 const template=city(),setup=template.setup
 assert.equal(setup.name,'ZXC mobile');assert.equal(setup.mass,1345);assert.equal(setup.inertia,1980)
 function history(g){const p=g.player;return {hits:p.hits,gameHits:g.hits,invulnerable:p.invulnerable,impact:p.impact,impactSpeed:p.impactSpeed,scrape:p.scrape,bump:g.bump,hitArm:p.hitArm??null,hitSide:p.hitSide??null}}
 function state(g){const p=g.player,d=p.dynamics;return {body:{x:p.x,z:p.z,altitude:p.altitude,mx:p.mx,mz:p.mz,azimuth:p.azimuth,s:p.s,yawRate:d.yawRate,rollRate:p.rollRate,pitchRate:p.pitchRate,airV:p.airV,
   airborne:p.airborne,reverse:p.reverse,tumbleRoll:p.tumbleRoll,tumblePitch:p.tumblePitch,bankRate:d.bankRate,endRate:d.endRate},history:history(g)}}
 function hydrate(old){const b=old.body,h=old.history,d={...template.player.dynamics,yawRate:b.yawRate,bankRate:b.bankRate,endRate:b.endRate}
   const p={...template.player,...b,dynamics:d,hits:h.hits,invulnerable:h.invulnerable,impact:h.impact,impactSpeed:h.impactSpeed,scrape:h.scrape,hitArm:h.hitArm??undefined,hitSide:h.hitSide??undefined}
   return {player:p,hits:h.gameHits,bump:h.bump,time:0,setup:template.setup,surface:template.surface,streets:template.streets}}
 function observeProjection(g){let writes=0,v=g.player.x;Object.defineProperty(g.player,'x',{enumerable:true,configurable:true,get(){return v},set(next){v=next;writes++}});return ()=>writes}
 // Only classify the geometric source branch from the source projection.
 // The actual force/impulse/hit history below is always from original walls.
 function faceGeometry(b,p,next){const x=atlas.wrap(p.x-b.x),z=atlas.wrap(p.z-b.z),R=.135,L=2.38-R,W=1.14-R,s=Math.sin(p.azimuth),c=Math.cos(p.azimuth),hw=b.w*.5+.21,hd=b.d*.5+.21
   const reach=(f,r)=>R+L*Math.abs(f)+W*Math.abs(r)
   const dx=hw+reach(s,c)-Math.abs(x),dz=hd+reach(c,s)-Math.abs(z),u=x*s-z*c,v=x*c+z*s
   const du=L+R+Math.abs(s)*hw+Math.abs(c)*hd-Math.abs(u),dv=W+R+Math.abs(c)*hw+Math.abs(s)*hd-Math.abs(v),depth=Math.min(dx,dz,du,dv)
   let nx,nz;if(depth===dx){nx=Math.sign(x)||1;nz=0}else if(depth===dz){nx=0;nz=Math.sign(z)||1}else if(depth===du){nx=s*Math.sign(u);nz=-c*Math.sign(u)}else{nx=c*Math.sign(v);nz=s*Math.sign(v)}
   const face=Math.abs(atlas.wrap(p.x+nx*depth)-next.x)<1e-10&&Math.abs(atlas.wrap(p.z+nz*depth)-next.z)<1e-10
   return {face,nx,nz,depth}
 }
 function wallProbe(input,previousY){const g=hydrate(input),full=hydrate(input),fullWrites=observeProjection(full),list=walls.bodyWallCandidates(g.player.x,g.player.z),sequence=[]
   for(const collider of list){const before=state(g),watched=observeProjection(g);walls.walls(g,previousY,[collider]);const after=state(g)
     if(watched()){assert.equal(watched(),1);const geometry=collider.kind==='tower'?faceGeometry(collider,before.body,after.body):null
       sequence.push({id:collider.serial,kind:collider.kind,geometry,tip:after.body.bankRate!==0||after.body.endRate!==0,before,after})}
   }
   walls.walls(full,previousY)
   assert.equal(fullWrites(),sequence.length,'source contact sequence');assert.deepEqual(state(full),state(g),'actual source list order replay')
   const a=state(full),first=sequence[0];let reason=null
   if(first){if(first.kind!=='tower')reason='collider';else if(!first.geometry.face)reason='rounded';else if(first.tip)reason='tip';else if(blocks.chunkIndex(first.after.body.x,first.after.body.z)!==blocks.chunkIndex(input.body.x,input.body.z))reason='projection';else if(sequence.length>1)reason='multiple'}
   const b=a.body,v=Math.hypot(b.mx,b.mz),heading=v>.18?Math.atan2(b.mx,-b.mz):b.azimuth
   let slip=v>.18?atlas.angle(b.azimuth-heading):0;if(b.reverse)slip=atlas.angle(slip-Math.sign(slip)*Math.PI)
   return {input,previousY,expected:a,readout:{v,vx:b.mx*Math.cos(b.azimuth)+b.mz*Math.sin(b.azimuth),heading,yaw:b.azimuth,slip},reason,
     ids:sequence.map(x=>x.id),candidates:list.length,geometry:first?.geometry??null,projectOnly:!!first&&first.before.body.mx===first.after.body.mx&&first.before.body.mz===first.after.body.mz&&first.before.body.yawRate===first.after.body.yawRate}
 }
 const fixture=JSON.parse(await readFile(fileURLToPath(new URL('../../fixtures/HeliosOrbitalTiles.json',import.meta.url))))
 assert.equal(fixture.sourceRevision,pin)
 const records=fixture.staticRecords.map(r=>blocks.obstacles[r.serial]);assert(records.every((r,i)=>r.serial===fixture.staticRecords[i].serial&&r.kind===fixture.staticRecords[i].kind))
 const direct=[]
 let seed=0x5a4eb1a2;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32}
 function probe(x,z,a,mx,mz,yawRate=0,cool=0,scrape=0,reverse=false){if(!qualified(x,z))return null
   const y=atlas.elevation(x,z),g=drive.floorAt(x,z,y);if(g.structure||g.ramp)return null
   const body={x,z,altitude:g.y,mx,mz,azimuth:a,s:73.25,yawRate,rollRate:.1,pitchRate:-.08,airV:0,airborne:false,reverse,tumbleRoll:0,tumblePitch:0,bankRate:0,endRate:0}
   const history={hits:2,gameHits:2,invulnerable:cool,impact:.35,impactSpeed:6.25,scrape,bump:56.2,hitArm:.15,hitSide:-1}
   const row=wallProbe({body,history},g.y);if(row.reason==='projection'&&!qualified(row.expected.body.x,row.expected.body.z))return null
   direct.push(row);return row
 }
 // Genuine tower faces, varying signed normal/tangential velocity, body
 // orientation, actual tower trim, yaw-rate and cooldown. Some source
 // contacts genuinely overturn or touch a rounded edge: refuse them.
 for(const o of records.filter(b=>b.kind==='tower'))for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]])for(const a of [0,Math.PI/2,-.8,.45,Math.PI]){
   const s=Math.sin(a),c=Math.cos(a),hw=o.w*.5+.21,hd=o.d*.5+.21,ex=.135+(2.38-.135)*Math.abs(s)+(1.14-.135)*Math.abs(c),ez=.135+(2.38-.135)*Math.abs(c)+(1.14-.135)*Math.abs(s)
   for(const depth of [-.02,.04,.2,.9]){
     const tangential=(rng()-.5)*Math.min(hw,hd)*1.5,x=o.x+nx*(hw+ex-depth)+nz*tangential,z=o.z+nz*(hd+ez-depth)+nx*tangential
     for(const speed of [-3,.05,2.6,7.5,15,28,55]){const glide=(rng()-.5)*28;probe(x,z,a,-nx*speed+nz*glide,-nz*speed-nx*glide,(rng()-.5)*1.5,rng()<.5?0:.1,rng()<.4?.02:0,rng()<.2)}
   }
 }
 // Genuine shallow rounded tower corners; .09 is inside the source
 // .135 radius at the diagonal, .10 is outside. Actual walls decides.
 for(const o of records.filter(b=>b.kind==='tower'))for(const nx of [-1,1])for(const nz of [-1,1])for(const gap of [.09,.10]){
   const x=o.x+nx*(o.w*.5+.21+1.14-.135+gap),z=o.z+nz*(o.d*.5+.21+2.38-.135+gap)
   probe(x,z,0,-nx*9,-nz*7,.4)
 }
 // Real source tower corners and the narrow actual tower/portal corridor.
 for(const o of records.filter(b=>b.kind==='tower'))for(let n=0;n<150;n++){
   const x=o.x+(n%2?1:-1)*(o.w*.5+.21+(rng()-.5)*5),z=o.z+(n%3?1:-1)*(o.d*.5+.21+(rng()-.5)*5),a=(rng()*2-1)*Math.PI
   probe(x,z,a,(rng()-.5)*60,(rng()-.5)*60,(rng()-.5)*2)
 }
 for(let x=45;x<=56;x+=.5)for(let z=190;z<=217;z+=.5)for(const a of [0,Math.PI/2,.45,-.8]){
   const row=probe(x,z,a,-7,4,.45);if(row?.reason==='multiple')break
 }
 // Explicit authentic non-tower/rounded obstacles. These are geometry
 // boundaries, not new full-body or breakable support.
 for(const o of records.filter(b=>b.kind!=='tower'))for(const a of [0,.5,Math.PI/2]){
   const x=o.x+o.w*.5+1,z=o.z
   probe(x,z,a,-12,1)
 }
 const traces=[]
 function live(name,start,n,recipe){const g=city(start),p=g.player,d=p.dynamics,rows=[];let active=null
   function watch(obj,key,fn){let old=obj[key];Object.defineProperty(obj,key,{configurable:true,enumerable:true,get(){return old},set(v){old=v;if(active)fn(active)}})}
   watch(p,'strutRate',row=>{if(!row.pre)row.pre=state(g)})
   watch(p,'airY',row=>{if(row.pre&&!row.after)row.after=state(g)})
   const update=g.wheels.update;g.wheels.update=function(game,next,dt){if(active?.after&&!active.readout)active.readout={v:p.v,vx:p.vx,heading:p.heading,yaw:p.yaw,slip:p.slip};return update.call(this,game,next,dt)}
   const plain=city(start)
   for(let i=0;i<n;i++){
     const command={steer:0,throttle:0,brake:0,handbrake:0,nitro:false,...recipe(i)},before=history(g),previousY=p.altitude-p.kerbLift
     active={historyBefore:before};g.step(dt,command);plain.step(dt,command);const row=active;active=null
     assert.deepEqual(JSON.parse(JSON.stringify(g.player)),JSON.parse(JSON.stringify(plain.player)),name+'/'+i+' observer changed player')
     assert.equal(g.time,plain.time);assert.equal(g.hits,plain.hits);assert.equal(g.bump,plain.bump)
     if(!row.pre||!row.after||!row.readout||row.pre.body.airborne||row.pre.body.bankRate||row.pre.body.endRate)break
     const floor=drive.floorAt(row.pre.body.x,row.pre.body.z,row.pre.body.altitude);if(floor.structure||floor.ramp||floor.y!==row.pre.body.altitude)break
     const r=wallProbe(row.pre,previousY);assert.deepEqual(r.expected,row.after,name+'/'+i+' source full wall stage');assert.deepEqual(r.readout,row.readout,name+'/'+i+' source actual readout')
     rows.push({...r,historyBefore:before,tick:i+1})
     if(r.reason||p.airborne||p.ridge||p.dynamics.bankRate||p.dynamics.endRate||g.streets.total)break
   }
   traces.push({name,rows})
 }
 const repeat=n=>({throttle:n<185||n>=400?.8:0,brake:n>=185&&n<400?.95:0})
 live('actual-east-tower-repeat',{x:-12,z:156,azimuth:-Math.PI/2},800,repeat)
 live('actual-west-tower',{x:-55,z:156,azimuth:Math.PI/2},420,()=>({throttle:.65}))
 live('actual-north-tower-repeat',{x:-32,z:138,azimuth:Math.PI},860,repeat)
 live('actual-south-tower',{x:-32,z:175,azimuth:0},420,()=>({throttle:.65}))
 const all=direct.concat(traces.flatMap(t=>t.rows)),coverage=Object.create(null)
 for(const row of all){const k=row.reason??(row.ids.length?(row.projectOnly?'projectionOnly':'acceptedStrike'):'clear');coverage[k]=(coverage[k]||0)+1}
 assert(coverage.acceptedStrike>100&&coverage.projectionOnly>10&&coverage.rounded>10&&coverage.tip>0&&coverage.collider>0&&coverage.multiple>0,JSON.stringify(coverage))
 for(const t of traces){assert(t.rows.some(r=>r.ids.length&&!r.reason));assert(t.rows.filter(r=>r.expected.history.hits>r.input.history.hits).length>=(t.name.includes('repeat')?2:1),t.name)}
 await writeFile(output,JSON.stringify({sourceRevision:pin,sourceTree:tree,direct,traces,coverage}))
 console.log(`${direct.length} authentic original wall component probes, ${traces.reduce((n,t)=>n+t.rows.length,0)} observed real City.step wall seams (+ untouched twin); ${JSON.stringify(coverage)}`)
}finally{await rm(work,{recursive:true,force:true})}
