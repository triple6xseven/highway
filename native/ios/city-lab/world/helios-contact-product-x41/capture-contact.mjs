// Whole source tile 132 contact census. This is diagnostic/source data,
// deliberately NOT CityTileArchive and NOT a player residency capability.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const here=fileURLToPath(new URL('.',import.meta.url)),root=fileURLToPath(new URL('../../../../../',import.meta.url))
const flag=process.argv[2];assert(['--write','--check'].includes(flag)&&process.argv.length===3)
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
const work=await mkdtemp(join(tmpdir(),'x41-marble-source-')),hash=data=>createHash('sha256').update(data).digest('hex')
const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
try{
 const tar=join(work,'source.tar');git('archive','-o',tar,pin,...paths);execFileSync('tar',['-xf',tar,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
 const [a,b,d,w,s,c,tr,g]=await Promise.all(['atlas','blocks','drive','walls','street-plan','curbs','trails','climbs'].map(n=>import(pathToFileURL(join(work,'src/city',n+'.js')).href)))
 const id=132,t=b.chunks[id],ox=t.x-60,oz=t.z-60,near=t.nearby
 assert.deepEqual([ox,oz,a.region(t.x,t.z)],[-360,-240,3]);assert(!t.floorRamps?.length&&!t.heliosPool)
 assert.deepEqual(near.map(o=>o.serial),[322,323,324,325]);assert(near.every(o=>o.kind==='marble'&&o.area===3&&!o.mouthRail))
 assert(c.paved(t.x,t.z)&&!tr.trailAt(t.x,t.z)&&!g.gateTile(t.x,t.z))
 const parent=JSON.parse(await readFile(join(here,'../helios-expansion-data-x36/terrain-helios-13.json'))),p=parent.tiles.find(x=>x.id===133)
 const prev=Buffer.from(p.heights,'base64'),height=Buffer.alloc(41*41*4)
 for(let j=0;j<=40;j++)for(let i=0;i<=40;i++){
   const x=ox+i*3,z=oz+j*3,index=((z+1080)/3)*720+(x+1080)/3,h=a.heights[index]
   assert.equal(h,a.elevation(x,z));height.writeFloatLE(h,4*(j*41+i))
   if(i===40)assert.equal(height.readUInt32LE(4*(j*41+i)),prev.readUInt32LE(4*j*41))
 }
 const probes={cells:0,hairpinBranch:0,regularStreetEqual:0,sloped:0,positiveCurbs:0,roofSupports:0,volumeHits:0,volumeMisses:0,wallHits:0,wallMisses:0,roundedTowerFalse:0}
 const wallBins=[],streetBins=[]
 for(let j=0;j<16;j++)for(let i=0;i<16;i++){
   const x=ox+(i+.5)*7.5,z=oz+(j+.5)*7.5
   wallBins.push(w.bodyWallCandidates(x,z).map(o=>o.serial))
 }
 for(let j=0;j<6;j++)for(let i=0;i<6;i++){
   const x=ox+(i+.5)*20,z=oz+(j+.5)*20
   streetBins.push(s.contactsAt(x,z).map(o=>o.id))
 }
 const streetIDs=[...new Set([...s.districts[id].map(o=>o.id),...streetBins.flat()])].sort((a,b)=>a-b)
 const oldStreet=new Set(parent.streetRecords.map(r=>r.id))
 assert([2250,9462,9463,2248,2249].every(v=>streetIDs.includes(v)&&!oldStreet.has(v)))
 const floor=[],volume=[],wall=[]
 for(let j=0;j<40;j++)for(let i=0;i<40;i++)for(const [dx,dz] of [[.375,.75],[2.25,2.625]]){
   const x=ox+i*3+dx,z=oz+j*3+dz,h=a.elevation(x,z),g={},f=d.floorAt(x,z,h+.2)
   a.elevationGradient(x,z,g);assert.equal(f.structure,null);assert.equal(f.ramp,null);assert.deepEqual([f.y,f.gx,f.gz],[h,g.gx,g.gz])
   const street=a.street(x,z),regular=Math.min(Math.abs(x-120*Math.round(x/120)),Math.abs(z-120*Math.round(z/120))),curb=c.curbHeight(x,z)
   assert.equal(street,regular)
   probes.cells++;if(Math.abs(a.wrap(x+480))<180)probes.hairpinBranch++
   probes.regularStreetEqual++;if(Math.abs(g.gx)+Math.abs(g.gz)>1e-8)probes.sloped++
   if(curb>0)probes.positiveCurbs++
 }
 function hit(o,x,z,altitude,azimuth){
   let px=x,pz=z,writes=0
   const player={prototype:0,altitude,azimuth,mx:0,mz:0,airV:0,dynamics:{yawRate:0}}
   Object.defineProperties(player,{x:{get:()=>px,set:v=>{px=v;writes++}},z:{get:()=>pz,set:v=>{pz=v;writes++}}})
   w.walls({player},altitude,[o]);assert([0,2].includes(writes));assert.equal(player.altitude,altitude)
   return {hit:writes>0,px,pz}
 }
 const shapeMutants=[]
 for(const o of near){
   const hw=o.w*.5,hd=o.d*.5
   for(const [x,z] of [[o.x,o.z],[o.x+hw,o.z],[o.x+hw+1e-7,o.z],[o.x+hw-1e-7,o.z+hd-1e-7],[o.x+hw,o.z+hd],[o.x-hw,o.z-hd]]){
     for(const altitude of [o.top-.27-1e-8,o.top-.27,o.top-.27+1e-8,o.top+.4]){
       const f=d.floorAt(x,z,altitude);if(f.structure){assert.equal(f.structure,o);probes.roofSupports++}
       floor.push({x,z,altitude,y:f.y,gx:f.gx,gz:f.gz,serial:f.structure?.serial??null})
     }
     for(const y of [o.y-1e-8,o.y,o.y+1e-8,(o.y+o.top)/2,o.top-1e-8,o.top,o.top+1e-8])for(const margin of [0,.94,2.5,5]){
       const actual=b.insideSolid(x,y,z,margin);if(actual)probes.volumeHits++;else probes.volumeMisses++
       volume.push({x,y,z,margin,hit:actual})
     }
   }
   for(const dx of [0,hw+1.14-.02,hw+1.14+.02,hw+1.14+.1,hw+1.14+.22])for(const dz of [0,hd+2.38-.01,hd+2.38+.01])for(const yaw of [0,Math.PI/4,-Math.PI/3])for(const altitude of [o.y-1.35,o.y+.1,o.top-.035-1e-7,o.top-.035]){
     const x=o.x+dx,z=o.z+dz,candidate=w.bodyWallCandidates(x,z).includes(o)
     const actual=candidate?hit(o,x,z,altitude,yaw):{hit:false,px:x,pz:z}
     if(actual.hit)probes.wallHits++;else probes.wallMisses++
     wall.push({serial:o.serial,x,z,altitude,azimuth:yaw,candidate,...actual})
   }
   // Source applies .21m trim to tower only. Relabeling marble loses
   // physical geometry even though both source shapes are rectangular.
   const x=o.x+hw+1.14+.1,z=o.z,altitude=o.y+.1
   assert(w.bodyWallCandidates(x,z).includes(o))
   const actual=hit(o,x,z,altitude,0),tower=hit({...o,kind:'tower'},x,z,altitude,0)
   assert(!actual.hit&&tower.hit);probes.roundedTowerFalse++
   shapeMutants.push({serial:o.serial,x,z,altitude,azimuth:0,actual,tower})
 }
 const seamGradient=[]
 for(let j=1;j<40;j++){
   const x=-239.6,z=oz+3*j+.25,g={}
   a.elevationGradient(x,z,g)
   const f=d.floorAt(x,z,a.elevation(x,z)+.2);assert.equal(f.structure,null);assert.equal(f.ramp,null);assert.equal(f.gx,g.gx)
   const left=a.elevation(x-1,z),clamped=a.elevation(-240,z),right=a.elevation(x+1,z)
   assert.equal(g.gx,(right-left)*.5)
   if(left!==clamped)seamGradient.push({x,z,left,right,actualGX:g.gx,clampedGX:(right-clamped)*.5})
 }
 assert(seamGradient.length>10)
 const curbBoundary=[-249,-250.43,-251,-252].map(x=>({x,z:-180,h:c.curbHeight(x,-180)}))
 assert.equal(curbBoundary[0].h,0);assert(curbBoundary[2].h>.2)
 assert(probes.positiveCurbs>100&&probes.roofSupports>0&&probes.wallHits>0&&probes.volumeHits>0)
 const source={pin,tree,semantic:'diagnostic only; not a player archive or resident tile',id,origin:[ox,oz],region:3,heights:height.toString('base64'),
   staticNearby:near,streetOwned:s.districts[id].map(o=>o.id),streetRecords:streetIDs.map(i=>s.sites[i]),wallBins,streetBins,
   floor,volume,wall,shapeMutants,seamGradient,curbBoundary,probes}
 const bytes=Buffer.from(JSON.stringify(source)+'\n'),path=join(here,'marble132.source.json')
 if(flag==='--write')await writeFile(path,bytes)
 else assert.deepEqual(await readFile(path),bytes,'source census changed')
 console.log('X41_MARBLE_SOURCE_CENSUS',JSON.stringify({sha256:hash(bytes),bytes:bytes.length,heightWords:41*41,sharedSeamWords:41,
    static:near.length,streetOwned:s.districts[id].length,streetRecords:streetIDs.length,newStreetRecords:streetIDs.filter(id=>!oldStreet.has(id)).length,
    wallBins:wallBins.length,streetBins:streetBins.length,floor:floor.length,volume:volume.length,wall:wall.length,gradientClampMutants:seamGradient.length,...probes}))
}finally{await rm(work,{recursive:true,force:true})}
