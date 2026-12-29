import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const out=process.argv[2];assert(out&&process.argv.length===3)
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
assert.equal(git('rev-parse',pin+':src'),tree)
const work=await mkdtemp(join(tmpdir(),'x44-geometry-'))
const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
try{
 const arc=join(work,'source.tar');git('archive','-o',arc,pin,...paths);execFileSync('tar',['-xf',arc,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
 const [a,b,d,c,w,s]=await Promise.all(['atlas','blocks','drive','curbs','walls','street-plan'].map(n=>import(pathToFileURL(join(work,'src/city',n+'.js')).href)))
 const fixture=JSON.parse(await readFile(new URL('./terrain-asterion-36.json',import.meta.url))),scope=fixture.tiles.map(t=>t.id),region=fixture.tiles.filter(t=>t.region===3),positions=[],bins=[],floors=[],volumes=[]
 let changedStreet=0
 function position(x,z){
   assert(scope.includes(b.chunkIndex(x,z)))
   const elevation=a.elevation(x,z),g={},altitude=elevation+.2,f=d.floorAt(x,z,altitude)
   a.elevationGradient(x,z,g);assert.equal(f.ramp,null);assert(f.structure===null||Number.isInteger(f.structure.serial),"unqualified special floor")
   const required=[...new Set([[x,z],[x-1,z],[x+1,z],[x,z-1],[x,z+1]].map(([x,z])=>b.chunkIndex(x,z)))].sort((a,b)=>a-b)
   const resident=required.filter(id=>scope.includes(id)),street=a.street(x,z),ordinary=Math.min(Math.abs(x-120*Math.round(x/120)),Math.abs(z-120*Math.round(z/120)))
   if(street!==ordinary)changedStreet++
   positions.push({x,z,elevation,gx:g.gx,gz:g.gz,altitude,floorY:f.y,floorGX:f.gx,floorGZ:f.gz,serial:f.structure?.serial??null,street,curb:c.curbHeight(x,z),
      owner:b.chunkIndex(x,z),resident,gradientAvailable:resident.length===required.length})
 }
 for(const t of region){
   const {x,z,id}=t
   for(let j=0;j<40;j++)for(let i=0;i<40;i++)for(const [dx,dz] of [[.375,.75],[2.25,2.625]])position(x+i*3+dx,z+j*3+dz)
   // Real near-seam gradient cases and periodic source grid/curb witnesses.
   for(let k=0;k<40;k++)for(const e of [.25,.75]){
     position(x+e,z+k*3+1.5);position(x+120-e,z+k*3+1.5)
     position(x+k*3+1.5,z+e);position(x+k*3+1.5,z+120-e)
   }
   for(const dx of [.4,10.43,11,30,60,109.57,119.6])for(const dz of [1,11,20,60,109,119])position(x+dx+2160,z+dz-2160)
   const wall=[],street=[]
   for(let j=0;j<16;j++)for(let i=0;i<16;i++)wall.push(w.bodyWallCandidates(x+(i+.5)*7.5,z+(j+.5)*7.5).map(o=>o.serial))
   for(let j=0;j<6;j++)for(let i=0;i<6;i++)street.push(s.contactsAt(x+(i+.5)*20,z+(j+.5)*20).map(o=>o.id))
   bins.push({id,wall,street})
 }
 for(const r of fixture.staticRecords.filter(r=>r.area===3)){
   const o=b.obstacles[r.serial],hw=o.w*.5,hd=o.d*.5
   for(const [x,z] of [[o.x,o.z],[o.x+hw,o.z],[o.x+hw+1e-7,o.z],[o.x+hw-1e-7,o.z+hd-1e-7],[o.x+hw,o.z+hd],[o.x-hw,o.z-hd]]){
     const owner=b.chunkIndex(x,z);assert(scope.includes(owner))
     const required=[...new Set([[x,z],[x-1,z],[x+1,z],[x,z-1],[x,z+1]].map(([x,z])=>b.chunkIndex(x,z)))].sort((a,b)=>a-b)
     const resident=required.filter(id=>scope.includes(id))
     for(const altitude of [o.top-.27-1e-8,o.top-.27,o.top-.27+1e-8,o.top+.4]){
       const f=d.floorAt(x,z,altitude);assert.equal(f.ramp,null);assert(f.structure===null||Number.isInteger(f.structure.serial),"unqualified special floor")
       floors.push({x,z,altitude,y:f.y,gx:f.gx,gz:f.gz,serial:f.structure?.serial??null,resident,gradientAvailable:resident.length===required.length})
     }
     for(const y of [o.y-1e-8,o.y,o.y+1e-8,(o.y+o.top)/2,o.top-1e-8,o.top,o.top+1e-8])for(const margin of [0,.94,2.5,5])
       volumes.push({x,z,y,margin,hit:b.insideSolid(x,y,z,margin),owner})
   }
 }
 const counts={positions:positions.length,changedStreet,missingGradient:positions.filter(p=>!p.gradientAvailable).length,curbPositive:positions.filter(p=>p.curb>0).length,
  crossSeamGradient:positions.filter(p=>p.gradientAvailable&&p.resident.length>1).length,bins:bins.length*292,
  floors:floors.length,roof:floors.filter(p=>p.serial!==null).length,volumes:volumes.length,volumeHits:volumes.filter(p=>p.hit).length}
 assert(counts.changedStreet>0&&counts.missingGradient>0&&counts.curbPositive>0&&counts.roof>0)
 const data=JSON.stringify({pin,tree,positions,bins,floors,volumes,counts})+'\n'
 await writeFile(out,data,{flag:'wx'})
 console.log('X44_SOURCE_GEOMETRY',JSON.stringify({sha256:createHash('sha256').update(data).digest('hex'),...counts}))
}finally{await rm(work,{recursive:true,force:true})}
