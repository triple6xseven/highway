import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const [pair,descriptor,searchRoot,out]=process.argv.slice(2)
const hash=b=>createHash('sha256').update(b).digest('hex')
const raw=fs.readFileSync(descriptor);assert.equal(hash(raw),'6c6f227e340a3124bc421d2da9632eee1f217df3c1dbe00b97bdb29bc9f42385')
const cat=JSON.parse(raw),allowed=new Set(cat.owners.map(o=>o.id)),old48=new Set(cat.owners.filter(o=>o.prior!=='northPending').map(o=>o.id))
const load=(side,n)=>import(pathToFileURL(path.resolve(pair,side,'src',n+'.js')).href)
const [orig,obs,c0,c1,blocks,atlas,witness]=await Promise.all([load('original','city/drive'),load('observer','city/drive'),load('original','conditions'),load('observer','conditions'),load('original','city/blocks'),load('original','city/atlas'),load('observer','city/walls')])
assert.equal(hash(fs.readFileSync(path.resolve(pair,'original/src/city/walls.js'))),'ecf3b3fa5323e1b520a28a527859aa4c00a11714b08f329984886e7a8d4ae1f1')
assert.equal(hash(fs.readFileSync(path.resolve(pair,'observer/src/city/walls.js'))),'adacba87867b939c63c9f1fffc4680e307d8f04ffc6d669f099d54221b79e8d2')
function halo(p){return [...new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>blocks.chunkIndex(p.x+dx,p.z+dz))))].sort((a,b)=>a-b)}
function state(g){
 const p=g.player,d=p.dynamics
 return {x:p.x,z:p.z,y:p.altitude,a:p.azimuth,mx:p.mx,mz:p.mz,yaw:d.yawRate,s:p.s,owner:blocks.chunkIndex(p.x,p.z),gear:p.gear,reverse:!!p.reverse,airborne:!!p.airborne,ground:g.ground.structure?'solid':g.ground.ramp?'ramp':'terrain',hits:g.hits,streetTotal:g.streets.total,streetActive:[...g.streets.active.keys()],trafficDestroyed:g.trafficFlow.destroyed,closePasses:p.closePasses,roadDistance:atlas.street(p.x,p.z),district:atlas.districtName(p.x,p.z),zone:atlas.mapDistrict(p.x,p.z),v:p.v,loose:p.loose,ridge:!!p.ridge,bankRate:d.bankRate,endRate:d.endRate,warp:g.warps,time:g.time,footprint:halo(p)}
}
const inputs=[
 ['north-spine','spines-east.json','f10491202004658ab1e8f4de7c38c1e0864b82be2ac72e30d4bf66c9e4bff63c'],
 ['east-glassline','eastloop-east.json','03e07035055fe17a2ec7de0e0d655933164e621b72ae441eca288af38581b06e'],
 ['west-lateral','westlateral-east.json','9db9d4a5478fa6cef89f0e9f98ff962045946192af8a53c799f23658b50cb2d4'],
 ['west-bridge','westnear-west.json','fb503f68299553837a9458d6c37773e19f3a64c503fb34ffc2f0fa9e8b1d83f2']]
