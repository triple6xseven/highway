import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const root=path.resolve(process.argv[2]),out=process.argv[3]
const load=name=>import(pathToFileURL(path.join(root,'src/city',name+'.js')).href)
const {floorAt}=await load('drive'),{heliosPools}=await load('helios-pools'),{chunkIndex}=await load('blocks')
const p=heliosPools[4];assert(p.x===202&&p.z===63&&p.r===8&&p.y===0&&chunkIndex(p.x,p.z)===172)
const rows=[],counts={}
for(let a=0;a<48;a++){
 const theta=a*Math.PI/24,cs=Math.cos(theta),sn=Math.sin(theta),u=Math.abs(cs),v=Math.abs(sn)
 const norm=Math.max(Math.max(u,v)+Math.tan(Math.PI/12)*Math.min(u,v),Math.cos(Math.PI/12)*(u+v))
 // Exact source prior+height thresholds and 12-sided basin boundaries.
 // Include both sides, center, inner floor, slope, rim, exterior.
 for(const d of [0,.34,.35,.36,1,3,7.30,7.31-1e-8,7.31,7.31+1e-8,7.4,7.999999,8,8.000001,8.2,9]){
  const x=p.x+(d/norm)*cs,z=p.z+(d/norm)*sn
  assert(chunkIndex(x,z)===172)
  for(const altitude of [-.3,-.15,-.149999,-.10,-.08,-.079999,0,.29,.36,1,3,5]){
   const f=floorAt(x,z,altitude),kind=f.structure?.serial!==undefined?'solid:'+f.structure.serial:f.structure?'pool:'+heliosPools.indexOf(f.structure):'terrain'
   rows.push({x,z,altitude,y:f.y,gx:f.gx,gz:f.gz,kind})
   counts[kind]=(counts[kind]??0)+1
  }
 }
}
assert(rows.length===9216&&counts['pool:4']>0&&counts.terrain>0)
fs.writeFileSync(out,JSON.stringify({rows,counts}),{flag:'wx'})
console.log(JSON.stringify({queries:rows.length,counts}))
