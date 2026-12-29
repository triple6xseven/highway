// Independent witness from the original City's JS graph, not the native archive exporter.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {dirname,join,posix} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const out=process.argv[2];assert(out&&process.argv.length===3,'usage: node export-oracle.mjs /tmp/oracle.json')
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trimEnd()
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
assert.equal(git('rev-parse',pin+':src'),tree)
const work=await mkdtemp(join(tmpdir(),'helios-physics-oracle-'))
try {
 const modules=['atlas','blocks','drive','walls','street-plan','helios-pools']
 // Copy ONLY transitively imported relative JS modules at the exact pin, not assets/media.
 const files=new Set()
 async function stage(path){
   if(files.has(path))return
   assert(path.startsWith('src/')&&path.endsWith('.js'));files.add(path)
   const source=execFileSync('git',['-C',root,'show',pin+':'+path],{encoding:'utf8'})
   await mkdir(join(work,dirname(path)),{recursive:true});await writeFile(join(work,path),source)
   for(const m of source.matchAll(/(?:\bfrom\s*|\bimport\s*)['"](\.[^'"]+\.js)['"]/g))
     await stage(posix.normalize(posix.join(posix.dirname(path),m[1])))
 }
 for(const name of modules)await stage('src/city/'+name+'.js')
 await writeFile(join(work,'package.json'),'{"type":"module"}')
 const [a,b,d,w,s,pools]=await Promise.all(modules.map(n=>import(pathToFileURL(join(work,'src/city',n+'.js')).href)))
 const expanded=[133,134,135,136,151,154,190],scope=[133,134,135,136,151,154,169,170,171,187,188,189,190]
 const positions=[],buckets=[],volumes=[],walls=[],exceptions=[],sourceTiles=[]
 const index=(x,z)=>b.chunkIndex(x,z)
 let nonzeroGradient=0,nonflatStreet=0
 function position(x,z,altitude,label){
   assert(expanded.includes(index(x,z)))
   const elevation=a.elevation(x,z),g={},street=a.street(x,z),f=d.floorAt(x,z,altitude)
   a.elevationGradient(x,z,g);assert(f.ramp==null&&(!f.structure||f.structure.kind==='tower'))
   assert([elevation,street,g.gx,g.gz,f.y,f.gx,f.gz].every(Number.isFinite))
   const needed=[...new Set([[x,z],[x-1,z],[x+1,z],[x,z-1],[x,z+1]].map(([u,v])=>index(u,v)))].sort((a,b)=>a-b)
   const resident=needed.filter(id=>scope.includes(id)),gradientAvailable=resident.length===needed.length
   if(Math.abs(g.gx)+Math.abs(g.gz)>1e-8)nonzeroGradient++
   if(street>1)nonflatStreet++
   positions.push({x,z,altitude,tile:index(x,z),resident,gradientAvailable,elevation,gx:g.gx,gz:g.gz,street,
     serial:f.structure?.serial??null,floorY:f.y,floorGX:f.gx,floorGZ:f.gz,label})
 }
 function bucket(x,z,grid){
   buckets.push({x,z,tile:index(x,z),grid,nearby:b.solidsAt(x,z).map(o=>o.serial),
      walls:w.bodyWallCandidates(x,z).map(o=>o.serial),street:s.contactsAt(x,z).map(o=>o.id)})
 }
 function wall(o,x,z,altitude,azimuth,label){
   const candidate=w.bodyWallCandidates(x,z).includes(o)
   let px=x,pz=z,writes=0
   const player={prototype:0,altitude,azimuth,mx:0,mz:0,airV:0,dynamics:{yawRate:0}}
   Object.defineProperties(player,{x:{get:()=>px,set:v=>{px=v;writes++}},z:{get:()=>pz,set:v=>{pz=v;writes++}}})
   w.walls({player},altitude,candidate?[o]:[]);assert([0,2].includes(writes))
   assert.equal(player.altitude,altitude);assert.equal(player.mx,0);assert.equal(player.mz,0);assert.equal(player.dynamics.yawRate,0)
   walls.push({x,z,tile:index(x,z),altitude,azimuth,serial:o.serial,candidate,hit:writes>0,px,pz,label})
 }
 for(const id of expanded){
   const t=b.chunks[id],ox=t.x-60,oz=t.z-60,solids=t.nearby
   assert(!t.heliosPool&&!t.floorRamps?.length);assert(solids.every(o=>o.kind==='tower'&&o.area===4&&!o.mouthRail))
   sourceTiles.push({id,towers:solids.map(o=>o.serial),streetOwned:s.districts[id].map(o=>o.id)})
   // Both triangles in every 3m cell. Near-edge derivative samples intentionally cross owners.
   for(let j=0;j<40;j++)for(let i=0;i<40;i++)for(const [dx,dz] of [[.375,.75],[2.25,2.625]]){
     const x=ox+3*i+dx,z=oz+3*j+dz
     position(x,z,a.elevation(x,z)+.2,'cell-triangle')
   }
   for(const [grid,width] of [['wall',7.5],['street',20]])for(let j=0;j<120/width;j++)for(let i=0;i<120/width;i++){
     bucket(ox+(i+.5)*width,oz+(j+.5)*width,grid)
   }
   for(const t of [-1e-7,0,1e-7])for(let n=1;n<40;n+=2){
     const x=ox+3*n+.375,z=oz+3*n+.625
     position(x,oz+60+t,a.elevation(x,oz+60+t)+.2,'grid-boundary')
     position(ox+60+t,z,a.elevation(ox+60+t,z)+.2,'grid-boundary')
   }
   for(const [dx,dz] of [[.2,60],[119.8,60],[60,.2],[60,119.8],[.25,.25],[119.75,119.75]]) {
     const x=ox+dx,z=oz+dz,alt=a.elevation(x,z)+.2
     position(x,z,alt,'seam');position(x+2160,z-2160,alt,'periodic-seam')
   }
   for(const o of solids){
     const h=o.w/2,k=o.d/2
     for(const [dx,dz] of [[0,0],[h,0],[h-1e-8,k-1e-8],[h+1e-8,0],[h,k],[-h,-k],[0,k+1e-8]]){
       const x=o.x+dx,z=o.z+dz
       for(const y of [o.top-.27-1e-8,o.top-.27,o.top-.27+1e-8,o.top+.5])position(x,z,y,'tower-roof')
       for(const y of [o.y-1e-8,o.y,o.y+1e-8,(o.y+o.top)/2,o.top-1e-8,o.top,o.top+1e-8])for(const margin of [0,.94,2.5]){
         volumes.push({x,y,z,tile:index(x,z),margin,hit:b.insideSolid(x,y,z,margin)})
       }
     }
     const W=1.14-.135,L=2.38-.135
     for(const [dx,dz,label] of [[0,0,'centre'],[h+.21+W+.12,0,'face-hit'],[h+.21+W+.15,0,'face-miss'],
          [h+.21+W+.09,k+.21+L+.09,'rounded-hit'],[h+.21+W+.10,k+.21+L+.10,'rounded-miss']]){
       for(const y of [o.y-1.35,o.y-1.35+1e-7,o.y+.1,o.top-.035-1e-7,o.top-.035,o.top])
         for(const yaw of [0,Math.PI/4,-Math.PI/3])wall(o,o.x+dx,o.z+dz,y,yaw,label)
     }
   }
 }
 // Counterexamples are sampled in actual source, NEVER offered as native physical support.
 for(const [tile,poolID] of [[152,3],[153,2],[172,4]]){
   const t=b.chunks[tile],pool=t.heliosPool;assert.equal(pools.heliosPools[poolID],pool)
   const x=pool.x+1,z=pool.z,altitude=pool.y+.5,f=d.floorAt(x,z,altitude);assert.equal(f.structure,pool)
   exceptions.push({tile,x,z,altitude,kind:'pool',originalID:poolID,y:f.y})
 }
 const ramp=b.chunks[153].floorRamps[0],x=ramp.x,z=ramp.z+ramp.dir*ramp.d*.5,altitude=a.rampLevel(ramp,z)
 const f=d.floorAt(x,z,altitude);assert.equal(f.ramp,ramp);exceptions.push({tile:153,x,z,altitude,kind:'ramp',originalID:a.ramps.indexOf(ramp),y:f.y})
 assert.equal(b.chunks[189].nearby.filter(o=>o.mouthRail).length,4)
 const stats={tiles:expanded.length,towers:sourceTiles.reduce((n,t)=>n+t.towers.length,0),positions:positions.length,terrain:positions.filter(p=>p.serial===null).length,
     roof:positions.filter(p=>p.serial!==null).length,missingHalo:positions.filter(p=>!p.gradientAvailable).length,nonzeroGradient,nonflatStreet,
     buckets:buckets.length,wallBins:buckets.filter(p=>p.grid==='wall').length,streetBins:buckets.filter(p=>p.grid==='street').length,
     volume:volumes.length,volumeHits:volumes.filter(p=>p.hit).length,walls:walls.length,wallHits:walls.filter(p=>p.hit).length,excluded:exceptions.length}
 assert(stats.nonzeroGradient>100&&stats.nonflatStreet>100&&stats.roof>50&&stats.missingHalo>20)
 assert(stats.volumeHits>100&&stats.volumeHits<stats.volume&&stats.wallHits>100&&stats.wallHits<stats.walls)
 const outBytes=JSON.stringify({pin,tree,scope,sourceTiles,positions,buckets,volumes,walls,exceptions,stats})+'\n'
 await writeFile(out,outBytes)
 console.log('X36_SOURCE_CONTACT_ORACLE',JSON.stringify({sha256:createHash('sha256').update(outBytes).digest('hex'),bytes:Buffer.byteLength(outBytes),...stats}))
}finally{await rm(work,{recursive:true,force:true})}
