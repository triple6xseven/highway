import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const [source,descriptor,eastFile,westFile,out,plansFile]=process.argv.slice(2)
const hash=b=>createHash('sha256').update(b).digest('hex')
const d=fs.readFileSync(descriptor);assert.equal(hash(d),'6c6f227e340a3124bc421d2da9632eee1f217df3c1dbe00b97bdb29bc9f42385')
const catalogue=JSON.parse(d),review=new Set(catalogue.owners.map(o=>o.id)),old48=new Set(catalogue.owners.filter(o=>o.prior!=='northPending').map(o=>o.id))
const load=n=>import(pathToFileURL(path.resolve(source,'src',n+'.js')).href)
const {City}=await load('city/drive'),{setWeather}=await load('conditions'),{chunkIndex}=await load('city/blocks'),{street,districtName}=await load('city/atlas')
const prefixes={}
for(const [k,p,sha]of [['east',eastFile,'21802f6b72c8ca6a5318065c956336635a6259caf0487bcf7990b32bc5135aad'],['west',westFile,'99a700d1d134503bc79a11b6d0ce64affddce667418eca03305583f680a1caaf']]){const raw=fs.readFileSync(p);assert.equal(hash(raw),sha);prefixes[k]=JSON.parse(raw)}
const cfg={look:15,damp:.22,margin:.8,dead:.035,cruise:12,turn:7,slowDist:15}
const turnAngle=a=>Math.atan2(Math.sin(a),Math.cos(a))
const halo=p=>[...new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>chunkIndex(p.x+dx,p.z+dz))))].sort((a,b)=>a-b)
function violation(g){
 const p=g.player,d=p.dynamics
 if(Math.abs(p.x)>=1071||Math.abs(p.z)>=1071)return 'wrap-boundary'
 const need=halo(p);if(!need.every(t=>review.has(t)))return 'missingHalo:'+need.filter(t=>!review.has(t)).join(',')
 if(p.airborne||p.ridge||p.loose!==0||g.ground.structure||g.ground.ramp||d.bankRate!==0||d.endRate!==0||p.reverse)return 'support:'+JSON.stringify({air:p.airborne,ridge:p.ridge,loose:p.loose,structure:g.ground.structure?.serial??g.ground.structure?.index??(g.ground.structure?'other':null),ramp:!!g.ground.ramp,reverse:!!p.reverse,bank:d.bankRate,end:d.endRate})
 if(g.hits!==0)return 'wallHit:'+g.hits
 if(g.streets.total!==0)return 'streetHit:'+Array.from(g.streets.active.keys()).join(',')
 if(g.trafficFlow.destroyed!==0)return 'traffic:'+g.trafficFlow.destroyed
 return null
}
function run(settings,capture=false){
 const prefix=prefixes[settings.prefix],g=new City(668,31,'sport');setWeather(g,'clear');const p=g.player,d=g.player.dynamics,initialWarp=g.warps
 assert(p.x===0&&p.z===127&&p.s===0)
 let owners=[189],allFoot=new Set(halo(p)),first={},firstMissing48=null,rows=[],entries=[],maxRoad=0,roadTicks=0,tick=0,peak=0,phase=0
 const steps=prefix.rows
 function update(command,checkPrefix){
  const before=halo(p)
  if(!firstMissing48&&before.some(q=>!old48.has(q)))firstMissing48={tick:tick+1,missing:before.filter(q=>!old48.has(q))}
  const beforeReason=violation(g);if(beforeReason)return beforeReason
  g.step(1/120,command);tick++
  const post=violation(g);if(post)return post
  if(g.warps!==initialWarp)return 'warp'
  const id=chunkIndex(p.x,p.z);if(owners.at(-1)!==id){owners.push(id);first[id]??=tick}
  for(const q of [...before,...halo(p)])allFoot.add(q)
  const rd=street(p.x,p.z);maxRoad=Math.max(maxRoad,rd);if(rd<8)roadTicks++;peak=Math.max(peak,p.v)
  if(checkPrefix){
   const q=checkPrefix.state
   assert.equal(p.x,q.x);assert.equal(p.z,q.z);assert.equal(p.altitude,q.y);assert.equal(p.azimuth,q.a);assert.equal(p.mx,q.mx);assert.equal(p.mz,q.mz);assert.equal(d.yawRate,q.yaw);assert.equal(p.s,q.s);assert.equal(id,q.owner)
  }
  if(capture)rows.push({command,owner:id,footprint:halo(p),x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,gear:p.gear,roadDistance:rd})
  return null
 }
 for(const r of steps){const error=update(r.command,capture?r:null);if(error)return {ok:false,reason:'prefix:'+error,tick,owners,footprint:[...allFoot].sort((a,b)=>a-b)}}
 const last=steps.at(-1).state;assert(p.x===last.x&&p.z===last.z&&p.s===last.s)
 const guide=(dir,lane)=>dir==='east'?Math.atan2(settings.look,-(lane-p.z)):dir==='west'?Math.atan2(-settings.look,-(lane-p.z)):dir==='north'?Math.atan2(lane-p.x,settings.look):Math.atan2(lane-p.x,-settings.look)
 let reason='limit',ok=false
 const legs=settings.legs
 for(let n=0;n<settings.limit;n++){
  let leg=legs[phase],c=leg.dir==='east'||leg.dir==='west'?p.x:p.z,increasing=leg.dir==='east'||leg.dir==='south'
  if(phase<legs.length-1&&(increasing?c>=leg.end:c<=leg.end)){entries.push({phase,tick,x:p.x,z:p.z,v:p.v});phase++;leg=legs[phase];c=leg.dir==='east'||leg.dir==='west'?p.x:p.z;increasing=leg.dir==='east'||leg.dir==='south'}
  if(phase===legs.length-1&&(increasing?c>=leg.end:c<=leg.end)){ok=true;reason='target';break}
  const angle=turnAngle(guide(leg.dir,leg.lane)-p.azimuth),control=angle-settings.damp*d.yawRate
  const near=phase<legs.length-1&&Math.abs(leg.end-c)<settings.slowDist,target=near||Math.abs(angle)>.3?(leg.turn??settings.turn):(leg.cruise??settings.cruise)
  const command={throttle:p.v<target?.4:0,brake:p.v>target+settings.margin?.4:0,steer:Math.abs(control)>settings.dead?Math.sign(control):0,handbrake:0,nitro:false}
  const e=update(command);if(e){reason=e;break}
 }
 const recovery=g.recoveryPoint(),recoveryOwner=recovery?chunkIndex(recovery.x,recovery.z):null,id=chunkIndex(p.x,p.z),delta=recovery?Math.hypot(p.x-recovery.x,p.z-recovery.z):null
 return {ok,reason,prefix:settings.prefix,tick,sourcePrefixTicks:steps.length,phase,owners,first,footprint:[...allFoot].sort((a,b)=>a-b),newOwners:owners.filter(t=>!old48.has(t)),newFootprint:[...allFoot].filter(t=>!old48.has(t)).sort((a,b)=>a-b),firstMissing48,entries,peak,maxRoad,roadTicks,final:[p.x,p.z,p.azimuth,p.v],district:districtName(p.x,p.z),finalOwner:id,recovery,recoveryOwner,recoveryDelta:delta,settings,...(capture?{rows}:{}),sourceNoTravel:g.warps===initialWarp}
}

const plansRaw=fs.readFileSync(plansFile),plans=JSON.parse(plansRaw)
assert.equal(plans.length,4)
fs.mkdirSync(out,{recursive:true})
for(const x of plans){
 const r=run(x.settings,true);assert(r.ok,'the fixed original source route must still reach its target')
 const data=JSON.stringify(r)+'\n';assert.equal(hash(data),x.sha256,x.filename+' exact original fixed route')
 fs.writeFileSync(path.join(out,x.filename),data,{flag:'wx'})
 console.log('FIXED_ORIGINAL_ROUTE',x.filename,r.tick,hash(data))
}
