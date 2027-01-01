// Actual source City StreetState.tick plus source contact list/footprint.
// Direct component evidence, not a live game trajectory or visual grant.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const [repo,fixturePath,out]=process.argv.slice(2),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1';assert(process.version==='v24.24.0'&&repo&&fixturePath&&out&&process.argv.length===5)
const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim();assert.equal(git('rev-parse',pin+':src'),tree)
const work=await mkdtemp(join(tmpdir(),'hwy-wave48-street-'));const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p));const load=name=>import(pathToFileURL(join(work,'src',name+'.js')).href)
try{
 const archive=join(work,'src.tar');git('archive','-o',archive,pin,...paths);execFileSync('tar',['-xf',archive,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
 const [drive,conditions,blocks,plan,foot,atlas,street]=await Promise.all(['city/drive','conditions','city/blocks','city/street-plan','city/street-footprints','city/atlas','city/street'].map(load))
 const raw=await readFile(fixturePath);assert.equal(createHash('sha256').update(raw).digest('hex'),'1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949');const fixture=JSON.parse(raw),newSet=new Set([137,155,173,191,206,208,209]);const blocked=[]
 for(const t of fixture.tiles.filter(t=>newSet.has(t.id)))for(const r of fixture.streetRecords.filter(r=>t.streetOwned.includes(r.id)&&['cone','crates','urn'].includes(r.kind)))blocked.push(r.id)
 blocked.sort((a,b)=>a-b);assert.equal(blocked.length,39);assert.equal(new Set(blocked).size,39)
 const allBlocked=new Set([...blocked,1906,1907,1910,1911,3864,3865]),palms=[6538,6539,6540,6541,6542],byID=new Map(fixture.streetRecords.map(r=>[r.id,r])),dt=1/120,v=10,reach=1.41+Math.min(.65,v*dt*.5)
 for(const id of [...blocked,...palms]){const r=byID.get(id),o=plan.sites[id];assert.equal(o.id,id);for(const k of Object.keys(r)){if(k==='queryRange'){assert.equal(r[k],foot.streetQueryRange(o.kind));continue}assert.deepEqual(o[k],r[k],`${id}.${k}`)}}
 const hits=(x,z,y,a)=>plan.contactsAt(x,z).filter(o=>{if(o.kind==='post')return false;const dx=atlas.wrap(o.x-x),dz=atlas.wrap(o.z-z),r=foot.streetQueryRange(o.kind);return Math.abs(dx)<=r&&Math.abs(dz)<=r&&y<=o.y+o.h&&y+1.1>=o.y&&foot.streetTouches(o,dx,dz,Math.sin(a),Math.cos(a),reach)}).map(o=>o.id)
 const offsets=[0];for(let i=1;i<=24;i++)offsets.push(i*.1,-i*.1)
 function find(id,isPalm){const o=plan.sites[id];for(const d of offsets)for(const e of offsets)for(const a of [0,Math.PI/2,-Math.PI/2,Math.PI,.7,-.7]){
  const x=o.x+d,z=o.z+e,y=o.y;if(!newSet.has(blocks.chunkIndex(x,z)))continue
  const ids=hits(x,z,y,a),first=ids.find(i=>allBlocked.has(i));if(isPalm?ids.includes(id)&&first===undefined:first===id)return {id,x,z,y,a,ids}
 }return null}
 function snapshot(g){const p=g.player,d=p.dynamics;return {support:{x:p.x,z:p.z,altitude:p.altitude,mx:p.mx,mz:p.mz,v:p.v,vx:p.vx,azimuth:p.azimuth,airborne:p.airborne,loose:p.loose,kerbLift:p.kerbLift,heaveRate:d.heaveRate,deflection:d.deflection,strut:p.strut,strutRate:p.strutRate,pitchRate:p.pitchRate,rollRate:p.rollRate,roadPulse:p.roadPulse,roadKick:p.roadKick,roadSide:p.roadSide,roadSound:p.roadSound},yawRate:d.yawRate,airY:p.airY}}
 function actual(sample){const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');g.time=1;g.streets=new street.StreetState();const p=g.player,d=p.dynamics
  Object.assign(p,{x:sample.x,z:sample.z,altitude:sample.y,mx:0,mz:-10,v:10,vx:0,azimuth:sample.a,airborne:false,loose:0,kerbLift:0,strut:0,strutRate:0,pitchRate:0,rollRate:0,roadPulse:0,roadKick:0,roadSide:0,roadSound:false,airY:0});Object.assign(d,{heaveRate:0,deflection:0,yawRate:0})
  const input=snapshot(g);g.streets.tick(g,dt);const ids=[...g.streets.active.keys()];assert.deepEqual(ids,sample.ids,'source footprints track actual full StreetState iteration');return {...sample,input,output:snapshot(g),actualIDs:ids,total:g.streets.total,active:[...g.streets.active.values()]}
 }
 const refuse=[],acceptedPalms=[],missing=[]
 for(const id of blocked){const sample=find(id,false);if(sample){const r=actual(sample);assert.equal(r.actualIDs.find(i=>allBlocked.has(i)),id);refuse.push(r)}else missing.push(id)}
 for(const id of palms){const sample=find(id,true);assert(sample,`no isolated original contact for palm ${id}`);const r=actual(sample);assert(r.actualIDs.includes(id)&&r.output.support.roadPulse>0);acceptedPalms.push(r)}
 await writeFile(out,JSON.stringify({sourceRevision:pin,sourceTree:tree,blocked,missing,refuse,acceptedPalms})+'\n',{flag:'wx'})
 console.log('WAVE48_STREET_SOURCE',JSON.stringify({blocked:blocked.length,exactFirstRefusals:refuse.length,missing,palms:acceptedPalms.map(r=>r.id)}))
}finally{await rm(work,{recursive:true,force:true})}
