import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const root=path.resolve(process.argv[2]),descriptor=process.argv[3],out=process.argv[4]
const url=n=>pathToFileURL(path.join(root,'src/city',n)).href
const digest=data=>createHash('sha256').update(data).digest('hex')
const pins={'walls.js':'ecf3b3fa5323e1b520a28a527859aa4c00a11714b08f329984886e7a8d4ae1f1','blocks.js':'555e8bb98b107ae8b3a3dbd708f800567c400983940f7ac34290f0794b37300c','drive.js':'b08b25d4bff48f1cce9f7540828c484496f151a34b62f0e989ab242807dc43b7','atlas.js':'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2'}
for(const [n,p]of Object.entries(pins))assert.equal(digest(fs.readFileSync(path.join(root,'src/city',n))),p)
const original=await import(url('walls.js')),blocks=await import(url('blocks.js')),atlas=await import(url('atlas.js')),{City,floorAt}=await import(url('drive.js')),{setWeather}=await import(pathToFileURL(path.join(root,'src/conditions.js')).href)
const raw=fs.readFileSync(descriptor);assert.equal(digest(raw),'6c6f227e340a3124bc421d2da9632eee1f217df3c1dbe00b97bdb29bc9f42385')
const rules=JSON.parse(raw).statics.filter(r=>['ordinaryRectComponent','flaggedRectPlacementSkip','towerFacePrimitive'].includes(r.review));assert(rules.length===222)
const word=v=>{const b=Buffer.alloc(8);b.writeDoubleBE(v);return b.toString('hex')}
const records=rules.map(r=>{const b=blocks.obstacles[r.serial];assert(b.serial===r.serial&&b.area===r.area&&b.kind===r.kind&&blocks.chunkIndex(b.x,b.z)===r.owner);assert.deepEqual(['x','y','z','w','d','h','top'].map(k=>word(b[k])),r.geometry);assert.deepEqual(Object.fromEntries(Object.entries(b).filter(([k])=>!['serial','kind','area','x','y','z','w','d','h','top'].includes(k))),r.flags);return b})
function version(name,edits,tail){
 let s=fs.readFileSync(path.join(root,'src/city',name),'utf8')
 for(const [a,b] of edits){assert.equal(s.split(a).length,2,a);s=s.replace(a,b)}
 s=s.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>"from '"+new URL(p,url(name)).href+"'")
 return import('data:text/javascript;base64,'+Buffer.from(s+'\n'+tail).toString('base64'))
}
const observed=await version('walls.js',[
 ['function strike(game,nx,nz,depth,forward,right,low,high,length,width,solid,bottom,top){','function strike(game,nx,nz,depth,forward,right,low,high,length,width,solid,bottom,top){\n __hits.push({serial:__current,nx,nz,depth,forward,right,low,high,bottom:bottom??null,top:top??null,rounded:__round});__round=false;'],
 ['    const b=nearby[i]','    const b=nearby[i];__current=b.serial'],
 ['if(shallow&&Math.abs(rounded.nx*nz-rounded.nz*nx)>1e-7){','if(shallow&&Math.abs(rounded.nx*nz-rounded.nz*nx)>1e-7){\n __round=true;']
],'let __hits=[],__round=false,__current=-1;export function collect(){const h=__hits;__hits=[];__round=false;return h}')
const inside=await version('blocks.js',[['const obstacles=solidsAt(x,z)','const obstacles=__one']],'let __one=[];export function focusOne(s){__one=[s]}')
// Source slab decision before the later original ramp/pool/landmark floors;
// separately retain unmodified full floor data so overlaps cannot pass as a
// claimed fully native selected floor. This is a true injected prior proof.
const slab=await version('drive.js',[['const ground=elevation(x,z)','const ground=__prior'],['const tile=chunks[chunkIndex(x,z)],slabs=tile.nearby','const tile=chunks[chunkIndex(x,z)],slabs=__one'],['  const localRamps=tile.floorRamps','  return out;\n  const localRamps=tile.floorRamps']],'let __one=[],__prior=0;export function focusOne(s,p){__one=[s];__prior=p}')
const game=new City(668,31,'sport');setWeather(game,'clear');assert(game.setup.name==='ZXC mobile'&&game.setup.mass===1345&&game.setup.inertia===1980)
const keys=['x','z','altitude','mx','mz','azimuth','s','rollRate','pitchRate','airV','airborne','reverse','tumbleRoll','tumblePitch']
function state(g){const p=g.player,d=p.dynamics
 const b=Object.fromEntries(keys.map(k=>[k,p[k]]));Object.assign(b,{yawRate:d.yawRate,bankRate:d.bankRate,endRate:d.endRate})
 return {body:b,history:{hits:p.hits,gameHits:g.hits,invulnerable:p.invulnerable,impact:p.impact,impactSpeed:p.impactSpeed,scrape:p.scrape,bump:g.bump,hitArm:p.hitArm??null,hitSide:p.hitSide??null}}
}
function hydrate(o){const b=o.body,h=o.history,d={...game.player.dynamics,yawRate:b.yawRate,bankRate:b.bankRate,endRate:b.endRate}
 const p={...game.player,...b,dynamics:d,hits:h.hits,invulnerable:h.invulnerable,impact:h.impact,impactSpeed:h.impactSpeed,scrape:h.scrape,hitArm:h.hitArm??undefined,hitSide:h.hitSide??undefined}
 return {player:p,hits:h.gameHits,bump:h.bump,time:0,setup:game.setup,surface:game.surface,streets:game.streets}}