fs.mkdirSync(out,{recursive:true})
const summaries=[]
for(const [label,file,pin]of inputs){
 const data=fs.readFileSync(path.join(searchRoot,file));assert.equal(hash(data),pin);const tape=JSON.parse(data);assert(tape.ok&&tape.sourceNoTravel)
 const a=new orig.City(668,31,'sport'),b=new obs.City(668,31,'sport');c0.setWeather(a,'clear');c1.setWeather(b,'clear')
 const initial=a.warps;assert.deepEqual(state(a),state(b));assert.equal(a.player.x,0);assert.equal(a.player.z,127);witness.drainRouteWitness()
 let seq=[189],first={},oldRefusal=null,numeric=0,pressureCount=0,pressureInNew=0,pressureEvents=[],maxRoad=0,perOwner={},roadTicks=0,peak=0,foot=new Set(halo(a.player));const rows=[]
 for(const [index,row]of tape.rows.entries()){
  const tick=index+1,command=row.command,before=halo(a.player);assert(before.every(t=>allowed.has(t))&&before.length<=4)
  if(oldRefusal===null&&before.some(q=>!old48.has(q)))oldRefusal={tick,missing:before.filter(q=>!old48.has(q))}
  assert([0,.4].includes(command.throttle)&&[0,.4].includes(command.brake)&&[-1,0,1].includes(command.steer)&&!command.nitro&&command.handbrake===0)
  a.step(1/120,command);b.step(1/120,command)
  const p=state(a),q=state(b),pressure=witness.drainRouteWitness()
  assert.deepEqual(p,q,'observer must not change actual source physics')
  for(const k of ['x','z','y','a','mx','mz','yaw','s','gear','owner','roadDistance']){assert.equal(p[k],row[k],label+' exact original saved trajectory '+tick+' '+k);numeric++}
  assert.deepEqual(p.footprint,row.footprint,'actual original post source halo')
  assert(p.ground==='terrain'&&!p.airborne&&!p.reverse&&!p.ridge&&!p.loose&&!p.hits&&!p.streetTotal&&!p.trafficDestroyed&&!p.bankRate&&!p.endRate&&p.warp===initial&&Math.abs(p.x)<1071&&Math.abs(p.z)<1071&&p.footprint.every(t=>allowed.has(t)))
  if(pressure.length){pressureCount+=pressure.length;if(!old48.has(p.owner)||before.some(t=>!old48.has(t)))pressureInNew+=pressure.length;pressureEvents.push({tick,owner:p.owner,events:pressure})}
  if(seq.at(-1)!==p.owner){seq.push(p.owner);first[p.owner]??=tick}
  for(const q of [...before,...p.footprint])foot.add(q)
  const o=perOwner[p.owner]??(perOwner[p.owner]={centerTicks:0,roadTicks:0,first:tick,last:tick});o.centerTicks++;o.last=tick;if(p.roadDistance<8){roadTicks++;o.roadTicks++};maxRoad=Math.max(maxRoad,p.roadDistance);peak=Math.max(peak,p.v)
  const {v,loose,ridge,bankRate,endRate,warp,time,footprint,...stageState}=p
  rows.push({command,state:stageState,sourceFootprint:footprint})
 }
 assert.deepEqual(seq,tape.owners);assert.deepEqual(first,tape.first);assert.deepEqual([...foot].sort((a,b)=>a-b),tape.footprint);assert.deepEqual(oldRefusal,tape.firstMissing48)
 assert.equal(roadTicks,tape.roadTicks);assert.equal(maxRoad,tape.maxRoad);assert.equal(peak,tape.peak)
 const recover=a.recoveryPoint(),recoveryOwner=blocks.chunkIndex(recover.x,recover.z);assert.deepEqual(recover,tape.recovery);assert.equal(recoveryOwner,blocks.chunkIndex(a.player.x,a.player.z))
 const result={label,sourceRevision:cat.sourceRevision,sourceTree:cat.sourceTree,sourceNoTravel:true,settings:tape.settings,sourcePrefixTicks:tape.sourcePrefixTicks,ticks:rows.length,owners:seq,first,footprint:[...foot].sort((a,b)=>a-b),old48Refusal:oldRefusal,sourceContactPressure:pressureCount,sourcePressureInProposedOwners:pressureInNew,pressureEvents,roadTicks,maxRoad,peak,recovery:recover,recoveryOwner,recoveryDelta:tape.recoveryDelta,sourceObserverNumericComparisons:numeric,perOwner,newCenters:seq.filter(q=>!old48.has(q)),newFootprint:[...foot].filter(q=>!old48.has(q)).sort((a,b)=>a-b),rows}
 const bytes=JSON.stringify(result)+'\n';fs.writeFileSync(path.join(out,label+'.json'),bytes,{flag:'wx'})
 const {rows:omitted,...summary}=result;summaries.push({...summary,sha256:hash(bytes)})
 console.log('ACTUAL_SOURCE_ROUTE_REPLAY',JSON.stringify({label,ticks:result.ticks,newCenters:result.newCenters,newFootprint:result.newFootprint,old48Refusal:oldRefusal,pressureCount,pressureInNew,roadTicks,numeric,recoveryOwner,sha256:hash(bytes)}))
}
fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summaries)+'\n',{flag:'wx'})
console.log('ACTUAL_SOURCE_ROUTE_REPLAY_DONE',JSON.stringify({routeCount:summaries.length,totalTicks:summaries.reduce((a,b)=>a+b.ticks,0),pressure:summaries.reduce((a,b)=>a+b.sourceContactPressure,0),pressureInNew:summaries.reduce((a,b)=>a+b.sourcePressureInProposedOwners,0),newCenters:[...new Set(summaries.flatMap(r=>r.newCenters))].sort((a,b)=>a-b),newFootprint:[...new Set(summaries.flatMap(r=>r.newFootprint))].sort((a,b)=>a-b)}))
