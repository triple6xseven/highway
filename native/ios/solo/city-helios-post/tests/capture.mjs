import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
assert.equal(process.argv.length,4,'node capture.mjs <pinned-source-root> <oracle.json>')
const root=path.resolve(process.argv[2]),out=process.argv[3]
const hashes={'walls.js':'ecf3b3fa5323e1b520a28a527859aa4c00a11714b08f329984886e7a8d4ae1f1','blocks.js':'555e8bb98b107ae8b3a3dbd708f800567c400983940f7ac34290f0794b37300c','helios-pools.js':'b0927817586e655326576d80b51a1e5a0d3c94c9c559a7f7f178814186869b15','drive.js':'b08b25d4bff48f1cce9f7540828c484496f151a34b62f0e989ab242807dc43b7','atlas.js':'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2'}
const url=n=>pathToFileURL(path.join(root,'src/city',n)).href
for(const [n,h] of Object.entries(hashes))assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,'src/city',n))).digest('hex'),h,n)
const original=await import(url('walls.js')),blocks=await import(url('blocks.js')),atlas=await import(url('atlas.js'))
const {City,floorAt}=await import(url('drive.js')),{setWeather}=await import(pathToFileURL(path.join(root,'src/conditions.js')).href)
const {heliosPools}=await import(url('helios-pools.js'))
function version(name,edits,tail){
 let s=fs.readFileSync(path.join(root,'src/city',name),'utf8')
 for(const [a,b] of edits){assert.equal(s.split(a).length,2,a);s=s.replace(a,b)}
 s=s.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>"from '"+new URL(p,url(name)).href+"'")
 return import('data:text/javascript;base64,'+Buffer.from(s+'\n'+tail).toString('base64'))
}
// Observer only: records original strike arguments and exact branch.
// Every observed case also executes untouched walls() on an independent
// same-state twin and must match its complete actual state.
const observed=await version('walls.js',[
 ['function strike(game,nx,nz,depth,forward,right,low,high,length,width,solid,bottom,top){','function strike(game,nx,nz,depth,forward,right,low,high,length,width,solid,bottom,top){\n  __hits.push({serial:solid?.serial,nx,nz,depth,forward,right,low,high,bottom,top,rounded:__round});__round=false;'],
 ['if(shallow&&Math.abs(rounded.nx*nz-rounded.nz*nx)>1e-7){','if(shallow&&Math.abs(rounded.nx*nz-rounded.nz*nx)>1e-7){\n      __round=true;']
],'let __hits=[],__round=false;export function collect(){const h=__hits;__hits=[];__round=false;return h}')
// Exact original occupancy function with only its candidate list supplied
// for single-record probes. Unmodified full-list occupancy is also sampled.
const insideOne=await version('blocks.js',[['const obstacles=solidsAt(x,z)','const obstacles=__one??solidsAt(x,z)']],'let __one=null;export function focusOne(s){__one=[s]}')
const template=new City(668,31,'sport');setWeather(template,'clear')
assert.equal(template.setup.name,'ZXC mobile');assert.equal(template.setup.mass,1345);assert.equal(template.setup.inertia,1980)
const ids=Array.from({length:25},(_,i)=>1242+i)
const bodyKey=['x','z','altitude','mx','mz','azimuth','s','rollRate','pitchRate','airV','airborne','reverse','tumbleRoll','tumblePitch']
function state(g){const p=g.player,d=p.dynamics
 const b=Object.fromEntries(bodyKey.map(k=>[k,p[k]]));Object.assign(b,{yawRate:d.yawRate,bankRate:d.bankRate,endRate:d.endRate})
 return {body:b,history:{hits:p.hits,gameHits:g.hits,invulnerable:p.invulnerable,impact:p.impact,impactSpeed:p.impactSpeed,scrape:p.scrape,bump:g.bump,hitArm:p.hitArm??null,hitSide:p.hitSide??null}}
}
function hydrate(old){const b=old.body,h=old.history,d={...template.player.dynamics,yawRate:b.yawRate,bankRate:b.bankRate,endRate:b.endRate}
 const p={...template.player,...b,dynamics:d,hits:h.hits,invulnerable:h.invulnerable,impact:h.impact,impactSpeed:h.impactSpeed,scrape:h.scrape,hitArm:h.hitArm??undefined,hitSide:h.hitSide??undefined}
 return {player:p,hits:h.gameHits,bump:h.bump,time:0,setup:template.setup,surface:template.surface,streets:template.streets}}
