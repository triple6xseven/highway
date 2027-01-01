import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const [pair,archive,plansFile,prefixFile,out]=process.argv.slice(2)
const hash=b=>createHash('sha256').update(b).digest('hex')
const ar=fs.readFileSync(archive),raw=fs.readFileSync(plansFile),pr=fs.readFileSync(prefixFile)
assert.equal(hash(ar),'11612369ff57eb6bcf5e37d962666b23a2ec2f186aecf44a04c65f1cab492f3a');assert.equal(hash(raw),'7b5411caa85ec0d2540d1a8baefde4eb3c36ca27d384b61765c6728932b5326c');assert.equal(hash(pr),'73625df354ea4469c8c74e8401cd5c15cfd42a2860b2e03f36f641db1f872a22')
const plans=JSON.parse(raw),prefix=JSON.parse(pr),old91=new Set(JSON.parse(ar).tiles.map(t=>t.id)),allowed=new Set([...old91,...plans.newFootprint]);assert.equal(allowed.size,134)
const load=(side,n)=>import(pathToFileURL(path.resolve(pair,side,'src',n+'.js')).href)
const [orig,obs,c0,c1,blocks,atlas,witness]=await Promise.all([load('original','city/drive'),load('observer','city/drive'),load('original','conditions'),load('observer','conditions'),load('original','city/blocks'),load('original','city/atlas'),load('observer','city/walls')])
for(const [side,pin]of [['original','ecf3b3fa5323e1b520a28a527859aa4c00a11714b08f329984886e7a8d4ae1f1'],['observer','adacba87867b939c63c9f1fffc4680e307d8f04ffc6d669f099d54221b79e8d2']])assert.equal(hash(fs.readFileSync(path.resolve(pair,side,'src/city/walls.js'))),pin)
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));const halo=p=>[...new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>blocks.chunkIndex(p.x+dx,p.z+dz))))].sort((a,b)=>a-b)
function state(g){const p=g.player,d=p.dynamics
 return {x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,owner:blocks.chunkIndex(p.x,p.z),gear:p.gear,reverse:!!p.reverse,airborne:!!p.airborne,ground:g.ground.structure?'solid':g.ground.ramp?'ramp':'terrain',hits:g.hits,streetTotal:g.streets.total,streetActive:[...g.streets.active.keys()],trafficDestroyed:g.trafficFlow.destroyed,closePasses:p.closePasses,roadDistance:atlas.street(p.x,p.z),district:atlas.districtName(p.x,p.z),zone:atlas.mapDistrict(p.x,p.z),v:p.v,loose:p.loose,ridge:!!p.ridge,bankRate:d.bankRate,endRate:d.endRate,warp:g.warps,time:g.time,footprint:halo(p)} }
