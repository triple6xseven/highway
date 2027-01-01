/** Exact original source lane samples. Not a driving trajectory or wall solve. */
import fs from 'node:fs'
import assert from 'node:assert/strict'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const root=path.resolve(process.argv[2]),out=process.argv[3]
const load=n=>import(pathToFileURL(path.join(root,'src/city',n+'.js')).href)
const {street,elevation,wrap,districtName}=await load('atlas')
const {floorAt}=await load('drive'),{insideSolid,chunkIndex}=await load('blocks')
const {paved,curbHeight}=await load('curbs'),{gateTile}=await load('climbs'),{trailAt}=await load('trails')
const rows=[]
for(let id=0;id<324;id++){
 const c=id%18,r=Math.floor(id/18),x=c*120-1080,z=r*120-1080
 for(const axis of ['E','S']){
  const b=axis==='E'?r*18+(c+1)%18:((r+1)%18)*18+c
  const wrapping=axis==='E'?c===17:r===17
  const lanes=[]
  for(const offset of [2.5,5,7.5,112.5,115,117.5]){
   const needed=new Set,centerIDs=new Set
   let maxStreet=0,floorMiss=0,solid=0,peak=0,maxGrade=0,last=null,stunt=0,loose=0
   const names=new Set
   for(let delta=-17;delta<=17;delta++){
    const X=wrap(axis==='E'?x+120+delta:x+offset),Z=wrap(axis==='S'?z+120+delta:z+offset)
    const center=chunkIndex(X,Z);centerIDs.add(center)
    const y=elevation(X,Z),floor=floorAt(X,Z,y),v=street(X,Z)
    maxStreet=Math.max(maxStreet,v);if(floor.structure||floor.ramp)floorMiss++
    // This is a conservative sampled source occupancy check, NOT the
    // body-rounded wall/contact/traffic solver or continuous driving proof.
    if(insideSolid(X,y+.7,Z,2.4,false))solid++
    if(last!==null)maxGrade=Math.max(maxGrade,Math.abs(y-last));last=y
    if(Z<240&&Z> -272&&(Math.abs(wrap(X-480))<13||Math.abs(wrap(X-600))<13))stunt++
    if(v>12&&trailAt(X,Z))loose++
    const footprint=new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>chunkIndex(wrap(X+dx),wrap(Z+dz)))))
    for(const n of footprint)needed.add(n)
    peak=Math.max(peak,footprint.size)
    names.add(districtName(X,Z))
   }
   assert(centerIDs.has(id)&&centerIDs.has(b)&&centerIDs.size===2&&peak<=4)
   lanes.push({offset,needed:[...needed].sort((a,b)=>a-b),maxStreet,floorMiss,solid,maxGrade,stunt,loose,peak,sourceLabels:[...names],clear:maxStreet<=8&&floorMiss===0&&solid===0&&loose===0})
  }
  rows.push({a:id,b,axis,wrapping,lanes})
 }
}
const features=Array.from({length:324},(_,i)=>{
 const x=i%18*120-1020,z=Math.floor(i/18)*120-1020
 return {id:i,paved:paved(x,z),trail:trailAt(x,z)?.id??null,gate:gateTile(x,z)?.id??null,district:districtName(x,z)}
})
fs.writeFileSync(out,JSON.stringify({rows,features}),{flag:'wx'})
console.log(JSON.stringify({seams:rows.length,lanes:rows.reduce((n,r)=>n+r.lanes.length,0),samples:rows.length*6*35,clear:rows.reduce((n,r)=>n+r.lanes.filter(l=>l.clear).length,0),worldWrap:rows.filter(r=>r.wrapping).length}))
