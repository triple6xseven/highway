// Source-locked read-only contact strips; never a player tile archive.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const fixtures=new URL('./',import.meta.url)
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const hash=b=>createHash('sha256').update(b).digest('hex')
const [mode,probesPath,routePath]=process.argv.slice(2)
assert(['--write','--check'].includes(mode)&&process.argv.length<=5)
assert.equal(git('rev-parse',pin+':src'),tree)
const work=await mkdtemp(join(tmpdir(),'helios-halo-'))
const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
const scope=[133,134,135,136,151,154,169,170,171,187,188,189,190]
const starts=[133,134,135,136,151,154,190]
const pairs=[[133,132],[136,137],[151,150],[154,155],[190,191]]
try{
 const tar=join(work,'source.tar')
 git('archive','-o',tar,pin,...paths)
 execFileSync('tar',['-xf',tar,'-C',work])
 await writeFile(join(work,'package.json'),'{"type":"module"}')
 const load=n=>import(pathToFileURL(join(work,'src','city',n+'.js')).href)
 const [a,b,d,w,s,c,tr,g,r,pools]=await Promise.all(['atlas','blocks','drive','walls','street-plan','curbs','trails','climbs','ramp-walls','helios-pools'].map(load))
 assert.deepEqual([a.cityVersion,b.chunks.length,b.obstacles.length,s.sites.length],[4,324,1369,11310])
 const owner=(x,z)=>b.chunkIndex(x,z)
 const footprint=(x,z)=>[...new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>owner(x+dx,z+dz))))].sort((a,b)=>a-b)
 const startFootprints=starts.map(id=>{
   const t=b.chunks[id],x=t.x+(t.x===180?56:-56),z=t.z
   return {id,x,z,footprint:footprint(x,z),unavailable:footprint(x,z).filter(n=>!scope.includes(n))}
 })
 assert.deepEqual(startFootprints.map(t=>t.unavailable),[[132],[],[],[137],[150],[155],[191]])
 const ring=[...new Set(scope.flatMap(id=>[-19,-18,-17,-1,1,17,18,19].map(n=>id+n)).filter(n=>!scope.includes(n)))].sort((a,b)=>a-b)
 function census(id){
   const t=b.chunks[id]
   return {id,x:t.x,z:t.z,region:a.region(t.x,t.z),static:t.nearby.map(o=>({serial:o.serial,kind:o.kind,area:o.area})),
     pool:t.heliosPool?pools.heliosPools.indexOf(t.heliosPool):null,ramps:(t.floorRamps??[]).map(r=>a.ramps.indexOf(r)),
     paved:c.paved(t.x,t.z),trail:tr.trailAt(t.x,t.z)?.id??null,gate:g.gateTile(t.x,t.z)?.id??null}
 }
 const fullRing=ring.map(census)
 assert.equal(fullRing.length,23)
 const header=112,stride=8+41*5*4,pack=Buffer.alloc(header+pairs.length*stride)
 pack.write('HWHALO1\0',0,'ascii');pack.writeUInt32LE(1,8);pack.writeUInt32LE(4,12)
 pack.writeUInt32LE(pairs.length,16);pack.writeUInt32LE(41,20);pack.writeUInt32LE(5,24)
 pack.writeUInt32LE(9,28);pack.write(pin,32,'ascii');pack.write(tree,72,'ascii')
 const previous=await readFile(new URL('../helios-expansion-data-x36/terrain-helios-13.json',import.meta.url))
 assert.equal(hash(previous),'deb576054d5169a6f94f14c9ceabe10b6a41458347eb647f69ec29713f450529')
 const prior=JSON.parse(previous),strips=[],probes=[],known=new Map()
 for(const [k,[center,id]] of pairs.entries()){
   const t=b.chunks[id],parent=b.chunks[center],z0=t.z-60,sg=Math.sign(t.x-parent.x),edge=(t.x+parent.x)/2
   const x0=sg<0?edge-12:edge,off=header+k*stride
   pack.writeUInt16LE(center,off);pack.writeUInt16LE(id,off+2);pack.writeInt16LE(x0,off+4);pack.writeInt16LE(z0,off+6)
   for(let j=0;j<=40;j++)for(let i=0;i<5;i++){
     const x=x0+3*i,z=z0+3*j,h=a.elevation(x,z)
     const wordIndex=((j+(Math.floor(id/18)*40))%720)*720+((x+1080)/3)%720
     assert.equal(h,a.heights[wordIndex])
     pack.writeFloatLE(h,off+8+4*(j*5+i))
   }
   const old=Buffer.from(prior.tiles.find(t=>t.id===center).heights,'base64')
   // All 41 Float32 words at each interface with the sealed schema 3 owner.
   for(let j=0;j<41;j++)assert.equal(pack.readUInt32LE(off+8+4*(j*5+(sg<0?4:0))),
     old.readUInt32LE(4*(j*41+(sg<0?0:40))))
   const feature=census(id);assert(feature.paved&&feature.trail===null&&feature.gate===null&&feature.pool===null&&!feature.ramps.length)
   // Real 9 m foreign strip starts on road. At least 10.43 m to source
   // raised curb, independently of longitudinal position.
   assert(9<60-c.curb.edge)
   // Prove all slab bounds (including maximum existing insideSolid margin)
   // are disjoint from the strip; broadphase may still name them.
   const band=[Math.min(edge,edge+sg*9),Math.max(edge,edge+sg*9)]
   for(const o of t.nearby){
     assert(['marble','tower'].includes(o.kind)&&!o.mouthRail)
     assert(o.x+o.w/2+5<band[0]||o.x-o.w/2-5>band[1])
   }
   const wallBins=[],streetBins=[]
   for(let j=0;j<16;j++)for(const i of sg<0?[14,15]:[0,1]){
     const x=t.x-60+(i+.5)*7.5,z=z0+(j+.5)*7.5
     wallBins.push({i,j,ids:w.bodyWallCandidates(x,z).map(o=>o.serial)})
   }
   for(let j=0;j<6;j++){
     const i=sg<0?5:0,x=t.x-60+(i+.5)*20,z=z0+(j+.5)*20
     streetBins.push({i,j,ids:s.contactsAt(x,z).map(o=>o.id)})
   }
   const streetIDs=[...new Set(streetBins.flatMap(b=>b.ids))].sort((a,b)=>a-b)
   const record={center,id,x0,z0,edge,sg,feature,wallBins,streetBins,staticRecords:t.nearby,streetRecords:streetIDs.map(id=>s.sites[id])}
   strips.push(record);known.set(center,{...record,off})
 }
 function sample(cx,cz,x,z){
   const Cx=a.wrap(cx),Cz=a.wrap(cz),X=a.wrap(x),Z=a.wrap(z)
   const P=known.get(owner(cx,cz));assert(P&&owner(x,z)===P.id&&X>=Cx-9&&X<=Cx+9&&Z>=Cz-9&&Z<=Cz+9)
   const wx=a.wrap(x),wz=a.wrap(z),u=(wx+1080)/3,v=(wz+1080)/3,I=Math.floor(u),J=Math.floor(v)
   const i=I-(P.x0+1080)/3,j=J-(P.z0+1080)/3,A=u-I,B=v-J
   assert(i>=0&&i<4&&j>=0&&j<40)
   const h=(dx,dz)=>pack.readFloatLE(P.off+8+4*((j+dz)*5+i+dx))
   const actual=a.elevation(x,z),native=A+B<=1?A*h(1,0)+B*h(0,1)+h(0,0)*(1-A-B):(1-B)*h(1,0)+(1-A)*h(0,1)+(A+B-1)*h(1,1)
   assert(Object.is(actual,native))
   const floor=d.floorAt(x,z,actual+200)
   assert.equal(floor.y,actual);assert(!floor.structure&&!floor.ramp)
   assert(!b.insideSolid(x,actual+.7,z,5)&&!r.rampBlocksStop(x,z,actual))
   assert.equal(c.curbHeight(x,z),0)
   assert.equal(tr.trailAt(wx,wz),null)
   const t=b.chunks[P.id],iWall=Math.floor((wx-(t.x-60))/7.5),jWall=Math.floor((wz-P.z0)/7.5)
   const iStreet=Math.floor((wx-(t.x-60))/20),jStreet=Math.floor((wz-P.z0)/20)
   assert.deepEqual(w.bodyWallCandidates(x,z).map(o=>o.serial),P.wallBins.find(v=>v.i===iWall&&v.j===jWall).ids)
   assert.deepEqual(s.contactsAt(x,z).map(o=>o.id),P.streetBins.find(v=>v.i===iStreet&&v.j===jStreet).ids)
   probes.push([cx,cz,x,z,actual,c.curbHeight(x,z)])
 }
 // Cover both triangles, exact boundaries, end cells and every swept bin
 // on both sides of each 9 m read-only strip, plus periodic image.
 for(const P of known.values()){
   const {edge,sg,z0}=P
   for(const depth of [sg>0?0:1e-7,.125,1,2.875,3,3.125,4.5,5.975,6,6.125,7.49,7.5,7.51,8.75,9-1e-7]){
     const x=edge+sg*depth,cx=edge-sg*1e-8
     for(let j=0;j<40;j++)for(const o of [1e-6,.375,1.5,2.625,3-1e-6]){
       const z=z0+3*j+o
       sample(cx,z,x,z)
       sample(cx+2160,z-2160,x+2160,z-2160)
     }
   }
 }
 // Initial and actual X36 route poses: conservative current ±9 planner,
 // not a claim that the source requests all corners at zero speed.
 let routeProbes=0
 if(routePath){
   const trace=JSON.parse(await readFile(routePath));assert.deepEqual([trace.pin,trace.tree],[pin,tree])
   for(const route of trace.routes){
     for(const row of [route.start,...route.rows]){
       const P=known.get(owner(row.x,row.z)),need=footprint(row.x,row.z)
       for(const n of need.filter(id=>!scope.includes(id)))assert.equal(n,P?.id)
       if(!P)continue
       for(const dx of [-9,9])for(const dz of [-9,9]){
         const x=row.x+dx,z=row.z+dz
         if(owner(x,z)===P.id){sample(row.x,row.z,x,z);routeProbes++}
       }
     }
   }
 }
 const manifest={schema:1,pin,tree,scope,startFootprints,potentialAllCenterHalo:fullRing,strips,
   packBytes:pack.length,sha256:hash(pack)}
 async function output(name,bytes){
   const dest=new URL(name,fixtures)
   if(mode==='--write')await writeFile(dest,bytes)
   assert((await readFile(dest)).equals(bytes),'corrupt source-locked fixture '+name)
 }
 assert.equal(pack.length,4252)
 assert.equal(hash(pack),'b60206104bce55c67a2ea99afd12fedcf8cea622d243465e432be545a9847a03')
 await output('halo.bin',pack)
 const data=Buffer.from(JSON.stringify(manifest)+'\n')
 assert.equal(data.length,32834)
 assert.equal(hash(data),'fcf2467a59081ba0ae368b93f390cd47e58b016efddc77fcb50d825a74ef02d2')
 await output('census.json',data)
 if(probesPath){
   const raw=Buffer.alloc(probes.length*48)
   probes.forEach((p,i)=>p.forEach((n,j)=>raw.writeDoubleLE(n,48*i+8*j)))
   await writeFile(probesPath,raw)
 }
 console.log('X38_HALO_SOURCE',JSON.stringify({bytes:pack.length,sha256:hash(pack),manifestBytes:data.length,manifestSHA256:hash(data),words:pairs.length*41*5,
  probes:probes.length,routeProbes,startFootprints,fullRing:ring,
  nonemptyWallBins:strips.map(t=>[t.id,t.wallBins.filter(b=>b.ids.length).length]),streetRecords:strips.map(t=>[t.id,t.streetRecords.length])}))
}finally{await rm(work,{recursive:true,force:true})}