fs.mkdirSync(out,{recursive:true});let total=0,totalBytes=0;const receipts=[],union=new Set(),centers=new Set()
for(const plan of plans.routes){const settings=plan.settings,a=new orig.City(668,31,'sport'),b=new obs.City(668,31,'sport');c0.setWeather(a,'clear');c1.setWeather(b,'clear');const p=a.player,d=p.dynamics,initial=a.warps;assert.deepEqual(state(a),state(b));assert(p.x===0&&p.z===127&&p.s===0);witness.drainRouteWitness()
 let tick=0,seq=[189],first={},oldRefusal=null,pressureCount=0,pressureAfter=0,pressureInNew=0,pressureByID={},maxRoad=0,perOwner={},roadTicks=0,peak=0,foot=new Set(halo(p)),trafficTicks=[],hitTicks=[],phase=0,entries=[];const rows=[]
 function update(command,checkPrefix){
  const before=halo(p);assert(before.every(t=>allowed.has(t))&&before.length<=4)
  if(oldRefusal===null&&before.some(q=>!old91.has(q)))oldRefusal={tick:tick+1,missing:before.filter(q=>!old91.has(q))}
  const oldTraffic=a.trafficFlow.destroyed,oldHits=a.hits;assert([0,.4].includes(command.throttle)&&[0,.4].includes(command.brake)&&[-1,0,1].includes(command.steer)&&!command.nitro&&command.handbrake===0)
  a.step(1/120,command);b.step(1/120,command);tick++
  const q=state(a),t=state(b),pressure=witness.drainRouteWitness();assert.deepEqual(q,t,'observer must not modify original state')
  assert(q.ground==='terrain'&&!q.airborne&&!q.reverse&&!q.ridge&&!q.loose&&!q.streetTotal&&!q.bankRate&&!q.endRate&&q.warp===initial&&Math.abs(q.x)<1071&&Math.abs(q.z)<1071&&q.footprint.every(t=>allowed.has(t)))
  if(pressure.length){pressureCount+=pressure.length;if(tick>settings.prefixTicks)pressureAfter+=pressure.length;if(!old91.has(q.owner)||before.some(t=>!old91.has(t)))pressureInNew+=pressure.length;for(const e of pressure){pressureByID[e.serial]??=0;pressureByID[e.serial]++}}
  if(checkPrefix){for(const [k,v]of Object.entries(checkPrefix.state))assert.deepEqual(q[k],v,label+' exact original prefix '+tick+' '+k)}
  else assert(q.hits===2&&q.trafficDestroyed===1&&pressure.length===0,'new pressure or impact '+tick)
  if(a.trafficFlow.destroyed!==oldTraffic)trafficTicks.push({tick,owner:q.owner,destroyed:a.trafficFlow.destroyed});if(a.hits!==oldHits)hitTicks.push({tick,owner:q.owner,hits:a.hits})
  if(seq.at(-1)!==q.owner){seq.push(q.owner);first[q.owner]??=tick}
  for(const id of [...before,...q.footprint])foot.add(id)
  const o=perOwner[q.owner]??(perOwner[q.owner]={centerTicks:0,roadTicks:0,first:tick,last:tick});o.centerTicks++;o.last=tick;if(q.roadDistance<8){roadTicks++;o.roadTicks++};maxRoad=Math.max(maxRoad,q.roadDistance);peak=Math.max(peak,q.v)
  const {v,loose,ridge,bankRate,endRate,warp,time,footprint,...stageState}=q;rows.push({command,state:stageState,sourceFootprint:footprint})
 }
 const label=plan.label;for(const row of prefix.rows)update(row.command,row);assert.equal(tick,settings.prefixTicks)
 const guide=(dir,lane)=>dir==='east'?Math.atan2(settings.look,-(lane-p.z)):dir==='west'?Math.atan2(-settings.look,-(lane-p.z)):dir==='north'?Math.atan2(lane-p.x,settings.look):Math.atan2(lane-p.x,-settings.look)
 const legs=settings.legs;let reached=false
 for(let n=0;n<settings.limit;n++){
  let leg=legs[phase],c=leg.dir==='east'||leg.dir==='west'?p.x:p.z,increasing=leg.dir==='east'||leg.dir==='south'
  if(phase<legs.length-1&&(increasing?c>=leg.end:c<=leg.end)){entries.push({phase,tick,x:p.x,z:p.z,v:p.v});phase++;leg=legs[phase];c=leg.dir==='east'||leg.dir==='west'?p.x:p.z;increasing=leg.dir==='east'||leg.dir==='south'}
  if(phase===legs.length-1&&(increasing?c>=leg.end:c<=leg.end)){reached=true;break}
  const delta=angle(guide(leg.dir,leg.lane)-p.azimuth),control=delta-settings.damp*d.yawRate,near=phase<legs.length-1&&Math.abs(leg.end-c)<settings.slowDist,target=near||Math.abs(delta)>.3?(leg.turn??settings.turn):(leg.cruise??settings.cruise)
  update({throttle:p.v<target?.4:0,brake:p.v>target+settings.margin?.4:0,steer:Math.abs(control)>settings.dead?Math.sign(control):0,handbrake:0,nitro:false},null)
 }
 assert(reached&&pressureCount===179&&pressureAfter===0&&pressureInNew===0&&a.warps===initial)
 const recovery=a.recoveryPoint(),recoveryOwner=blocks.chunkIndex(recovery.x,recovery.z),recoveryDelta=Math.hypot(recovery.x-p.x,recovery.z-p.z),footprint=[...foot].sort((a,b)=>a-b),newCenters=seq.filter(t=>!old91.has(t)),newFootprint=footprint.filter(t=>!old91.has(t)),recoveryHalo=halo(recovery)
 for(const [k,v]of Object.entries({tick,owners:seq,first,footprint,oldRefusal,entries,peak,maxRoad,roadTicks,recovery,recoveryOwner,recoveryDelta,newOwners:newCenters,newFootprint,trafficTicks,hitTicks,wallPrefix:pressureCount,wallAfter:pressureAfter}))assert.deepEqual(plan[k==='oldRefusal'?'firstMissing91':k],v,label+' '+k)
 assert(recoveryOwner===blocks.chunkIndex(p.x,p.z)&&recoveryHalo.every(t=>allowed.has(t))&&recoveryDelta>8&&recoveryDelta<24)
 const result={label,sourceRevision:plans.sourceRevision,sourceTree:plans.sourceTree,sourceNoTravel:true,settings,sourcePrefixTicks:settings.prefixTicks,ticks:tick,owners:seq,first,footprint,old91Refusal:oldRefusal,sourceContactPressure:pressureCount,sourcePressureAfterPrefix:pressureAfter,sourcePressureInProposedOwners:pressureInNew,pressureByID,trafficTicks,hitTicks,roadTicks,maxRoad,peak,recovery,recoveryOwner,recoveryDelta,recoveryHalo,perOwner,newCenters,newFootprint,rows}
 const bytes=Buffer.from(JSON.stringify(result)+'\n');fs.writeFileSync(path.join(out,label+'.json'),bytes,{flag:'wx'});total+=tick;totalBytes+=bytes.length;newFootprint.forEach(v=>union.add(v));newCenters.forEach(v=>centers.add(v));const {rows:omit,...receipt}=result;receipts.push({...receipt,sha256:hash(bytes)})
 console.log('SOUTH134_ACTUAL_SOURCE_REPLAY',JSON.stringify({label,ticks:tick,footprint:newFootprint,centers:newCenters,old91Refusal:oldRefusal,pressureCount,pressureAfter,pressureInNew,pressureByID,trafficTicks,hitTicks,recoveryOwner,recoveryDelta,recoveryHalo,sha256:hash(bytes)}))
}
assert.equal(total,142618);assert.deepEqual([...union].sort((a,b)=>a-b),plans.newFootprint);assert.deepEqual([...centers].sort((a,b)=>a-b),plans.newCenters)
const summary=Buffer.from(JSON.stringify({schema:1,sourceRevision:plans.sourceRevision,sourceTree:plans.sourceTree,old91SHA:plans.old91SHA,planSHA:hash(raw),prefixSHA:hash(pr),totalTicks:total,newFootprint:plans.newFootprint,newCenters:plans.newCenters,receipts})+'\n');fs.writeFileSync(path.join(out,'summary.json'),summary,{flag:'wx'});console.log('SOUTH134_SOURCE_REPLAY_ALL_PASS',total,totalBytes,hash(summary),'sixSourceRoutes=true noNewPressure=true noNewTraffic=true noNewHits=true')
