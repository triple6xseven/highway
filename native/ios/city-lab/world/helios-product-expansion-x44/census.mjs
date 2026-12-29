import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
const dir=await mkdtemp(join(tmpdir(),'x44-census-'))
const srcPaths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
const load=name=>import(pathToFileURL(join(dir,'src','city',name+'.js')).href)
try{
 const arc=join(dir,'src.tar');git('archive','-o',arc,pin,...srcPaths);execFileSync('tar',['-xf',arc,'-C',dir])
 await writeFile(join(dir,'package.json'),'{"type":"module"}')
 const [a,b,p,w,pools,foot]=await Promise.all(['atlas','blocks','street-plan','walls','helios-pools','street-footprints'].map(load))
 const unique=items=>[...new Set(items)].sort()
 const rows=b.chunks.map((t,id)=>{
  let streets=new Map()
  const x=t.x-60,z=t.z-60
  for(const s of p.districts[id])streets.set(s.id,s)
  for(let j=0;j<6;j++)for(let i=0;i<6;i++)for(const s of p.contactsAt(x+(i+.5)*20,z+(j+.5)*20))streets.set(s.id,s)
  return {id,x,z,region:a.region(t.x,t.z),district:a.districtName(t.x,t.z),near:t.nearby.map(o=>[o.serial,o.kind,o.area,Object.keys(o).filter(k=>!['serial','kind','x','y','z','w','d','h','top','area'].includes(k)).sort()]),staticKinds:unique(t.nearby.map(o=>o.kind)),streets:streets.size,streetKinds:unique([...streets.values()].map(s=>s.kind)),pool:t.heliosPool?pools.heliosPools.indexOf(t.heliosPool):null,ramps:(t.floorRamps??[]).map(r=>a.ramps.indexOf(r))}
 })
 const body=JSON.stringify({pin,tree,rows})+'\n'
 if(process.argv[2])await writeFile(process.argv[2],body,{flag:'wx'})
 console.log('X44_WORLD_CENSUS',rows.length,createHash('sha256').update(body).digest('hex'))
}finally{await rm(dir,{recursive:true,force:true})}
