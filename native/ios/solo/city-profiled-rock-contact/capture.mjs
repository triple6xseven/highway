import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const root=path.resolve(process.argv[2]),out=process.argv[3],sealOut=process.argv[4]
const url=n=>pathToFileURL(path.join(root,'src/city',n)).href
const hashes={}
const expectedHashes={'walls.js':'ecf3b3fa5323e1b520a28a527859aa4c00a11714b08f329984886e7a8d4ae1f1','blocks.js':'555e8bb98b107ae8b3a3dbd708f800567c400983940f7ac34290f0794b37300c','rock-footprints.js':'f77402b07e631241d47a7fe32b230571d8c5979650be6035629df404e4ee2b59','column-profile.js':'002d054e0259b9aadbb1d456390b7b43f110fc239f2b256075fd6d4cbe6853a9','drive.js':'b08b25d4bff48f1cce9f7540828c484496f151a34b62f0e989ab242807dc43b7','atlas.js':'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2','biomes.js':'ec2900576807a496bdf2b5c1015025faeddc43c859320770e0220c55569357ae'}
for(const [n,expected] of Object.entries(expectedHashes)){
 hashes[n]=createHash('sha256').update(fs.readFileSync(path.join(root,'src/city',n))).digest('hex')
 assert.equal(hashes[n],expected,n)
}
const original=await import(url('walls.js')),blocks=await import(url('blocks.js')),atlas=await import(url('atlas.js'))
const rock=await import(url('rock-footprints.js')),{columnShape}=await import(url('column-profile.js')),{localBiome}=await import(url('biomes.js')),{City,floorAt}=await import(url('drive.js')),{setWeather}=await import(pathToFileURL(path.join(root,'src/conditions.js')).href)
const all=blocks.obstacles.filter(b=>b.kind==='rock'),profiled=all.filter(b=>rock.rockProfile(b)!=null),nulls=all.filter(b=>rock.rockProfile(b)==null)
assert(all.length===147&&profiled.length===110&&nulls.length===37)
const family=profiled.map(b=>{const profile=rock.rockProfile(b),biome=localBiome(b.x,b.z,.16+.51*atlas.hash(b.serial+684))?.id??null;return {serial:b.serial,owner:blocks.chunkIndex(b.x,b.z),area:b.area,nearby:blocks.chunks.filter(c=>c.nearby.includes(b)).map(c=>blocks.chunkIndex(c.x,c.z)),x:b.x,y:b.y,z:b.z,w:b.w,d:b.d,h:b.h,top:b.top,family:profile.spurs?'lyra':biome==='fen'?'fen':'orchid',profile}})
assert(family.every(r=>r.nearby.length===1&&r.nearby[0]===r.owner))
const n=family.reduce((r,p)=>(r[p.family]=(r[p.family]??0)+1,r),{});assert.deepEqual(n,{orchid:58,fen:17,lyra:35})
const spurShape=columnShape(5)
function version(name,edits,tail){
 let s=fs.readFileSync(path.join(root,'src/city',name),'utf8')
 for(const [a,b] of edits){assert.equal(s.split(a).length,2,a);s=s.replace(a,b)}
 s=s.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>"from '"+new URL(p,url(name)).href+"'")
 return import('data:text/javascript;base64,'+Buffer.from(s+'\n'+tail).toString('base64'))
}
// Raw source strike arguments, with undefined optional material/vertical
// parameters preserved by explicit boolean fields rather than invented top.
const observed=await version('walls.js',[
 ['function strike(game,nx,nz,depth,forward,right,low,high,length,width,solid,bottom,top){','function strike(game,nx,nz,depth,forward,right,low,high,length,width,solid,bottom,top){\n  __hits.push({nx,nz,depth,forward,right,low,high,hasSolid:solid!==undefined,hasVertical:bottom!==undefined||top!==undefined});']
],'let __hits=[];export function collect(){const h=__hits;__hits=[];return h}')
// Record actual branch in the original function, not an inferred profile family.
// Compare this observer against the unmodified original call on every probe.
const branchRock=await version('rock-footprints.js',[
 ['if(bottom<b.top-.035&&coreContact(out,p,b,bottom,x,z,s,c,length,width,radius))return true','if(bottom<b.top-.035&&coreContact(out,p,b,bottom,x,z,s,c,length,width,radius)){__part=0;return true}'],
 ['if(columnContact(out,spurShape,v.h,v.r,0,bottom-b.y,x-v.x,z-v.z,s,c,length,width,radius))return true','if(columnContact(out,spurShape,v.h,v.r,0,bottom-b.y,x-v.x,z-v.z,s,c,length,width,radius)){__part=1+p.spurs.indexOf(v);return true}']
],'let __part=-1;export function component(){const a=__part;__part=-1;return a}')
const insideOne=await version('blocks.js',[['const obstacles=solidsAt(x,z)','const obstacles=__one??solidsAt(x,z)']],'let __one=null;export function focusOne(s){__one=[s]}')
const boomOne=await version('walls.js',[['const obstacles=solidsAt(p.x-sn*length*.5,p.z+cs*length*.5)','const obstacles=__one??solidsAt(p.x-sn*length*.5,p.z+cs*length*.5)']],'let __one=null;export function focusOne(s){__one=[s]}')
const floorObserver=await version('drive.js',[['const tile=chunks[chunkIndex(x,z)],slabs=tile.nearby','const tile=chunks[chunkIndex(x,z)],slabs=__one??tile.nearby']],'let __one=null;export function focusOne(s){__one=[s]}')
const priorObserver=await version('drive.js',[['const ground=elevation(x,z)','const ground=__prior'],['const tile=chunks[chunkIndex(x,z)],slabs=tile.nearby','const tile=chunks[chunkIndex(x,z)],slabs=__one']],'let __one=[],__prior=0;export function focusOne(s,p){__one=[s];__prior=p}')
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
const walls=[],occupancy=[],floors=[],priorFloors=[],camera=[],masks=[]
const counts={core:0,spur:0,clear:0,tip:0,projection:0,negativeRect:0,positiveOutsideRect:0,rockFloor:0,roofCorners:0,fullFloorSame:0,boomLimited:0,boomClear:0,fullBoomEqual:0,spurAboveNominal:0,spurCases:[0,0,0,0],spurIDs:{}}
const R=.135,L=2.38-R,W=1.14-R,wrap=atlas.wrap
function wall(b,x,z,a,mx,mz,y,yaw,cool,group){
 x=wrap(x);z=wrap(z)
 const old=input(x,z,y,a,mx,mz,yaw,cool),g=hydrate(old),twin=hydrate(old)
 observed.walls(g,y,[b]);original.walls(twin,y,[b]);assert.deepEqual(state(g),state(twin),'observer altered original source')
 const hits=observed.collect();assert(hits.length<=1)
 const expected=state(twin),hit=hits[0]??null
 const sx=wrap(x-b.x),sz=wrap(z-b.z),s=Math.sin(a),c=Math.cos(a),u={},v={},p=rock.rockProfile(b)
 const narrow=rock.rockContact(u,p,b,y,sx,sz,s,c,L,W,R),observer=branchRock.rockContact(v,p,b,y,sx,sz,s,c,L,W,R),part=branchRock.component();assert(narrow===observer);if(narrow)assert.deepEqual(u,v)
 if(hit){assert(narrow&&part>=0&&hit.nx===u.nx&&hit.nz===u.nz&&hit.depth===u.depth&&!hit.hasSolid&&!hit.hasVertical);counts[part===0?'core':'spur']++;if(part>0){counts.spurCases[part-1]++;counts.spurIDs[b.serial]=(counts.spurIDs[b.serial]??0)+1;if(y>=b.top-.035)counts.spurAboveNominal++}}
 else counts.clear++
 const tip=!!hit&&(expected.body.bankRate!==0||expected.body.endRate!==0),projection=!!hit&&expected.body.mx===old.body.mx&&expected.body.mz===old.body.mz&&expected.body.yawRate===old.body.yawRate
 if(tip)counts.tip++;if(projection)counts.projection++
 const ex=R+L*Math.abs(s)+W*Math.abs(c),ez=R+L*Math.abs(c)+W*Math.abs(s),hw=b.w*.5,hd=b.d*.5
 const rect=y+1.35>b.y&&y<b.top-.035&&hw+ex>Math.abs(sx)&&hd+ez>Math.abs(sz)&&L+R+Math.abs(s)*hw+Math.abs(c)*hd>Math.abs(sx*s-sz*c)&&W+R+Math.abs(c)*hw+Math.abs(s)*hd>Math.abs(sx*c+sz*s)
 if(rect&&!hit)counts.negativeRect++;if(!rect&&hit)counts.positiveOutsideRect++
 walls.push({serial:b.serial,owner:blocks.chunkIndex(b.x,b.z),input:old,expected,hit,part:hit?part:null,tip,projection,rect,group})
}
function support(p,nx,nz){const X=Math.abs(nx),Z=p.ratio*Math.abs(nz);return Math.max(X,Z,Math.SQRT1_2*(X+Z))}
for(const b of profiled){
 const id=blocks.chunkIndex(b.x,b.z),p=rock.rockProfile(b),hw=b.w*.5,hd=b.d*.5
 insideOne.focusOne(b);floorObserver.focusOne(b);boomOne.focusOne(b)
 // Exact cardinal and octagonal diagonal surfaces across both taper bands,
 // plus deliberate rectangular false positives near high corners.
 for(const a of [0,Math.PI/2,-.8,.45,Math.PI])for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1],[Math.SQRT1_2,Math.SQRT1_2],[-Math.SQRT1_2,Math.SQRT1_2]]){
  const extent=R+L*Math.abs(Math.sin(a)*nx-Math.cos(a)*nz)+W*Math.abs(Math.cos(a)*nx+Math.sin(a)*nz)
  for(const ht of [.01,.54,.88,.99]){
   const rad=ht<=p.split?p.base+(p.middle-p.base)*ht/p.split:p.middle+(p.end-p.middle)*(ht-p.split)/(1-p.split)
   for(const d of [-.12,.24]){
    const dist=rad*support(p,nx,nz)+extent-d,x=b.x+nx*dist,z=b.z+nz*dist
    for(const v of [-2,28])wall(b,x,z,a,-nx*v+nz*.8,-nz*v-nx*.8,b.y+b.h*ht,.15,v===28?.1:0,'profileSweep')
   }
  }
 }
 for(const sx of [-1,1])for(const sz of [-1,1])for(const k of [.4,.8,1.05]){
  for(const ht of [.5,.9])wall(b,b.x+sx*hw*k,b.z+sz*hd*k,Math.PI/7,-sx*41,-sz*41,b.y+ht*b.h,.13,0,'radiusVersusBox')
 }
 for(const y of [b.y-1.36,b.y-1.35,b.y-1.34,b.top-.036,b.top-.035,b.top-.034,b.top+.01,b.top+.069*b.h,b.top+.071*b.h])
  wall(b,b.x,b.z,0,-5,0,y,0,0,'vertical')
 // Actual source spur positive/negative outcomes at each pentagonal flank.
 // Do not assume a spur is reachable where core wins first.
 for(const v of p.spurs??[]){
  for(const ht of [.04,.38,.72,.95,1.01])for(const a of [0,.9,-1.7])for(let i=0;i<5;i++){
   const [nx,nz]=spurShape.points[i],rad=v.r*Math.max(0,1-ht),ex=R+L*Math.abs(Math.sin(a)*nx-Math.cos(a)*nz)+W*Math.abs(Math.cos(a)*nx+Math.sin(a)*nz)
   for(const d of [.15,-.15])wall(b,b.x+v.x+nx*(rad+ex-d),b.z+v.z+nz*(rad+ex-d),a,-nx*18,-nz*18,b.y+v.h*ht,.2,0,'spurSweep')
  }
 }
 for(const fx of [-.65,-.5,-.35,-.2,0,.2,.35,.5,.65])for(const fz of [-.65,-.5,-.35,-.2,0,.2,.35,.5,.65]){
  const x=b.x+fx*b.w,z=b.z+fz*b.d,dx=wrap(x-b.x),dz=wrap(z-b.z),crown=rock.rockTopContains(b,dx,dz),rect=Math.abs(dx)<=hw&&Math.abs(dz)<=hd
  for(const margin of [0,.01,2.5])for(const y of [b.y,b.y+.001,b.y+b.h*.55,b.top-.001,b.top]){
   const one=insideOne.insideSolid(x,y,z,margin,false),placed=insideOne.insideSolid(x,y,z,margin,true);assert(one===placed)
   occupancy.push({serial:b.serial,owner:id,x,z,y,margin,one,placed,full:blocks.insideSolid(x,y,z,margin,false)})
  }
  for(const altitude of [b.top-.28,b.top-.27,b.top-.26,b.top+1,0]){
   const prior=atlas.elevation(x,z),g=floorObserver.floorAt(x,z,altitude),full=floorAt(x,z,altitude),kind=g.structure===b?'rock':g.structure?'other':g.ramp?'ramp':'terrain'
   const fullMatches=g.y===full.y&&g.gx===full.gx&&g.gz===full.gz&&g.structure===full.structure
   if(g.structure===b)counts.rockFloor++;if(rect&&!crown)counts.roofCorners++;if(fullMatches)counts.fullFloorSame++
   floors.push({serial:b.serial,owner:id,x,z,altitude,prior,selected:g.structure===b,y:g.y,gx:g.gx,gz:g.gz,kind,fullMatches,crown,rect})
  }
  // Pure original slab decision at strict previous floor: at, above, below.
  for(const prior of [b.top-.01,b.top,b.top+.01]){
   priorObserver.focusOne(b,prior);const g=priorObserver.floorAt(x,z,b.top+1)
   priorFloors.push({serial:b.serial,x,z,prior,altitude:b.top+1,selected:g.structure===b,crown,rect})
  }
 }
 // Real original full-world camera, independent of candidate shape port.
 for(const a of [0,Math.PI/2,Math.PI,-Math.PI/2,.7,-.9])for(const margin of [-.1,.35,1.5,4,9])for(const yDelta of [.1,b.h*.5,b.h+.5])for(const rise of [0,1.2,-.7]){
   const sn=Math.sin(a),cs=Math.cos(a),length=7.53,x=b.x+sn*(Math.hypot(hw,hd)*.75+margin),z=b.z-cs*(Math.hypot(hw,hd)*.75+margin),y=b.y+yDelta
   const one=boomOne.boomLength({x,z},sn,cs,y,rise,length),full=original.boomLength({x,z},sn,cs,y,rise,length)
   if(one<length)counts.boomLimited++;else counts.boomClear++
   if(one===full)counts.fullBoomEqual++
   camera.push({serial:b.serial,owner:id,x,z,sn,cs,y,rise,length,one,full})
 }
}
for(let id=0;id<324;id++){
 const cx=id%18*120-1080,cz=Math.floor(id/18)*120-1080,tile=blocks.chunks[id],rows=[]
 for(let j=0;j<16;j++){
  let bits=0;for(let i=0;i<16;i++){
   const x=cx+7.5*(i+.5),z=cz+7.5*(j+.5),v=original.bodyWallCandidates(x,z);assert(v.length===0||v===tile.nearby);if(v.length)bits|=1<<i
  }rows.push(bits)
 }
 masks.push({id,rows,nearby:tile.nearby.map(b=>b.serial)})
}
assert(counts.core>0&&counts.spur>0&&counts.clear>0&&counts.negativeRect>0&&counts.positiveOutsideRect>0&&counts.tip===0&&counts.rockFloor>0&&counts.roofCorners>0&&counts.spurCases.every(c=>c>0))
const oracle={hashes,family,nulls:nulls.map(b=>b.serial),walls,occupancy,floors,priorFloors,camera,masks,counts}
fs.mkdirSync(out)
const records=[]
function emit(name,value){const data=JSON.stringify(value);fs.writeFileSync(path.join(out,name),data,{flag:'wx'});records.push({name,sha256:createHash('sha256').update(data).digest('hex')})}
emit('meta.json',{hashes,family,nulls:oracle.nulls,masks,counts})
for(const key of ['walls','occupancy','floors','priorFloors','camera']){
 const rows=oracle[key],chunk=6000
 for(let i=0;i<rows.length;i+=chunk)emit(`${key}-${String(i/chunk).padStart(3,'0')}.json`,rows.slice(i,i+chunk))
}
fs.writeFileSync(path.join(out,'files.json'),JSON.stringify(records),{flag:'wx'})
const hex=v=>{const b=Buffer.alloc(8);b.writeDoubleLE(v);return '0x'+b.readBigUInt64LE().toString(16).padStart(16,'0')}
const words=a=>'['+a.map(hex).join(',')+']'
const lines=family.map(r=>{const p=r.profile;return '        .init(serial:'+r.serial+',owner:'+r.owner+',area:'+r.area+',family:.'+r.family+',geometry:'+words(['x','y','z','w','d','h','top'].map(k=>r[k]))+',profile:'+words([p.ratio,p.base,p.middle,p.end,p.split,...p.axes])+',spurs:'+words((p.spurs??[]).flatMap(v=>[v.x,v.z,v.r,v.h]))+'),'} )
fs.writeFileSync(sealOut,'// Generated by pinned original rockProfile() and columnShape(5); not a kind whitelist.\nimport Foundation\nstruct CityProfiledRockProof {\n    enum Family {case orchid,fen,lyra}\n    let serial,owner,area:Int; let family:Family\n    let geometry,profile,spurs:[UInt64]\n    static let sourceRevision="9c9b6057e748332cb172de3b7a96a4158debb9c6"\n    static let sourceTree="b6ee798ba74c022ec92094864d083bbe56fb7cd1"\n    static let pentagonPoints:[UInt64]='+words(spurShape.points.flat())+'\n    static let pentagonFaces:[UInt64]='+words(spurShape.faces.flat())+'\n    static let pentagonApothem=Double(bitPattern:'+hex(spurShape.apothem)+')\n    static let q=Double(bitPattern:'+hex(Math.SQRT1_2)+')\n    static let records:[Self]=[\n'+lines.join('\n')+'\n    ]\n}\n',{flag:'wx'})
console.log(JSON.stringify({profiled:family.length,nullRejected:nulls.length,classes:n,walls:walls.length,occupancy:occupancy.length,floors:floors.length,priorFloors:priorFloors.length,camera:camera.length,masks:masks.length,counts}))
