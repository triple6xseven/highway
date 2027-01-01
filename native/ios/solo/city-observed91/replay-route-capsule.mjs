import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const [pair,descriptor,capsule,out]=process.argv.slice(2)
const hash=b=>createHash('sha256').update(b).digest('hex')
const raw=fs.readFileSync(descriptor),packed=fs.readFileSync(capsule);assert.equal(hash(raw),'2a103e56e094ffb8174131e96733631ac55d4a342d9e45244c5549200e3df94a');assert.equal(hash(packed),'28b06f3473fb7e9acc4088b9eb0596d84cee666768e65c972ee63836e085fadd')
const cat=JSON.parse(raw),controls=JSON.parse(packed),allowed=new Set(cat.owners.map(o=>o.id)),old48=new Set(cat.owners.filter(o=>o.prior!=='northPending').map(o=>o.id));assert.equal(allowed.size,91);assert.equal(old48.size,48)
assert.equal(controls.originalRevision,cat.sourceRevision);assert.equal(controls.originalTree,cat.sourceTree)
const load=(side,n)=>import(pathToFileURL(path.resolve(pair,side,'src',n+'.js')).href)
const [orig,obs,c0,c1,blocks,atlas,witness]=await Promise.all([load('original','city/drive'),load('observer','city/drive'),load('original','conditions'),load('observer','conditions'),load('original','city/blocks'),load('original','city/atlas'),load('observer','city/walls')])
for(const [side,pin]of [['original','ecf3b3fa5323e1b520a28a527859aa4c00a11714b08f329984886e7a8d4ae1f1'],['observer','adacba87867b939c63c9f1fffc4680e307d8f04ffc6d669f099d54221b79e8d2']])assert.equal(hash(fs.readFileSync(path.resolve(pair,side,'src/city/walls.js'))),pin)
function halo(p){return [...new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>blocks.chunkIndex(p.x+dx,p.z+dz))))].sort((a,b)=>a-b)}
function state(g){const p=g.player,d=p.dynamics
 return {x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,owner:blocks.chunkIndex(p.x,p.z),gear:p.gear,reverse:!!p.reverse,airborne:!!p.airborne,ground:g.ground.structure?'solid':g.ground.ramp?'ramp':'terrain',hits:g.hits,streetTotal:g.streets.total,streetActive:[...g.streets.active.keys()],trafficDestroyed:g.trafficFlow.destroyed,closePasses:p.closePasses,roadDistance:atlas.street(p.x,p.z),district:atlas.districtName(p.x,p.z),zone:atlas.mapDistrict(p.x,p.z),v:p.v,loose:p.loose,ridge:!!p.ridge,bankRate:d.bankRate,endRate:d.endRate,warp:g.warps,time:g.time,footprint:halo(p)}
}
fs.mkdirSync(out,{recursive:true});let total=0,totalBytes=0
for(const spec of controls.routes){
 const {label,meta}=spec,want=cat.originalRouteReceipts.find(q=>q.label===label);assert(want&&want.sha256===spec.sha256&&meta.ticks===spec.ticks&&meta.sourceNoTravel&&meta.label===label)
 const data=Buffer.from(spec.commands,'base64');assert.equal(data.toString('base64'),spec.commands);assert.equal(data.length,spec.runs*3)
 const a=new orig.City(668,31,'sport'),b=new obs.City(668,31,'sport');c0.setWeather(a,'clear');c1.setWeather(b,'clear');const initial=a.warps;assert.deepEqual(state(a),state(b));assert.equal(a.player.x,0);assert.equal(a.player.z,127);witness.drainRouteWitness()
 let tick=0,seq=[189],first={},oldRefusal=null,pressureCount=0,pressureInNew=0,pressureEvents=[],maxRoad=0,perOwner={},roadTicks=0,peak=0,foot=new Set(halo(a.player));const rows=[]
 for(let k=0;k<data.length;k+=3){const code=data[k],count=data.readUInt16LE(k+1);assert(code<=11&&count>0);const command={throttle:Math.floor(code/3)%2*.4,brake:Math.floor(code/6)*.4,steer:code%3-1,handbrake:0,nitro:false}
  for(let n=0;n<count;n++){
   tick++;const before=halo(a.player);assert(before.every(t=>allowed.has(t))&&before.length<=4)
   if(oldRefusal===null&&before.some(q=>!old48.has(q)))oldRefusal={tick,missing:before.filter(q=>!old48.has(q))}
   a.step(1/120,command);b.step(1/120,command);const p=state(a),q=state(b),pressure=witness.drainRouteWitness();assert.deepEqual(p,q,'observer must not modify original state')
   assert(p.ground==='terrain'&&!p.airborne&&!p.reverse&&!p.ridge&&!p.loose&&!p.hits&&!p.streetTotal&&!p.trafficDestroyed&&!p.bankRate&&!p.endRate&&p.warp===initial&&Math.abs(p.x)<1071&&Math.abs(p.z)<1071&&p.footprint.every(t=>allowed.has(t)))
   if(pressure.length){pressureCount+=pressure.length;if(!old48.has(p.owner)||before.some(t=>!old48.has(t)))pressureInNew+=pressure.length;pressureEvents.push({tick,owner:p.owner,events:pressure})}
   if(seq.at(-1)!==p.owner){seq.push(p.owner);first[p.owner]??=tick}
   for(const q of [...before,...p.footprint])foot.add(q)
   const o=perOwner[p.owner]??(perOwner[p.owner]={centerTicks:0,roadTicks:0,first:tick,last:tick});o.centerTicks++;o.last=tick;if(p.roadDistance<8){roadTicks++;o.roadTicks++};maxRoad=Math.max(maxRoad,p.roadDistance);peak=Math.max(peak,p.v)
   const {v,loose,ridge,bankRate,endRate,warp,time,footprint,...stageState}=p;rows.push({command,state:stageState,sourceFootprint:footprint})
  }
 }
 assert.equal(tick,spec.ticks);const recover=a.recoveryPoint(),recoveryOwner=blocks.chunkIndex(recover.x,recover.z),footprint=[...foot].sort((a,b)=>a-b),newCenters=seq.filter(q=>!old48.has(q)),newFootprint=footprint.filter(q=>!old48.has(q))
 for(const [k,v]of Object.entries({owners:seq,first,footprint,old48Refusal:oldRefusal,sourceContactPressure:pressureCount,sourcePressureInProposedOwners:pressureInNew,pressureEvents,roadTicks,maxRoad,peak,recovery:recover,recoveryOwner,recoveryDelta:Math.hypot(recover.x-a.player.x,recover.z-a.player.z),perOwner,newCenters,newFootprint}))assert.deepEqual(meta[k],v,label+' '+k)
 assert(pressureCount===0&&pressureInNew===0&&recoveryOwner===blocks.chunkIndex(a.player.x,a.player.z)&&meta.sourceObserverNumericComparisons===tick*11)
 const bytes=Buffer.from(JSON.stringify({...meta,rows})+'\n');assert.equal(hash(bytes),spec.sha256,label+' exact prior full tape bytes');fs.writeFileSync(path.join(out,label+'.json'),bytes,{flag:'wx'});total+=tick;totalBytes+=bytes.length;console.log('OBSERVED91_COMPACT_EXACT_REPLAY',label,tick,hash(bytes),'pressure0=true')
}
assert.equal(total,63051);assert.equal(totalBytes,32716020);console.log('OBSERVED91_COMPACT_COMMAND_CAPSULE_PASS',total,totalBytes,'fourByteIdenticalTapes=true')
