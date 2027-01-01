import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const root=path.resolve(process.argv[2]),out=process.argv[3],sealOut=process.argv[4]
const url=n=>pathToFileURL(path.join(root,'src/city',n)).href
const hashes={}
const expectedHashes={'walls.js':'ecf3b3fa5323e1b520a28a527859aa4c00a11714b08f329984886e7a8d4ae1f1','blocks.js':'555e8bb98b107ae8b3a3dbd708f800567c400983940f7ac34290f0794b37300c','rock-footprints.js':'f77402b07e631241d47a7fe32b230571d8c5979650be6035629df404e4ee2b59','drive.js':'b08b25d4bff48f1cce9f7540828c484496f151a34b62f0e989ab242807dc43b7','atlas.js':'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2','biomes.js':'ec2900576807a496bdf2b5c1015025faeddc43c859320770e0220c55569357ae'}
for(const [n,expected] of Object.entries(expectedHashes)){
 hashes[n]=createHash('sha256').update(fs.readFileSync(path.join(root,'src/city',n))).digest('hex')
 assert.equal(hashes[n],expected,n)
}
const original=await import(url('walls.js')),blocks=await import(url('blocks.js')),atlas=await import(url('atlas.js'))
const {rockProfile}=await import(url('rock-footprints.js')),{City,floorAt}=await import(url('drive.js')),{setWeather}=await import(pathToFileURL(path.join(root,'src/conditions.js')).href)
const all=blocks.obstacles.filter(b=>b.kind==='rock'),nulls=all.filter(b=>rockProfile(b)==null)
assert(all.length===147&&nulls.length===37)
const family=nulls.map(b=>({serial:b.serial,owner:blocks.chunkIndex(b.x,b.z),area:b.area,nearby:blocks.chunks.filter(c=>c.nearby.includes(b)).map(c=>blocks.chunkIndex(c.x,c.z)),x:b.x,y:b.y,z:b.z,w:b.w,d:b.d,h:b.h,top:b.top}))
assert(family.every(r=>r.nearby.length===1&&r.nearby[0]===r.owner))
function version(name,edits,tail){
 let s=fs.readFileSync(path.join(root,'src/city',name),'utf8')
 for(const [a,b] of edits){assert.equal(s.split(a).length,2,a);s=s.replace(a,b)}
 s=s.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>"from '"+new URL(p,url(name)).href+"'")
 return import('data:text/javascript;base64,'+Buffer.from(s+'\n'+tail).toString('base64'))
}
// Observer only: exact original strike arguments and rounded branch.
// Actual unmodified one-record walls() independently executed every time.
const observed=await version('walls.js',[
 ['function strike(game,nx,nz,depth,forward,right,low,high,length,width,solid,bottom,top){','function strike(game,nx,nz,depth,forward,right,low,high,length,width,solid,bottom,top){\n  __hits.push({serial:solid?.serial,nx,nz,depth,forward,right,low,high,bottom,top,rounded:__round});__round=false;'],
 ['if(shallow&&Math.abs(rounded.nx*nz-rounded.nz*nx)>1e-7){','if(shallow&&Math.abs(rounded.nx*nz-rounded.nz*nx)>1e-7){\n      __round=true;']
],'let __hits=[],__round=false;export function collect(){const h=__hits;__hits=[];__round=false;return h}')
const insideOne=await version('blocks.js',[['const obstacles=solidsAt(x,z)','const obstacles=__one??solidsAt(x,z)']],'let __one=null;export function focusOne(s){__one=[s]}')
const boomOne=await version('walls.js',[['const obstacles=solidsAt(p.x-sn*length*.5,p.z+cs*length*.5)','const obstacles=__one??solidsAt(p.x-sn*length*.5,p.z+cs*length*.5)']],'let __one=null;export function focusOne(s){__one=[s]}')
const floorObserver=await version('drive.js',[['const tile=chunks[chunkIndex(x,z)],slabs=tile.nearby','const tile=chunks[chunkIndex(x,z)],slabs=__one??tile.nearby']],'let __one=null;export function focusOne(s){__one=[s]}')
const t=new City(668,31,'sport');setWeather(t,'clear')
assert(t.setup.name==='ZXC mobile'&&t.setup.mass===1345&&t.setup.inertia===1980)
const keys=['x','z','altitude','mx','mz','azimuth','s','rollRate','pitchRate','airV','airborne','reverse','tumbleRoll','tumblePitch']
function state(g){const p=g.player,d=p.dynamics
 const b=Object.fromEntries(keys.map(k=>[k,p[k]]));Object.assign(b,{yawRate:d.yawRate,bankRate:d.bankRate,endRate:d.endRate})
 return {body:b,history:{hits:p.hits,gameHits:g.hits,invulnerable:p.invulnerable,impact:p.impact,impactSpeed:p.impactSpeed,scrape:p.scrape,bump:g.bump,hitArm:p.hitArm??null,hitSide:p.hitSide??null}}
}
function hydrate(o){const b=o.body,h=o.history,d={...t.player.dynamics,yawRate:b.yawRate,bankRate:b.bankRate,endRate:b.endRate}
 const p={...t.player,...b,dynamics:d,hits:h.hits,invulnerable:h.invulnerable,impact:h.impact,impactSpeed:h.impactSpeed,scrape:h.scrape,hitArm:h.hitArm??undefined,hitSide:h.hitSide??undefined}
 return {player:p,hits:h.gameHits,bump:h.bump,time:0,setup:t.setup,surface:t.surface,streets:t.streets}}
