import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const [root,descriptor,sourceFile,priorProof,out]=process.argv.slice(2)
const hash=b=>createHash('sha256').update(b).digest('hex')
const raw=fs.readFileSync(descriptor),sourceRaw=fs.readFileSync(sourceFile),oldRaw=fs.readFileSync(priorProof)
assert.equal(hash(raw),'6c6f227e340a3124bc421d2da9632eee1f217df3c1dbe00b97bdb29bc9f42385')
assert.equal(hash(sourceRaw),'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48')
assert.equal(hash(oldRaw),'6ec805e607b0fdc7afb5711dbf771629028e320f77e84f7104052159e5ecc91b')
const catalogue=JSON.parse(raw),full=JSON.parse(sourceRaw),prior=JSON.parse(oldRaw),oldLight=new Set(prior.blocked);assert.equal(oldLight.size,45)
const load=n=>import(pathToFileURL(path.resolve(root,'src',n+'.js')).href)
const [drive,conditions,blocks,plan,foot,atlas,street]=await Promise.all(['city/drive','conditions','city/blocks','city/street-plan','city/street-footprints','city/atlas','city/street'].map(load))
const selected=new Set(catalogue.owners.map(o=>o.id)),blocked=new Set([...catalogue.streets.filter(r=>r[3]==='contactRefused').map(r=>r[0]),...prior.blocked])
assert.equal(blocked.size,445)
const wanted=catalogue.streets.filter(r=>r[3]==='existingPrimitiveCandidate'||r[3]==='invisibleLocalMarker'||r[3]==='contactRefused'&&!oldLight.has(r[0]))
assert.equal(wanted.length,2361)
const dt=1/120,v=10,reach=1.41+Math.min(.65,v*dt*.5)
function hits(x,z,y,a){const source=plan.contactsAt(x,z),ordered=source.filter(o=>{
 if(o.kind==='post')return false
 const dx=atlas.wrap(o.x-x),dz=atlas.wrap(o.z-z),r=foot.streetQueryRange(o.kind)
 return Math.abs(dx)<=r&&Math.abs(dz)<=r&&y<=o.y+o.h&&y+1.1>=o.y&&foot.streetTouches(o,dx,dz,Math.sin(a),Math.cos(a),reach)
 }).map(o=>o.id);return {nearby:source.map(o=>o.id),ordered}}
const offsets=[0];for(let i=1;i<=27;i++)offsets.push(i*.2,-i*.2)
const angles=[0,Math.PI/2,-Math.PI/2,Math.PI,.7,-.7]
function find(row){
 const [id,owner,kind,review,mask,refs]=row,o=plan.sites[id],marker=kind==='post',blockedTarget=blocked.has(id)
 let fallback=null
 for(const d of offsets)for(const e of offsets)for(const a of angles){
  const x=atlas.wrap(o.x+d),z=atlas.wrap(o.z+e),y=o.y,at=blocks.chunkIndex(x,z)
  if(!selected.has(at)||!refs.includes(at))continue
  const proof=hits(x,z,y,a);if(marker?!proof.nearby.includes(id):!proof.ordered.includes(id))continue
  const firstBlocked=proof.ordered.find(q=>blocked.has(q))??null
  const sample={id,owner,at,x,z,y,a,nearby:proof.nearby,ordered:proof.ordered,firstBlocked}
  if(!fallback)fallback=sample
  if(marker||blockedTarget&&firstBlocked===id||!blockedTarget&&firstBlocked===null)return sample
 }
 return fallback
}
const counts={targets:wanted.length,actualContact:0,blockedTarget:0,firstBlockedTarget:0,earlierBlocked:0,existingPrimitive:0,existingEarlierBlocked:0,markers:0,externalMarkers:0,multiple:0,unfound:0}
const rows=[],missing=[]
function actual(sample){
 const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');g.time=1;g.streets=new street.StreetState()
 const p=g.player,d=p.dynamics
 Object.assign(p,{x:sample.x,z:sample.z,altitude:sample.y,mx:0,mz:-10,v:10,vx:0,azimuth:sample.a,airborne:false,loose:0,kerbLift:0,strut:0,strutRate:0,pitchRate:0,rollRate:0,roadPulse:0,roadKick:0,roadSide:0,roadSound:false,airY:0})
 Object.assign(d,{heaveRate:0,deflection:0,yawRate:0})
 g.streets.tick(g,dt)
 const ids=[...g.streets.active.keys()]
 assert.deepEqual(ids,sample.ordered,'source ordered actual StreetState hits; never remove earlier object')
 return {hits:ids,roadPulse:p.roadPulse,total:g.streets.total,history:[...g.streets.active.values()].map(q=>({id:q.id,seq:q.seq,sound:q.sound,vx:q.vx,vz:q.vz}))}
}
for(const row of wanted){
 const [id,owner,kind,review,mask,refs]=row,r=full.streetRecords[id],o=plan.sites[id];assert.equal(o.id,id);assert.equal(blocks.chunkIndex(o.x,o.z),owner)
 for(const k of Object.keys(r)){if(k==='queryRange'){assert.equal(r[k],foot.streetQueryRange(o.kind));continue}assert.deepEqual(o[k],r[k],id+'.'+k)}
 const sample=find(row)
 if(!sample){missing.push({id,owner,kind,review,refs});counts.unfound++;continue}
 const result=actual(sample)
 if(kind==='post'){assert(sample.nearby.includes(id)&&!result.hits.includes(id));counts.markers++;if(!selected.has(owner))counts.externalMarkers++}
 else {assert(result.hits.includes(id));counts.actualContact++;
  if(blocked.has(id)){counts.blockedTarget++;if(sample.firstBlocked===id)counts.firstBlockedTarget++;else counts.earlierBlocked++}
  else {counts.existingPrimitive++;if(sample.firstBlocked!==null)counts.existingEarlierBlocked++}
 }
 if(result.hits.length>1)counts.multiple++
 rows.push({...sample,kind,review,...result})
}
assert(counts.targets===counts.actualContact+counts.markers+counts.unfound)
fs.writeFileSync(out,JSON.stringify({sourceRevision:catalogue.sourceRevision,sourceTree:catalogue.sourceTree,sourceSHA:hash(sourceRaw),descriptorSHA:hash(raw),priorLightOracleSHA:hash(oldRaw),counts,missing,rows})+'\n',{flag:'wx'})
console.log(JSON.stringify({counts,missing}))
