// Independent original source execution. No duplicated collision formula.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const [owner,out]=process.argv.slice(2).map(p=>resolve(p))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',owner,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
const temp=await mkdtemp(join(tmpdir(),'collision-projection-witness-'))
try {
 const tar=join(temp,'source.tar')
 git('archive','-o',tar,pin,'src')
 execFileSync('tar',['-xf',tar,'-C',temp])
 await writeFile(join(temp,'package.json'),'{"type":"module"}')
 const load=n=>import(pathToFileURL(join(temp,'src','city',n+'.js')).href)
 const [b,a,d,w,sites,pools]=await Promise.all(['blocks','atlas','drive','walls','street-plan','helios-pools'].map(load))
 let rows=[],wallChecks=0,streetChecks=0,tiles=[]
 for(const [id,t] of b.chunks.entries()){
   const x0=t.x-60,z0=t.z-60,points=[]
   for(const dx of [0.125,7.5,35.5,60.125,89.9,113.1,119.8])for(const dz of [0.125,21.3,60.125,109.8,119.8])points.push([x0+dx,z0+dz,a.elevation(x0+dx,z0+dz)+.6])
   for(const s of t.solids){
     points.push([s.x,s.z,s.y+.15],[s.x,s.z,s.top],[s.x,s.z,s.top-.28])
     const x=s.x+s.w*.49,z=s.z+s.d*.08
     if(b.chunkIndex(x,z)===id)points.push([x,z,s.top+.5])
   }
   if(t.heliosPool)for(const fx of [-1,-.8,-.4,0,.4,.8,1])for(const fz of [-.8,-.4,0,.4,.8]){
     const p=t.heliosPool,x=p.x+fx*p.r,z=p.z+fz*p.r
     if(b.chunkIndex(x,z)===id)points.push([x,z,p.y+.5])
   }
   for(const [x,z,altitude] of points){
     if(altitude< -100||altitude>500)continue
     assert.equal(b.chunkIndex(x,z),id)
     const f=d.floorAt(x,z,altitude,{})
     let kind='terrain',key=-1
     if(f.ramp){kind='ramp';key=a.ramps.indexOf(f.ramp)}
     else if(f.structure){
       if(f.structure.serial!==undefined){kind=f.structure.mouthRail?'mouthRail':'solid';key=f.structure.serial}
       else if(pools.heliosPools.includes(f.structure)){kind='pool';key=pools.heliosPools.indexOf(f.structure)}
       else kind='other'
     }
     rows.push({id,x,z,altitude,y:f.y,gx:f.gx,gz:f.gz,kind,key,inside:b.insideSolid(x,altitude,z,0),insideMargin:b.insideSolid(x,altitude,z,2.5)})
   }
   // Source broadphase queried directly in *every* original bin. Re-use
   // pinned full-collision pack's own manifest for native record identity.
   const wallRows=Array.from({length:16},(_,j)=>{
     let mask=0
     for(let i=0;i<16;i++){
       const q=w.bodyWallCandidates(x0+(i+.5)*7.5,z0+(j+.5)*7.5)
       if(q.length){assert.equal(q,t.nearby);mask|=1<<i}
       wallChecks++
     }return mask
   })
   const contactBins=Array.from({length:36},(_,k)=>{
     streetChecks++;return sites.contactsAt(x0+(k%6+.5)*20,z0+(Math.floor(k/6)+.5)*20).map(o=>o.id)
   })
   tiles.push({id,wallRows,contactBins})
 }
 assert.equal(tiles.length,324)
 await writeFile(out,JSON.stringify({sourceRevision:pin,sourceTree:tree,rows,tiles})+'\n',{flag:'wx'})
 console.log('CITY_COLLISION_PROJECTION_SOURCE_PASS',JSON.stringify({rows:rows.length,wallChecks,streetChecks,tiles:tiles.length}))
} finally{await rm(temp,{recursive:true,force:true})}