function input(x,z,y,a,mx,mz,yaw=0,cool=0){return {body:{x,z,altitude:y,mx,mz,azimuth:a,s:73.25,yawRate:yaw,rollRate:.1,pitchRate:-.08,airV:0,airborne:false,reverse:false,tumbleRoll:0,tumblePitch:0,bankRate:0,endRate:0},history:{hits:2,gameHits:2,invulnerable:cool,impact:.35,impactSpeed:6.25,scrape:0,bump:56.2,hitArm:.15,hitSide:-1}}}
const walls=[],occupancy=[],floors=[],camera=[],masks=[]
const counts={face:0,rounded:0,clear:0,tip:0,accepted:0,projection:0,negativeCorner:0,boomLimited:0,boomClear:0,fullBoomEqual:0}
function wall(b,x,z,a,mx,mz,y,yaw,cool,group){
 const old=input(x,z,y,a,mx,mz,yaw,cool),g=hydrate(old),twin=hydrate(old)
 observed.walls(g,y,[b]);original.walls(twin,y,[b]);assert.deepEqual(state(g),state(twin),'observer altered original source')
 const hits=observed.collect();assert(hits.length<=1)
 const expected=state(twin),hit=hits[0]??null
 const tip=!!hit&&(expected.body.bankRate!==0||expected.body.endRate!==0),projection=!!hit&&expected.body.mx===old.body.mx&&expected.body.mz===old.body.mz&&expected.body.yawRate===old.body.yawRate
 counts[hit?hit.rounded?'rounded':'face':'clear']++
 if(hit){if(tip)counts.tip++;else counts.accepted++;if(projection)counts.projection++}
 if(!hit&&group==='negativeCorner')counts.negativeCorner++
 walls.push({serial:b.serial,owner:blocks.chunkIndex(b.x,b.z),input:old,expected,hit,tip,projection,group})
}
for(const b of nulls){
 const id=blocks.chunkIndex(b.x,b.z),hw=b.w*.5,hd=b.d*.5,R=.135,L=2.38-R,W=1.14-R
 insideOne.focusOne(b);floorObserver.focusOne(b);boomOne.focusOne(b)
 for(const a of [0,Math.PI/2,-.8,.45,Math.PI])for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const ex=R+L*Math.abs(Math.sin(a))+W*Math.abs(Math.cos(a)),ez=R+L*Math.abs(Math.cos(a))+W*Math.abs(Math.sin(a))
  for(const d of [-.02,.04,.2,.9]){
   const x=b.x+nx*(hw+ex-d),z=b.z+nz*(hd+ez-d)
   for(const v of [-3,0,.05,7.5,28,55])wall(b,x,z,a,-nx*v+nz*.8,-nz*v-nx*.8,b.y+.1,.1,v===7.5?.1:0,'faceSweep')
  }
 }
 for(const sx of [-1,1])for(const sz of [-1,1])for(const gap of [.09,.10]){
  const x=b.x+sx*(hw+W+gap),z=b.z+sz*(hd+L+gap)
  for(const v of [0,8,45])wall(b,x,z,0,-sx*v,-sz*v,b.y+.1,.4,0,gap===.1?'negativeCorner':'roundedCorner')
 }
 for(const y of [b.y-1.36,b.y-1.35,b.y-1.34,b.top-.036,b.top-.035,b.top-.034,b.top+.01])
  wall(b,b.x+hw+1.14-.2,b.z,0,-5,0,y,0,0,'vertical')
 // Occupancy both prop-placement and live-mode, exact inclusive/exclusive.
 for(const xx of [0,.5,1,1.25])for(const zz of [0,.5,1,1.25]){
  const x=b.x+xx*b.w,z=b.z+zz*b.d
  for(const margin of [0,.01,2.5])for(const y of [b.y,b.y+.001,(b.y+b.top)*.5,b.top-.001,b.top]){
   const one=insideOne.insideSolid(x,y,z,margin,false),placed=insideOne.insideSolid(x,y,z,margin,true)
   assert(one===placed)
   occupancy.push({serial:b.serial,owner:id,x,z,y,margin,one,placed,full:blocks.insideSolid(x,y,z,margin,false)})
  }
  for(const altitude of [b.top-.28,b.top-.27,b.top-.26,b.top+1,0]){
   const prior=atlas.elevation(x,z),g=floorObserver.floorAt(x,z,altitude),full=floorAt(x,z,altitude)
   const kind=g.structure===b?'rock':g.structure?'other':g.ramp?'ramp':'terrain'
   // Other placed pool/court/parking features remain source authority.
   floors.push({serial:b.serial,owner:id,x,z,altitude,prior,selected:g.structure===b,y:g.y,gx:g.gx,gz:g.gz,kind,fullMatches:g.y===full.y&&g.gx===full.gx&&g.gz===full.gz&&g.structure===full.structure})
  }
 }
 // One actual selected slab ray and unmodified full-world ray.
 for(const a of [0,Math.PI/2,Math.PI,-Math.PI/2,.7,-.9])for(const margin of [-.1,.35,.8,4,9])for(const yDelta of [.1,b.h*.5,b.h+.5])for(const rise of [0,1.2,-.7]){
   const sn=Math.sin(a),cs=Math.cos(a),length=7.53,x=b.x+sn*(Math.hypot(hw,hd)*.75+margin),z=b.z-cs*(Math.hypot(hw,hd)*.75+margin),y=b.y+yDelta
   const one=boomOne.boomLength({x,z},sn,cs,y,rise,length),full=original.boomLength({x,z},sn,cs,y,rise,length)
   if(one<length)counts.boomLimited++;else counts.boomClear++
   if(one===full)counts.fullBoomEqual++
   camera.push({serial:b.serial,owner:id,x,z,sn,cs,y,rise,length,one,full})
 }
}
// Actual source bodyWallCandidates at ALL original 16x16 subcells (not a
// reconstructed mask oracle). Candidate list remains exact source order.
for(let id=0;id<324;id++){
 const cx=id%18*120-1080,cz=Math.floor(id/18)*120-1080,tile=blocks.chunks[id],rows=[]
 for(let j=0;j<16;j++){
  let bits=0
  for(let i=0;i<16;i++){
   const x=cx+7.5*(i+.5),z=cz+7.5*(j+.5),v=original.bodyWallCandidates(x,z)
   assert(v.length===0||v===tile.nearby)
   if(v.length)bits|=1<<i
  }
  rows.push(bits)
 }
 masks.push({id,rows,nearby:tile.nearby.map(b=>b.serial)})
}
assert(counts.rounded>0&&counts.negativeCorner>0&&counts.face>0&&counts.tip>0&&counts.boomLimited>0&&counts.boomClear>0)
const oracle={hashes,family,profiled:all.filter(b=>rockProfile(b)!=null).map(b=>b.serial),walls,occupancy,floors,camera,masks,counts}
fs.writeFileSync(out,JSON.stringify(oracle),{flag:'wx'})
const hex=v=>{const b=Buffer.alloc(8);b.writeDoubleLE(v);return '0x'+b.readBigUInt64LE().toString(16).padStart(16,'0')}
const lines=family.map(r=>'        .init(serial:'+r.serial+',owner:'+r.owner+',area:'+r.area+',words:['+['x','y','z','w','d','h','top'].map(k=>hex(r[k])).join(',')+']),')
fs.writeFileSync(sealOut,'// Generated by pinned original rockProfile() from exact original source, not a kind whitelist.\nimport Foundation\nstruct CityNullRockProof {\n    let serial,owner,area:Int; let words:[UInt64]\n    static let sourceRevision="9c9b6057e748332cb172de3b7a96a4158debb9c6"\n    static let sourceTree="b6ee798ba74c022ec92094864d083bbe56fb7cd1"\n    static let records:[Self]=[\n'+lines.join('\n')+'\n    ]\n}\n',{flag:'wx'})
console.log(JSON.stringify({nullRocks:family.length,profiled:oracle.profiled.length,walls:walls.length,occupancy:occupancy.length,floors:floors.length,camera:camera.length,masks:masks.length,counts}))
