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
const work=await mkdtemp(join(tmpdir(),'x42-terrain-'))
const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
try{
 const arc=join(work,'source.tar');git('archive','-o',arc,pin,...paths);execFileSync('tar',['-xf',arc,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
 const [a,b,d,c]=await Promise.all(['atlas','blocks','drive','curbs'].map(n=>import(pathToFileURL(join(work,'src/city',n+'.js')).href)))
 const scope=[132,133,134,135,136,151,154,169,170,171,187,188,189,190],positions=[]
 function position(x,z,label){
   assert(scope.includes(b.chunkIndex(x,z)))
   const elevation=a.elevation(x,z),g={},altitude=elevation+.2,f=d.floorAt(x,z,altitude)
   a.elevationGradient(x,z,g);assert.equal(f.structure,null);assert.equal(f.ramp,null)
   const required=[...new Set([[x,z],[x-1,z],[x+1,z],[x,z-1],[x,z+1]].map(([x,z])=>b.chunkIndex(x,z)))].sort((a,b)=>a-b)
   const resident=required.filter(id=>scope.includes(id))
   positions.push({x,z,elevation,gx:g.gx,gz:g.gz,altitude,floorY:f.y,floorGX:f.gx,floorGZ:f.gz,street:a.street(x,z),curb:c.curbHeight(x,z),
      owner:b.chunkIndex(x,z),resident,gradientAvailable:resident.length===required.length,label})
 }
 for(let j=0;j<40;j++)for(let i=0;i<40;i++)for(const [dx,dz] of [[.375,.75],[2.25,2.625]])position(-360+i*3+dx,-240+j*3+dz,'cell-triangle')
 // Every axial seam and 10.43 m curb boundary, including the actual
 // 132/133 shared edge and full negative neighboring owner boundaries.
 for(let j=0;j<40;j++)for(const dz of [.3,1.4,2.7]){
   const z=-240+j*3+dz
   for(const x of [-359.999999,-359.6,-359,-240.6,-240.0000001,-240,-239.9999999,-239.6,-239,-250.43,-251,-252,-300.0000001,-300,-299.9999999]){
     position(x,z,'seam-or-curb')
     if(j%10===0)position(x+2160,z-2160,'periodic')
   }
 }
 const counts={positions:positions.length,missingGradient:positions.filter(p=>!p.gradientAvailable).length,curbPositive:positions.filter(p=>p.curb>0).length,
  crossSeamGradient:positions.filter(p=>p.gradientAvailable&&p.resident.includes(132)&&p.resident.includes(133)).length}
 assert(counts.missingGradient>0&&counts.curbPositive>0&&counts.crossSeamGradient>0)
 const data=JSON.stringify({pin,tree,positions,counts})+'\n'
 await writeFile(out,data,{flag:'wx'})
 console.log('X42_TERRAIN_QUERY_SOURCE',JSON.stringify({sha256:createHash('sha256').update(data).digest('hex'),...counts}))
}finally{await rm(work,{recursive:true,force:true})}