function input(x,z,y,a,mx,mz,yaw=0,cool=0){return {body:{x,z,altitude:y,mx,mz,azimuth:a,s:73.25,yawRate:yaw,rollRate:.1,pitchRate:-.08,airV:0,airborne:false,reverse:false,tumbleRoll:0,tumblePitch:0,bankRate:0,endRate:0},history:{hits:2,gameHits:2,invulnerable:cool,impact:.35,impactSpeed:6.25,scrape:0,bump:56.2,hitArm:.15,hitSide:-1}}}
const walls=[],occupancy=[],floors=[],counts={face:0,rounded:0,clear:0,tip:0,acceptedFace:0,projection:0,negativeCorner:0,fullSame:0,fullDifferent:0,fullMulti:0,fullTip:0,fullForeignInitial:0,livePositive:0,placementSkipped:0,floorSelected:0,fullFloorSame:0},acceptedIDs={}
const R=.135,L=2.38-R,W=1.14-R
function wall(b,x,z,a,mx,mz,y,yaw,cool,group){
 x=atlas.wrap(x);z=atlas.wrap(z)
 const old=input(x,z,y,a,mx,mz,yaw,cool),g=hydrate(old),twin=hydrate(old)
 observed.walls(g,y,[b]);original.walls(twin,y,[b]);assert.deepEqual(state(g),state(twin));const hits=observed.collect();assert(hits.length<=1)
 const expected=state(twin),hit=hits[0]??null
 if(hit)assert(hit.serial===b.serial&&hit.top===b.top&&hit.bottom===b.y)
 const tip=!!hit&&(expected.body.bankRate!==0||expected.body.endRate!==0),projection=!!hit&&expected.body.mx===old.body.mx&&expected.body.mz===old.body.mz&&expected.body.yawRate===old.body.yawRate
 counts[hit?hit.rounded?'rounded':'face':'clear']++
 if(hit&&!hit.rounded){if(tip)counts.tip++;else{counts.acceptedFace++;acceptedIDs[b.serial]=(acceptedIDs[b.serial]??0)+1;if(projection)counts.projection++}}
 if(!hit&&group==='negativeCorner')counts.negativeCorner++
 const full=hydrate(old),fo=hydrate(old);observed.walls(full,y);const seq=observed.collect();original.walls(fo,y);const actual=state(fo);assert.deepEqual(state(full),actual)
 const same=JSON.stringify(expected)===JSON.stringify(actual);counts[same?'fullSame':'fullDifferent']++;if(seq.length>1)counts.fullMulti++;if(actual.body.bankRate||actual.body.endRate)counts.fullTip++;if(blocks.chunkIndex(x,z)!==blocks.chunkIndex(b.x,b.z))counts.fullForeignInitial++
 walls.push({serial:b.serial,owner:blocks.chunkIndex(b.x,b.z),input:old,expected,hit,tip,projection,group,fullSame:same,fullIDs:seq.map(h=>h.serial)})
}
for(const b of records){
 const trim=b.kind==='tower'?.21:0,hw=b.w*.5+trim,hd=b.d*.5+trim;inside.focusOne(b)
 // Same already-proved tower primitive gets smaller per-identity sample.
 const angles=b.kind==='tower'?[0,Math.PI/2,.45]:[0,Math.PI/2,-.8,.45,Math.PI],depths=b.kind==='tower'?[-.02,.08,.8]:[-.02,.04,.2,.9],velocities=b.kind==='tower'?[-3,8,55]:[-3,0,.05,7.5,28,55]
 for(const a of angles)for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const ex=R+L*Math.abs(Math.sin(a))+W*Math.abs(Math.cos(a)),ez=R+L*Math.abs(Math.cos(a))+W*Math.abs(Math.sin(a))
  for(const d of depths)for(const v of velocities)wall(b,b.x+nx*(hw+ex-d),b.z+nz*(hd+ez-d),a,-nx*v+nz*.8,-nz*v-nx*.8,b.y+.1,.1,v===7.5?.1:0,'faceSweep')
 }
 for(const sx of [-1,1])for(const sz of [-1,1])for(const gap of [.09,.10]){
  const x=b.x+sx*(hw+W+gap),z=b.z+sz*(hd+L+gap)
  for(const v of [0,8,45])wall(b,x,z,0,-sx*v,-sz*v,b.y+.1,.4,0,gap===.1?'negativeCorner':'roundedCorner')
 }
 for(const y of [b.y-1.36,b.y-1.35,b.y-1.34,b.top-.036,b.top-.035,b.top-.034,b.top+.01])
  wall(b,b.x+hw+1.14-.2,b.z,0,-5,0,y,0,0,'vertical')
 const flagged=!!(b.meetGate||b.districtFixture||b.vistaSupport)
 for(const fx of [-.51,0,.5,.75])for(const fz of [-.51,0,.5,.75]){
  const x=b.x+fx*b.w,z=b.z+fz*b.d
  for(const margin of [0,.01,2.5])for(const y of [b.y,b.y+.001,b.y+b.h*.5,b.top-.001,b.top]){
   const live=inside.insideSolid(x,y,z,margin,false),placed=inside.insideSolid(x,y,z,margin,true);assert(placed===(flagged?false:live))
   if(live)counts.livePositive++;if(live&&!placed)counts.placementSkipped++
   occupancy.push({serial:b.serial,x,z,y,margin,live,placed})
  }
  for(const prior of [atlas.elevation(x,z),b.top-.01,b.top,b.top+.01])for(const altitude of [b.top-.28,b.top-.27,b.top-.26,b.top+1]){
   slab.focusOne(b,prior);const g=slab.floorAt(x,z,altitude),full=floorAt(x,z,altitude)
   const selected=g.structure===b,fullSame=g.y===full.y&&g.structure===full.structure
   if(selected)counts.floorSelected++;if(fullSame)counts.fullFloorSame++
   floors.push({serial:b.serial,x,z,prior,altitude,selected,y:g.y,fullSame})
  }
 }
}
assert(Object.keys(acceptedIDs).length===222&&counts.rounded>0&&counts.tip>0&&counts.negativeCorner>0&&counts.placementSkipped>0)
fs.mkdirSync(out);const files=[]
function emit(name,data){const bytes=JSON.stringify(data);fs.writeFileSync(path.join(out,name),bytes,{flag:'wx'});files.push({name,sha256:digest(bytes)})}
emit('meta.json',{records:rules.map(r=>r.serial),counts,acceptedIDs})
for(const [key,rows]of Object.entries({walls,occupancy,floors}))for(let i=0;i<rows.length;i+=4000)emit(key+'-'+String(i/4000).padStart(3,'0')+'.json',rows.slice(i,i+4000))
fs.writeFileSync(path.join(out,'files.json'),JSON.stringify(files),{flag:'wx'})
console.log(JSON.stringify({records:records.length,walls:walls.length,occupancy:occupancy.length,floors:floors.length,counts}))
