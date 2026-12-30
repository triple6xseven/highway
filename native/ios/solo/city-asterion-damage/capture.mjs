import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
const [root,out]=process.argv.slice(2)
assert(root&&out)
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
const work=await mkdtemp(join(tmpdir(),'hwy-damage-source-'))
try{
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 const archive=join(work,'src.tar');git('archive','-o',archive,pin,...paths);execFileSync('tar',['-xf',archive,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
 const load=n=>import(pathToFileURL(join(work,'src',n+'.js')).href)
 const [drive,blocks,conditions,walls,street,plan,atlas,shade]=await Promise.all(['city/drive','city/blocks','conditions','city/walls','city/street','city/street-plan','city/atlas','city/tape-beach-shelter-plan'].map(load))
 const template=new drive.City(668,31,'sport');conditions.setWeather(template,'clear')
 assert.equal(template.setup.mass,1345);assert.equal(template.setup.inertia,1980)
 const dt=1/120
 const body=(x,z,v,a,y=atlas.elevation(x,z))=>({support:{x,z,altitude:y,mx:v*Math.sin(a),mz:-v*Math.cos(a),v,vx:0,azimuth:a,airborne:false,loose:0,kerbLift:0,heaveRate:0,deflection:0,strut:0,strutRate:0,pitchRate:0,rollRate:0,roadPulse:0,roadKick:0,roadSide:0,roadSound:false},yawRate:0,airY:0})
 function streetPlayer(b){return {...template.player,...b.support,airY:b.airY,dynamics:{...template.player.dynamics,heaveRate:b.support.heaveRate,deflection:b.support.deflection,yawRate:b.yawRate}}}
 function streetBody(p){return {support:Object.fromEntries(Object.keys(body(0,0,0,0).support).map(k=>[k,k==='heaveRate'||k==='deflection'?p.dynamics[k]:p[k]])),yawRate:p.dynamics.yawRate,airY:p.airY}}
 const hit=h=>h?{id:h.id,at:h.at,sound:h.sound,vx:h.vx,vz:h.vz,seq:h.seq}:null
 const history=s=>({active:[...s.active.values()].map(hit),queue:s.queue.map(hit),total:s.total,revision:s.revision,until:s.until})
 const centerline=Array.from({length:13},(_,i)=>{
  const input=body(-447,17.5+i,18,0),s=new street.StreetState(),g={player:streetPlayer(input),setup:template.setup,time:i/120}
  s.tick(g,dt);assert(![...s.active.keys()].some(id=>id===11308||id===11309));return {input,time:g.time,output:streetBody(g.player),history:history(s)}
 })
 let sequences=[]
 for(const ids of [[11308,11309],[11309,11308]]){
  const s=new street.StreetState(),rows=[]
  const a=plan.sites[ids[0]],b=plan.sites[ids[1]]
  const steps=[[a,0,1.59],[a,.1,18],[b,.2,18],[a,.3,18],[b,16.69,18],[a,16.75,18],[b,33.3,18]]
  for(const [o,time,v] of steps){const input=body(o.x,o.z,v,0,Math.max(o.y,atlas.elevation(o.x,o.z))),g={player:streetPlayer(input),setup:template.setup,time};s.tick(g,dt);rows.push({input,time,output:streetBody(g.player),history:history(s)})}
  assert(rows[1].history.active.some(h=>h.id===ids[0]))
  assert(!rows[2].history.active.some(h=>h.id===ids[1]))
  assert(rows[4].history.active.some(h=>h.id===ids[1]))
  sequences.push(rows)
 }
 const wh=()=>({hits:0,gameHits:0,invulnerable:0,impact:0,impactSpeed:0,scrape:0,bump:-1,hitArm:null,hitSide:null})
 const wallBody=(x,z,a,v)=>({x,z,altitude:atlas.elevation(x,z),mx:v*Math.sin(a),mz:-v*Math.cos(a),azimuth:a,s:10,yawRate:0,rollRate:0,pitchRate:0,airV:0,airborne:false,reverse:false,tumbleRoll:0,tumblePitch:0,bankRate:0,endRate:0})
 function hydrate(input,s,time){const p={...template.player,...input.body,dynamics:{...template.player.dynamics,yawRate:input.body.yawRate,bankRate:input.body.bankRate,endRate:input.body.endRate},hits:input.history.hits,invulnerable:input.history.invulnerable,impact:input.history.impact,impactSpeed:input.history.impactSpeed,scrape:input.history.scrape,hitArm:input.history.hitArm??undefined,hitSide:input.history.hitSide??undefined};return {player:p,hits:input.history.gameHits,bump:input.history.bump,time,setup:template.setup,surface:template.surface,streets:s}}
 function state(g){const p=g.player,d=p.dynamics;return {body:Object.fromEntries(Object.keys(wallBody(0,0,0,0)).map(k=>[k,['yawRate','bankRate','endRate'].includes(k)?d[k]:p[k]])),history:{hits:p.hits,gameHits:g.hits,invulnerable:p.invulnerable,impact:p.impact,impactSpeed:p.impactSpeed,scrape:p.scrape,bump:g.bump,hitArm:p.hitArm??null,hitSide:p.hitSide??null}}}
 function wallProbe(input,s,time){const g=hydrate(input,s,time);const floor=drive.floorAt(input.body.x,input.body.z,input.body.altitude,{},s.shelters)
  if(floor.y!==input.body.altitude||floor.structure||floor.ramp)return null
  let writes=0,v=g.player.x;Object.defineProperty(g.player,'x',{enumerable:true,configurable:true,get(){return v},set(next){v=next;writes++}})
  const calls=[],fracture=s.fractureShelter
  s.fractureShelter=function(solid,at,normalSpeed,vx,vz){calls.push({serial:solid.serial,normalSpeed,totalSpeed:Math.hypot(vx,vz),vx,vz});return fracture.call(this,solid,at,normalSpeed,vx,vz)}
  walls.walls(g,input.body.altitude);s.fractureShelter=fracture
  return {input,time,output:state(g),event:s.shelters[3],writes,calls}
 }
 // Source-authored faces only. Search contacts near the nine exact
 // members; retain complete qualifying original ground response cases and
 // count unsupported tipping/multiple branches separately.
 let candidates=0,tips=0,multiple=0,probes=[]
 for(const o of blocks.obstacles.filter(o=>o.shelterId===3))for(const a of [0,Math.PI/2,Math.PI,-Math.PI/2])for(const offset of [2.4,2.2,2,1.8,1.6])for(const v of [10,14.49,14.5,15,18,24]){
  const input={body:wallBody(o.x-offset*Math.sin(a),o.z+offset*Math.cos(a),a,v),history:wh()}
  const s=new street.StreetState(),r=wallProbe(input,s,1)
  if(!r||!r.writes)continue;candidates++
  if(r.output.body.bankRate||r.output.body.endRate||r.output.body.tumbleRoll||r.output.body.tumblePitch){tips++;continue}
  if(r.writes>1){multiple++;continue}
  // Keep the entire single-contact face cohort later bounded by native
  // component's explicit rounded/unsupported checks, not source rewrites.
  const single=new street.StreetState(),g=hydrate(input,single,1)
  let serial=null,writes=0,px=g.player.x
  Object.defineProperty(g.player,'x',{enumerable:true,configurable:true,get(){return px},set(v){px=v;writes++}})
  for(const collider of walls.bodyWallCandidates(g.player.x,g.player.z)){
   const old=writes;walls.walls(g,input.body.altitude,[collider]);if(writes!==old){assert.equal(serial,null);serial=collider.serial}
  }
  assert.equal(writes,1);assert.deepEqual(state(g),r.output);assert.deepEqual(single.shelters[3],r.event)
  const o2=blocks.obstacles[serial],p=input.body,R=.135,L=2.38-R,W=1.14-R,sn=Math.sin(p.azimuth),cs=Math.cos(p.azimuth),hw=o2.w*.5,hd=o2.d*.5,x=atlas.wrap(p.x-o2.x),z=atlas.wrap(p.z-o2.z)
  const reach=(f,r)=>R+L*Math.abs(f)+W*Math.abs(r)
  const dx=hw+reach(sn,cs)-Math.abs(x),dz=hd+reach(cs,sn)-Math.abs(z),u=x*sn-z*cs,v2=x*cs+z*sn
  const du=L+R+Math.abs(sn)*hw+Math.abs(cs)*hd-Math.abs(u),dv=W+R+Math.abs(cs)*hw+Math.abs(sn)*hd-Math.abs(v2),depth=Math.min(dx,dz,du,dv)
  let nx=0,nz=0;if(depth===dx)nx=Math.sign(x)||1;else if(depth===dz)nz=Math.sign(z)||1;else if(depth===du){nx=sn*Math.sign(u);nz=-cs*Math.sign(u)}else{nx=cs*Math.sign(v2);nz=sn*Math.sign(v2)}
  const face=Math.abs(atlas.wrap(p.x+nx*depth)-r.output.body.x)<1e-10&&Math.abs(atlas.wrap(p.z+nz*depth)-r.output.body.z)<1e-10
  probes.push({...r,serial,face})
 }
 assert(probes.some(r=>r.event),'authentic shelter fracture required')
 const broken=probes.find(r=>r.event&&r.face)
 const s=new street.StreetState(),r=wallProbe(broken.input,s,1);assert.deepEqual(r.event,broken.event)
 const second=wallProbe(broken.input,s,2);assert(second&&second.writes===0,'real sibling collider removed after fracture')
 const occupancy=blocks.obstacles.filter(o=>o.shelterId===3).map(o=>{
  const y=o.y+o.h/2,altitude=o.top+.01
  const intact=drive.floorAt(o.x,o.z,altitude,{},[]),broken=drive.floorAt(o.x,o.z,altitude,{},s.shelters)
  return {x:o.x,y,z:o.z,altitude,intactFloor:intact.y,brokenFloor:broken.y,intactSolid:blocks.insideSolid(o.x,y,o.z,0,false,[]),brokenSolid:blocks.insideSolid(o.x,y,o.z,0,false,s.shelters)}
 })
 assert(occupancy.some(o=>o.intactSolid&&!o.brokenSolid&&o.intactFloor>o.brokenFloor))
 const restore=[]
 for(const [time,x,z] of [[48.999,-505,-24],[49,-505,-24],[50,-491.0001,-24],[50.5,-491,-24]]){
  const input=body(x,z,0,0),g={time,player:streetPlayer(input),setup:template.setup};s.tick(g,dt)
  restore.push({input,time,event:s.shelters[3],revision:s.shelterState.revision,log:s.shelterState.log})
 }
 assert(restore[0].event&&restore[1].event&&restore[2].event&&restore[3].event===null)
 await writeFile(out,JSON.stringify({centerline,sequences,probes,broken,second,occupancy,restore,candidates,tips,multiple,source:pin})+'\n')
 console.log('ASHLEY_DAMAGE_SOURCE_PASS',JSON.stringify({archSequences:sequences.length,probes:probes.length,faces:probes.filter(r=>r.face).length,fractures:probes.filter(r=>r.event).length,candidates,tips,multiple,restore:restore.length,first:broken.input.body,event:broken.event}))
}finally{await rm(work,{recursive:true,force:true})}
