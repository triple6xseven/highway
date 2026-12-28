// Actual original bundled City's StreetState.tick. Direct component
// witnesses and actual City.step (+ completely untouched twin) seams.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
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
 const dt=1/120,ids=[170,171,188,189],qualified=(x,z)=>ids.includes(blocks.chunkIndex(x,z))
 function city(start){const g=new drive.City(668,31,'sport');conditions.setWeather(g,'clear');if(start)assert(g.travel('orbital',0,start));return g}
 const template=city(),setup=template.setup;assert.equal(setup.name,'ZXC mobile');assert.equal(setup.mass,1345)
 const fixture=JSON.parse(await readFile(fileURLToPath(new URL('../../fixtures/HeliosOrbitalTiles.json',import.meta.url))))
 assert.equal(fixture.sourceRevision,pin)
 const records=fixture.streetRecords.map(r=>plan.sites[r.id]);assert.equal(records.length,159)
 for(const [i,o] of records.entries()){
   const r=fixture.streetRecords[i];for(const k of ['id','kind','x','y','z','w','d','h','mass','sn','cs','sound'])assert.equal(o[k],r[k])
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
   for(const v of [1.5999999999,1.6,1.6000000001,12,120])for(const a of [0,Math.PI/4,-Math.PI/2])probe(body(o.x,o.z,o.y,v,a))
   // Exact altitude and range boundaries, both signed approaches.
   for(const altitude of [o.y+o.h,o.y+o.h+1e-10,o.y-1.1,o.y-1.1-1e-10])probe(body(o.x,o.z,altitude,8,.4))
   for(const a of [0,.5,Math.PI/4,Math.PI/2])for(const dist of [1.4,2.06,5,5.31]){
      probe(body(o.x+dist*Math.cos(a),o.z+dist*Math.sin(a),o.y,156,a));probe(body(o.x-dist*Math.cos(a),o.z-dist*Math.sin(a),o.y,24,a))
   }
   for(let n=0;n<16;n++){const a=(rng()*2-1)*Math.PI;probe(body(o.x+(rng()*2-1)*5.31,o.z+(rng()*2-1)*5.31,o.y+(rng()-.5)*3,1.6+rng()*150,a))}
   // Real lower footprint and exact negative half velocity event words.
   if(o.kind!=='post')probe(body(o.x,o.z,o.y,Math.hypot(-.5,-2.5),-.2,-.5,-2.5))
 }
 // Genuine multi-prop source order even when first contact lowers the
 // original 1.6 m/s entrance speed below threshold. Search only real
 // actual nearby registry contacts and actual StreetState.tick.
 for(const o of records.filter(o=>o.kind!=='post'))for(let n=0;n<12;n++){
   const a=(rng()*2-1)*Math.PI,x=o.x+(rng()-.5)*4,z=o.z+(rng()-.5)*4
   probe(body(x,z,o.y,1.6,a))
 }
 assert(allKinds.size===15&&multi>10&&lowMulti>0&&heavy>100&&negZero>100,JSON.stringify({kinds:[...allKinds],multi,lowMulti,heavy,negZero}))
 const traces=[]
 function chain(name,items){const s=new street.StreetState(),w=attach(s),rows=[];for(const {input,time} of items)rows.push(run(input,time,s,w));traces.push({name,rows});return rows}
 const lamp=plan.sites[6033],lampBody=body(lamp.x,lamp.z,lamp.y,9,.7)
 const expiry=chain('source-lifetime-and-sticky-audio',[
   {input:lampBody,time:0},{input:lampBody,time:dt},{input:lampBody,time:.5},
   {input:lampBody,time:street.streetHitLifetime-1e-10},{input:lampBody,time:street.streetHitLifetime},
   {input:body(lamp.x,lamp.z,lamp.y,0,.7),time:street.streetHitLifetime*2-.000001},
   {input:body(lamp.x,lamp.z,lamp.y,0,.7),time:street.streetHitLifetime*2+.6},
   {input:lampBody,time:street.streetHitLifetime*2+.7}
 ])
 assert.equal(expiry[0].history.total,1);assert.equal(expiry[3].history.total,1);assert.equal(expiry[4].history.total,2);assert.equal(expiry[6].history.active.length,0);assert(expiry[6].history.audio);assert.equal(expiry[7].history.total,3)
 const capItems=records.filter(o=>o.kind!=='post').map((o,i)=>({input:body(o.x,o.z,o.y,23,.4),time:i*dt}))
 // Actual source Map FIFO bounded at 128 live effects. Revisit oldest
 // registry site within its original lifetime after capacity eviction.
 capItems.push({input:capItems[0].input,time:capItems.length*dt})
 const cap=chain('actual-152-site-ledger-capacity',capItems)
 assert(cap.some(r=>r.history.active.length===128));assert(cap.at(-1).history.total>cap.at(-2).history.total);assert.equal(cap.at(-1).history.queue.length,4)
 const live=[]
 function liveTrace(name,start,n,recipe){const g=city(start),plain=city(start),s=g.streets,w=attach(s),rows=[];let active=null
   const original=s.tick;s.tick=function(game,step){const input=vehicle(game.player);w.begin();original.call(this,game,step);const effects=w.end();active={input,time:game.time,expected:vehicle(game.player),history:history(this,game.time),effects}}
   for(let i=0;i<n;i++){
     active=null;const raw={steer:0,throttle:0,brake:0,handbrake:0,nitro:false,...recipe(i)}
     g.step(dt,raw);plain.step(dt,raw)
     assert.deepEqual(JSON.parse(JSON.stringify(g.player)),JSON.parse(JSON.stringify(plain.player)),name+'/'+i+' observer changed player')
     assert.deepEqual(history(g.streets,g.time),history(plain.streets,plain.time),name+'/'+i+' observer changed street ledger')
     if(!active||active.input.support.airborne||active.input.airY!==0||g.player.ridge||g.player.tumbleRoll||g.player.tumblePitch||!qualified(active.input.support.x,active.input.support.z))break
     rows.push({...active,tick:i+1})
   }
   assert(rows.some(r=>r.effects.length),name+' missing actual live hit');live.push({name,rows})
 }
 liveTrace('actual-lamp6033',{x:-108,z:32,azimuth:.7},120,()=>({throttle:.4,steer:.08}))
 liveTrace('actual-palm6559',{x:-74,z:22,azimuth:0},160,()=>({throttle:.65}))
 liveTrace('actual-signal11252',{x:16.42,z:112.68,azimuth:0},160,()=>({throttle:.65}))
 liveTrace('actual-table45',{x:13.5,z:100,azimuth:0},130,()=>({throttle:.65}))
 liveTrace('actual-railing9817',{x:-86.23050416018813,z:110.9,azimuth:0},150,()=>({throttle:.65}))
 liveTrace('actual-fountain9993',{x:-60,z:185,azimuth:0},140,()=>({throttle:.65}))
 for(const [i,id,tick] of [[0,6033,24],[1,6559,85],[2,11252,79],[3,45,62],[4,9817,80],[5,9993,35]])assert(live[i].rows[tick-1].effects.includes(id),`${live[i].name} source contact tick`)
 const coverage={kinds:[...allKinds].sort(),multi,lowMulti,heavy,negZero,direct:direct.length,chains:traces.reduce((n,t)=>n+t.rows.length,0),live:live.reduce((n,t)=>n+t.rows.length,0)}
 await writeFile(output,JSON.stringify({sourceRevision:pin,sourceTree:tree,direct,traces,live,coverage}))
 console.log('Actual original street source witnesses '+JSON.stringify(coverage))
 console.log(live.map(t=>t.name+':'+t.rows.length+'/'+t.rows.flatMap(r=>r.effects).join(',')).join(' '))
}finally{await rm(work,{recursive:true,force:true})}
