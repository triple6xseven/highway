// Actual original bundled City's StreetState.tick. Direct component
// witnesses and actual City.step (+ completely untouched twin) seams.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
const output=process.argv[2];assert(output&&process.argv.length===3)
const work=await mkdtemp(join(tmpdir(),'native-city-street-pin-'))
const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
const load=name=>import(pathToFileURL(join(work,'src',name+'.js')).href)
try{
 const archive=join(work,'src.tar');git('archive','-o',archive,pin,...paths);execFileSync('tar',['-xf',archive,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
 const [drive,blocks,conditions,street,plan,footprints,atlas]=await Promise.all(['city/drive','city/blocks','conditions','city/street','city/street-plan','city/street-footprints','city/atlas'].map(load))
 const dt=1/120,ids=[126,127,128,129,130,131,132,144,145,146,147,149,150,162,163,164,165,168,180,182,183,185,186],qualified=(x,z)=>x>=-1080&&x<1080&&z>=-1080&&z<1080&&ids.includes(blocks.chunkIndex(x,z))
 function city(start){const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');if(start)assert(g.travel('orbital',0,start));return g}
 const template=city(),setup=template.setup;assert.equal(setup.name,'ZXC mobile');assert.equal(setup.mass,1345)
 const fixture=JSON.parse(await readFile(fileURLToPath(new URL('./terrain-asterion-36.json',import.meta.url))))
 assert.equal(fixture.sourceRevision,pin)
 const wireRecords=fixture.streetRecords.filter(r=>ids.includes(blocks.chunkIndex(r.x,r.z))),records=wireRecords.map(r=>plan.sites[r.id]);assert(records.length>800)
 for(const [i,o] of records.entries()){
   const r=wireRecords[i];for(const k of ['id','kind','x','y','z','w','d','h','mass','sn','cs','sound'])assert.equal(o[k],r[k])
   assert.equal(footprints.streetQueryRange(o.kind),r.queryRange);assert.equal(o.sibling,undefined,'sibling outside qualified scope')
 }
 assert.deepEqual(plan.sites.filter(o=>o.sibling!==undefined).map(o=>[o.id,o.sibling]),[[11308,11309],[11309,11308]])
 function vehicle(p){const d=p.dynamics;return {support:{x:p.x,z:p.z,altitude:p.altitude,mx:p.mx,mz:p.mz,v:p.v,vx:p.vx,azimuth:p.azimuth,
   airborne:p.airborne,loose:p.loose,kerbLift:p.kerbLift,heaveRate:d.heaveRate,deflection:d.deflection,strut:p.strut,strutRate:p.strutRate,
   pitchRate:p.pitchRate,rollRate:p.rollRate,roadPulse:p.roadPulse,roadKick:p.roadKick,roadSide:p.roadSide,roadSound:p.roadSound},yawRate:d.yawRate,airY:p.airY}}
 function body(x,z,altitude,v,a,mx=v*Math.sin(a),mz=-v*Math.cos(a)){return {support:{x,z,altitude,mx,mz,v,vx:mx*Math.cos(a)+mz*Math.sin(a),azimuth:a,
   airborne:false,loose:0,kerbLift:0,heaveRate:.31,deflection:.012,strut:.012,strutRate:.31,pitchRate:-.08,rollRate:.1,roadPulse:3,roadKick:.17,roadSide:-.19,roadSound:true},yawRate:.23,airY:0}}
 function player(input){const p={...template.player,...input.support,airY:input.airY,dynamics:{...template.player.dynamics,heaveRate:input.support.heaveRate,deflection:input.support.deflection,yawRate:input.yawRate}};return p}
 const hit=h=>h?{id:h.id,at:h.at,sound:h.sound,vx:h.vx,vz:h.vz,seq:h.seq,negativeZeroX:Object.is(h.vx,-0),negativeZeroZ:Object.is(h.vz,-0)}:null
 function history(s,time){return {active:[...s.active.values()].map(hit),queue:s.queue.map(hit),total:s.total,revision:s.revision,audio:hit(s.audio),until:s.until,time}}
 function attach(s){let active=null;const original=s.knock;s.knock=function(site,at,vx,vz,local){const ok=original.call(this,site,at,vx,vz,local);if(ok&&active)active.push(site.id);return ok};return {begin(){active=[]},end(){const result=active;active=null;return result}}}
 function run(input,time,s,watch){const g={player:player(input),setup,time};watch.begin();s.tick(g,dt);const effects=watch.end();return {input,time,expected:vehicle(g.player),history:history(s,time),effects}}
 const direct=[],allKinds=new Set();let multi=0,lowMulti=0,heavy=0,negZero=0,seed=0x9c60f5d1
 const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32}
 function probe(b){if(!qualified(b.support.x,b.support.z))return;const s=new street.StreetState(),r=run(b,0,s,attach(s));direct.push(r)
   if(r.effects.length>1){multi++;if(b.support.v===1.6)lowMulti++}
   for(const id of r.effects){const o=plan.sites[id];allKinds.add(o.kind);if(o.kind==='palm'||o.kind==='signal')heavy++}
   if(r.history.queue.some(h=>h.negativeZeroX||h.negativeZeroZ))negZero++
 }
 for(const o of records){
   for(const v of [1.5999999999,1.6,12,120])for(const a of [0,Math.PI/4,-Math.PI/2])probe(body(o.x,o.z,o.y,v,a))
   // Exact altitude and range boundaries, both signed approaches.
   for(const altitude of [o.y+o.h,o.y+o.h+1e-10,o.y-1.1,o.y-1.1-1e-10])probe(body(o.x,o.z,altitude,8,.4))
   for(const a of [0,Math.PI/4])for(const dist of [1.4,2.06,5,5.31]){
      probe(body(o.x+dist*Math.cos(a),o.z+dist*Math.sin(a),o.y,156,a));probe(body(o.x-dist*Math.cos(a),o.z-dist*Math.sin(a),o.y,24,a))
   }
   for(let n=0;n<4;n++){const a=(rng()*2-1)*Math.PI;probe(body(o.x+(rng()*2-1)*5.31,o.z+(rng()*2-1)*5.31,o.y+(rng()-.5)*3,1.6+rng()*150,a))}
   // Real lower footprint and exact negative half velocity event words.
   if(o.kind!=='post')probe(body(o.x,o.z,o.y,Math.hypot(-.5,-2.5),-.2,-.5,-2.5))
 }
 // Genuine multi-prop source order even when first contact lowers the
 // original 1.6 m/s entrance speed below threshold. Search only real
 // actual nearby registry contacts and actual StreetState.tick.
 for(const o of records.filter(o=>o.kind!=='post'))for(let n=0;n<4;n++){
   const a=(rng()*2-1)*Math.PI,x=o.x+(rng()-.5)*4,z=o.z+(rng()-.5)*4
   probe(body(x,z,o.y,1.6,a))
 }

 const kinds=[...allKinds].sort()
 assert(kinds.includes('urn')&&kinds.includes('timber')&&kinds.includes('pot'))
 assert(direct.some(r=>r.effects.includes(2249)))
 const coverage={kinds,multi,lowMulti,heavy,negZero,direct:direct.length,chains:0,live:0}
 await writeFile(output,JSON.stringify({sourceRevision:pin,sourceTree:tree,direct,traces:[],live:[],coverage})+'\n',{flag:'wx'})
 console.log('X44_ASTERION_STREET_SOURCE',JSON.stringify(coverage))
}finally{await rm(work,{recursive:true,force:true})}
