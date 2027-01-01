import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const [source,archive,corridors,prefixFile,out,mode='spine']=process.argv.slice(2)
const hash=b=>createHash('sha256').update(b).digest('hex')
const ar=fs.readFileSync(archive),co=fs.readFileSync(corridors),pr=fs.readFileSync(prefixFile)
assert.equal(hash(ar),'11612369ff57eb6bcf5e37d962666b23a2ec2f186aecf44a04c65f1cab492f3a');assert.equal(hash(co),'1ee2a70bde738b42210f05ecdb74d70c758894415e69575f382f3de868ed349a');assert.equal(hash(pr),'73625df354ea4469c8c74e8401cd5c15cfd42a2860b2e03f36f641db1f872a22')
const old91=new Set(JSON.parse(ar).tiles.map(t=>t.id)),wave=JSON.parse(co).waves.find(w=>w.name==='south98-full'),review=new Set([...old91,...wave.ids]);assert.equal(review.size,141)
const prefix=JSON.parse(pr);assert(prefix.sourceRevision==='9c9b6057e748332cb172de3b7a96a4158debb9c6'&&prefix.rows.length===2067)
const load=n=>import(pathToFileURL(path.resolve(source,'src',n+'.js')).href)
const {City}=await load('city/drive'),{setWeather}=await load('conditions'),{chunkIndex}=await load('city/blocks'),{street,districtName}=await load('city/atlas'),{drainRouteWitness}=await load('city/walls')
const cfg={look:15,damp:.22,margin:.8,dead:.035,cruise:12,turn:6,slowDist:15,prefixTicks:2067,limit:35000}
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));const halo=p=>[...new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>chunkIndex(p.x+dx,p.z+dz))))].sort((a,b)=>a-b)
function violation(g){
 const p=g.player,d=p.dynamics
 if(Math.abs(p.x)>=1071||Math.abs(p.z)>=1071)return 'wrap-boundary'
 const need=halo(p);if(!need.every(t=>review.has(t)))return 'missingHalo:'+need.filter(t=>!review.has(t)).join(',')
 if(p.airborne||p.ridge||p.loose!==0||g.ground.structure||g.ground.ramp||d.bankRate!==0||d.endRate!==0||p.reverse)return 'support:'+JSON.stringify({air:p.airborne,ridge:p.ridge,loose:p.loose,structure:g.ground.structure?.serial??g.ground.structure?.index??(g.ground.structure?'other':null),ramp:!!g.ground.ramp,reverse:!!p.reverse,bank:d.bankRate,end:d.endRate})
 if(p.z<240&&p.z>-272&&(Math.abs(p.x-480)<13||Math.abs(p.x-600)<13))return 'stunt-tune'
 if(g.hits>8)return 'wallHit:'+g.hits
 if(g.streets.total!==0)return 'streetHit:'+Array.from(g.streets.active.keys()).join(',')
 if(g.trafficFlow.destroyed>5)return 'traffic:'+g.trafficFlow.destroyed
 return null
}
function run(settings,capture=false){
 const g=new City(668,31,'sport');setWeather(g,'clear');const p=g.player,d=g.player.dynamics,initialWarp=g.warps;assert(p.x===0&&p.z===127&&p.s===0);drainRouteWitness()
 let owners=[189],allFoot=new Set(halo(p)),first={},firstMissing91=null,rows=[],entries=[],maxRoad=0,roadTicks=0,tick=0,peak=0,phase=0,lastGood=[0,127,0,0],failure=null,trafficTicks=[],hitTicks=[],wallPrefix=0,wallAfter=0
 function update(command,checkPrefix){
  const before=halo(p),pre={x:p.x,z:p.z,y:p.altitude,a:p.azimuth,v:p.v,owner:chunkIndex(p.x,p.z),halo:before}
  if(!firstMissing91&&before.some(q=>!old91.has(q)))firstMissing91={tick:tick+1,missing:before.filter(q=>!old91.has(q))}
  const beforeReason=violation(g);if(beforeReason)return beforeReason
  const oldTraffic=g.trafficFlow.destroyed,oldHits=g.hits
  g.step(1/120,command);tick++
  const pressure=drainRouteWitness();if(tick<=settings.prefixTicks)wallPrefix+=pressure.length;else wallAfter+=pressure.length
  if(g.trafficFlow.destroyed!==oldTraffic)trafficTicks.push({tick,owner:chunkIndex(p.x,p.z),destroyed:g.trafficFlow.destroyed})
  if(g.hits!==oldHits)hitTicks.push({tick,owner:chunkIndex(p.x,p.z),hits:g.hits})
  const post=tick>settings.prefixTicks&&pressure.length?'actual-wall-pressure:'+JSON.stringify(pressure):violation(g);if(post){failure={tick,reason:post,command,pre,post:{x:p.x,z:p.z,y:p.altitude,a:p.azimuth,v:p.v,owner:chunkIndex(p.x,p.z),halo:halo(p)}};return post}
  if(g.warps!==initialWarp)return 'warp'
  const id=chunkIndex(p.x,p.z);if(owners.at(-1)!==id){owners.push(id);first[id]??=tick}
  for(const q of [...before,...halo(p)])allFoot.add(q)
  const rd=street(p.x,p.z);maxRoad=Math.max(maxRoad,rd);if(rd<8)roadTicks++;peak=Math.max(peak,p.v);lastGood=[p.x,p.z,p.azimuth,p.v]
  if(checkPrefix){const q=checkPrefix.state;assert.equal(p.x,q.x);assert.equal(p.z,q.z);assert.equal(p.altitude,q.y);assert.equal(p.azimuth,q.a);assert.equal(p.mx,q.mx);assert.equal(p.mz,q.mz);assert.equal(d.yawRate,q.yaw);assert.equal(p.s,q.s);assert.equal(id,q.owner);assert.equal(g.hits,q.hits);assert.equal(g.trafficFlow.destroyed,q.trafficDestroyed)}
  if(capture)rows.push({command,owner:id,footprint:halo(p),x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,gear:p.gear,roadDistance:rd})
  return null
 }
 for(const row of prefix.rows.slice(0,settings.prefixTicks)){const e=update(row.command,row);assert(!e,'original prefix violation '+e)}
 const last=prefix.rows[settings.prefixTicks-1].state;assert(p.x===last.x&&p.z===last.z&&p.s===last.s&&g.hits===2&&g.trafficFlow.destroyed===1)
 const guide=(dir,lane)=>dir==='east'?Math.atan2(settings.look,-(lane-p.z)):dir==='west'?Math.atan2(-settings.look,-(lane-p.z)):dir==='north'?Math.atan2(lane-p.x,settings.look):Math.atan2(lane-p.x,-settings.look)
 let reason='limit',ok=false;const legs=settings.legs
 for(let n=0;n<settings.limit;n++){
  let leg=legs[phase],c=leg.dir==='east'||leg.dir==='west'?p.x:p.z,increasing=leg.dir==='east'||leg.dir==='south'
  if(phase<legs.length-1&&(increasing?c>=leg.end:c<=leg.end)){entries.push({phase,tick,x:p.x,z:p.z,v:p.v});phase++;leg=legs[phase];c=leg.dir==='east'||leg.dir==='west'?p.x:p.z;increasing=leg.dir==='east'||leg.dir==='south'}
  if(phase===legs.length-1&&(increasing?c>=leg.end:c<=leg.end)){ok=true;reason='target';break}
  const delta=angle(guide(leg.dir,leg.lane)-p.azimuth),control=delta-settings.damp*d.yawRate
  const near=phase<legs.length-1&&Math.abs(leg.end-c)<settings.slowDist,target=near||Math.abs(delta)>.3?(leg.turn??settings.turn):(leg.cruise??settings.cruise)
  const command={throttle:p.v<target?.4:0,brake:p.v>target+settings.margin?.4:0,steer:Math.abs(control)>settings.dead?Math.sign(control):0,handbrake:0,nitro:false}
  const e=update(command);if(e){reason=e;break}
 }
 const recovery=ok?g.recoveryPoint():null,recoveryOwner=recovery?chunkIndex(recovery.x,recovery.z):null,id=chunkIndex(p.x,p.z),delta=recovery?Math.hypot(p.x-recovery.x,p.z-recovery.z):null
 return {ok,reason,tick,safeTicks:failure?tick-1:tick,phase,owners,first,footprint:[...allFoot].sort((a,b)=>a-b),newOwners:owners.filter(t=>!old91.has(t)),newFootprint:[...allFoot].filter(t=>!old91.has(t)).sort((a,b)=>a-b),firstMissing91,entries,peak,maxRoad,roadTicks,final:lastGood,district:districtName(lastGood[0],lastGood[1]),finalOwner:chunkIndex(lastGood[0],lastGood[1]),recovery,recoveryOwner,recoveryDelta:delta,settings,failure,...(capture?{rows}:{}),trafficTicks,hitTicks,wallPrefix,wallAfter,sourceNoTravel:g.warps===initialWarp}
}
const plans=[]
if(mode==='spine'){
 for(const lane of [-230,-231,-232,-233,-234,-235,-237.5,-238,-239,-241,-243])for(const x of [-224,-228,-231,-232])for(const cruise of [10,12,8,16])plans.push({...cfg,cruise,legs:[{dir:'west',lane:243.2,end:x},{dir:'south',lane,end:1005}]})
}else if(mode==='eastcross' || mode==='eastouter'){
 const base=JSON.parse(fs.readFileSync(out+'/spine-best.json','utf8')),spine=base.good[0];assert(spine)
 const outer=mode==='eastouter'
 for(const z of outer?[947,950,953,955]:[827,830,833,836,839])for(const lane of outer?[955,964,957,962]:[832.5,835,837,844,845,846])for(const turn of [5,7,8])for(const cruise of [10,12,14])plans.push({...spine.settings,turn,limit:50000,legs:[spine.settings.legs[0],{...spine.settings.legs[1],end:z},{dir:'east',lane,end:1020,cruise}]})
 }else if(mode==='lowercut'){
 const base=JSON.parse(fs.readFileSync(out+'/eastcross-best.json','utf8')),r=base.all.find(r=>r.reason==='missingHalo:282'&&r.trafficTicks.length===1&&r.newOwners.includes(281)&&!r.newFootprint.includes(204));assert(r)
 for(const end of [320,330,340,310])plans.push({...r.settings,legs:[...r.settings.legs.slice(0,2),{...r.settings.legs[2],end}]})
 }else if(mode==='bottomwest'){
 const base=JSON.parse(fs.readFileSync(out+'/eastouter-best.json','utf8')),r=base.good[0];assert(r)
 for(const z of [948,952,955,958])for(const lane of [964,965,963,967])for(const turn of [7,6,8])plans.push({...r.settings,limit:50000,legs:[r.settings.legs[0],{...r.settings.legs[1],end:z,turn},{dir:'east',lane,end:-160,cruise:10,turn}]})
 }else if(mode==='nightwest-map'){
 const base=JSON.parse(fs.readFileSync(out+'/nightwest-best.json','utf8')),r=base.good[0];assert(r)
 for(const z of [493,490,487,485,480])for(const lane of [475,484,485,476])for(const turn of [7,6,8])plans.push({...r.settings,limit:60000,legs:[...r.settings.legs.slice(0,3),{...r.settings.legs[3],end:z,turn},{dir:'east',lane,end:660,cruise:10,turn}]})
 }else if(mode==='nighteast2'){
 const base=JSON.parse(fs.readFileSync(out+'/eastouter-best.json','utf8')),r=base.good[0];assert(r)
 for(const x of [828,832,836,839])for(const lane of [845,844,846,847,850])for(const turn of [7,6,8])for(const cruise of [10,12,8])plans.push({...r.settings,limit:60000,legs:[...r.settings.legs.slice(0,2),{...r.settings.legs[2],end:x,turn},{dir:'north',lane,end:525,cruise,turn}]})
}else throw Error('mode')
fs.mkdirSync(out,{recursive:true});let all=[],good=[],best=null
for(const plan of plans){const r=run(plan);all.push(r);if(r.ok)good.push(r);const score=new Set(r.newOwners).size*100000+r.safeTicks-(r.trafficTicks.filter(q=>q.tick>plan.prefixTicks).length)*1000;
 if(!best||r.ok&&!best.ok||r.ok===best.ok&&score>best.score){best={...r,score};console.log('BEST',JSON.stringify({mode,tasks:all.length,...r}))}
 if(good.length>=4||all.length>=40)break;if(all.length%12===0)console.log('SEARCH',mode,all.length,'good',good.length)
}
fs.writeFileSync(out+'/'+mode+'-best.json',JSON.stringify({all,good,best})+'\n',{flag:'wx'})
if(best?.ok){const exact=run(best.settings,true);assert(exact.ok&&exact.tick===best.tick);fs.writeFileSync(out+'/'+mode+'-route.json',JSON.stringify(exact)+'\n',{flag:'wx'})}
console.log('SOUTH_ROUTE_SEARCH_DONE',JSON.stringify({mode,trials:all.length,good:good.length,best:best?{ok:best.ok,reason:best.reason,owner:best.finalOwner,tick:best.tick,newCenters:new Set(best.newOwners).size,newFootprint:best.newFootprint}:null}))