function input(x,z,y,a,mx,mz,yaw=0,cool=0){return {body:{x,z,altitude:y,mx,mz,azimuth:a,s:73.25,yawRate:yaw,rollRate:.1,pitchRate:-.08,airV:0,airborne:false,reverse:false,tumbleRoll:0,tumblePitch:0,bankRate:0,endRate:0},history:{hits:2,gameHits:2,invulnerable:cool,impact:.35,impactSpeed:6.25,scrape:0,bump:56.2,hitArm:.15,hitSide:-1}}}
const walls=[],occupancy=[],floors=[],counts={face:0,rounded:0,clear:0,tip:0,accepted:0,projection:0,negativeCorner:0,realFloor:0,sourcePropPlacementClear:0}
function wall(b,x,z,a,mx,mz,y,yaw,cool,group,realFloor=false){
 const old=input(x,z,y,a,mx,mz,yaw,cool),g=hydrate(old),twin=hydrate(old)
 observed.walls(g,y,[b]);original.walls(twin,y,[b])
 assert.deepEqual(state(g),state(twin),'observer altered original source')
 const hits=observed.collect();assert(hits.length<=1)
 const expected=state(twin),hit=hits[0]??null
 const tip=!!hit&&(expected.body.bankRate!==0||expected.body.endRate!==0)
 const projection=!!hit&&expected.body.mx===old.body.mx&&expected.body.mz===old.body.mz&&expected.body.yawRate===old.body.yawRate
 counts[hit?hit.rounded?'rounded':'face':'clear']++
 if(hit){if(tip)counts.tip++;else counts.accepted++;if(projection)counts.projection++}
 if(!hit&&group==='negativeCorner')counts.negativeCorner++
 if(realFloor)counts.realFloor++
 walls.push({serial:b.serial,owner:blocks.chunkIndex(b.x,b.z),input:old,expected,hit,tip,projection,group,realFloor})
}
for(const serial of ids){
 const b=blocks.obstacles[serial],owner=blocks.chunkIndex(b.x,b.z),pool=heliosPools[Math.floor((serial-1242)/5)]
 assert(b.heliosPost===true&&b.kind==='sceneProp'&&blocks.chunks[owner].heliosPool===pool)
 insideOne.focusOne(b)
 const hw=b.w*.5,hd=b.d*.5,R=.135,L=2.38-R,W=1.14-R
 for(const a of [0,Math.PI/2,-.8,.45,Math.PI])for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const ex=R+L*Math.abs(Math.sin(a))+W*Math.abs(Math.cos(a)),ez=R+L*Math.abs(Math.cos(a))+W*Math.abs(Math.sin(a))
  for(const d of [-.02,.04,.2,.9]){
   const x=b.x+nx*(hw+ex-d),z=b.z+nz*(hd+ez-d)
   const f=floorAt(x,z,.36)
   for(const v of [-3,0,.05,7.5,28,55])wall(b,x,z,a,-nx*v+nz*.8,-nz*v-nx*.8,f.y,.1,v===7.5?.1:0,'faceSweep',true)
  }
 }
 for(const sx of [-1,1])for(const sz of [-1,1])for(const gap of [.09,.10]){
  const x=b.x+sx*(hw+W+gap),z=b.z+sz*(hd+L+gap),f=floorAt(x,z,.36)
  for(const speed of [0,8,45])wall(b,x,z,0,-sx*speed,-sz*speed,f.y,.4,0,gap===.1?'negativeCorner':'roundedCorner',true)
 }
 // Exact vertical gating at top-.035 and bottom-height. Direct component
 // poses, not claimed to be a physically visited player route.
 for(const y of [b.y-1.36,b.y-1.35,b.y-1.34,b.top-.036,b.top-.035,b.top-.034,b.top+.01])
  wall(b,b.x+hw+1.14-.2,b.z,0,-5,0,y,0,0,'vertical')
 // Exact occupancy and source floor samples at corners/seams, also retain
 // full original source result. Main source never skips heliosPost except
 // its original propPlacement exclusion.
 for(const mx of [0,.5,1.0,1.25])for(const mz of [0,.5,1.0,1.25]){
  const x=b.x+mx*b.w,z=b.z+mz*b.d
  for(const margin of [0,.01,2.5])for(const y of [b.y,b.y+.001,(b.y+b.top)*.5,b.top-.001,b.top]){
   const one=insideOne.insideSolid(x,y,z,margin,false),placed=insideOne.insideSolid(x,y,z,margin,true)
   assert(!placed,'source prop placement did not skip post');counts.sourcePropPlacementClear++
   occupancy.push({serial,owner,x,z,y,margin,one,placed,full:blocks.insideSolid(x,y,z,margin,false)})
  }
  for(const a of [b.top-.28,b.top-.27,b.top-.26,b.top+1,0]){
   const prior=atlas.elevation(x,z),g=floorAt(x,z,a),selected=g.structure===b
   floors.push({serial,owner,x,z,altitude:a,prior,selected,fullY:g.y,fullGX:g.gx,fullGZ:g.gz,fullKind:g.structure?.serial!==undefined?'solid:'+g.structure.serial:g.structure?'pool:'+heliosPools.indexOf(g.structure):'terrain'})
  }
 }
}
assert(counts.rounded>0&&counts.negativeCorner>0&&counts.tip>0&&counts.accepted>100)
const route=[]
// Real original City.step context, no teleport after spawn. This is a
// separate JS-only witness, NOT a native owner admission receipt.
for(const [name,heading] of [['E',Math.PI/2],['N',0]]){
 const g=new City(668,31,'sport');setWeather(g,'clear');const p=g.player,d=p.dynamics
 const owners=[blocks.chunkIndex(p.x,p.z)];let n=0,air=0,pool=0
 for(;n<1500;n++){
  const angle=Math.atan2(Math.sin(heading-p.azimuth),Math.cos(heading-p.azimuth)),speed=Math.hypot(p.mx,p.mz)
  const target=Math.abs(angle)>.25?8:35,steer=Math.max(-.9,Math.min(.9,angle*1.35-d.yawRate*.1))
  const command={steer,throttle:name==='N'?1:Math.max(0,Math.min(1,(target-speed)*.27)),brake:name==='N'?0:Math.max(0,Math.min(.85,(speed-target)*.35)),handbrake:0,nitro:false}
  g.step(1/120,command);const o=blocks.chunkIndex(p.x,p.z);if(owners.at(-1)!==o)owners.push(o)
  if(g.ground.structure&&heliosPools.includes(g.ground.structure))pool++
  if(p.airborne)air++
  if((name==='E'?172===o:[152,153].includes(o))&&n>0){n++;break}
 }
 route.push({name,owners,ticks:n,distance:p.s,x:p.x,z:p.z,airborneTicks:air,poolTicks:pool,hits:g.hits,sourceOnly:true})
}
fs.writeFileSync(out,JSON.stringify({hashes,walls,occupancy,floors,counts,route}),{flag:'wx'})
console.log(JSON.stringify({walls:walls.length,occupancy:occupancy.length,floors:floors.length,counts,route}))
