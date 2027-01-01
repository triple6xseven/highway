/** Real source topology + address/clock audit, no Swift runtime/admission claims.
 * Usage: node audit.mjs ASHLEY_REPO FULL_SOURCE_DIR SCOPES.json
 * Read only input files, write deterministic JSON receipt to stdout.
 */
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [repo,full,scopePath]=process.argv.slice(2).map(p=>path.resolve(p))
const sha=b=>createHash('sha256').update(b).digest('hex')
const pins=JSON.parse(fs.readFileSync(new URL('./source-pins.json',import.meta.url)))
const importSource=p=>import(pathToFileURL(path.join(repo,p)).href)
for(const [p,git,hash] of pins.rows){
 const b=fs.readFileSync(path.join(repo,p));assert.equal(sha(b),hash,p)
 assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),git)
}
function readInput(p,d){const b=fs.readFileSync(path.join(full,p));assert.equal(sha(b),d,p);return b}
const collision=JSON.parse(readInput('collision-source.json','cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48'))
const prior=JSON.parse(readInput('last-light-height-coverage.json','da5deb89802e92a3a55608476931b130350f0deb572bfb8d06e52f03a3f8bcd7'))
const height=readInput('height.bin','0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a')
const bends=readInput('bends.bin','2a7c98b6301460c2a99492e48219496c6d7f6f7e949a9bf2372a2d96897afbc8')
assert.equal(height.subarray(0,8).toString('ascii'),'HWYHGT01')
assert.equal(height.readUInt32LE(8),324);assert.equal(height.readUInt32LE(12),6724)
assert.equal(collision.sourceRevision,pins.sourceRevision);assert.equal(collision.sourceTree,pins.sourceTree)
const scopes=JSON.parse(fs.readFileSync(scopePath))
const {street,elevation,elevationGradient,ramps,wrap}=await importSource('src/city/atlas.js')
const {insideSolid,chunkIndex,chunks,obstacles}=await importSource('src/city/blocks.js')
const {contactsAt,sites}=await importSource('src/city/street-plan.js')
const {slot}=await importSource('src/city/light-heat.js')
const {City}=await importSource('src/city/drive.js')
// Export only the two actual source private helpers from a test module. The
// import resolves the exact same pinned modules; no production JS is edited.
const modURL=pathToFileURL(path.join(repo,'src/city/light-course.js'))
const original=fs.readFileSync(modURL,'utf8').replace(/from '\.\/([^']+)'/g,(_m,p)=>"from '"+new URL(p,modURL).href+"'")
const {lightStreets,nearest,clear,cornerLine}=await import('data:text/javascript;base64,'+Buffer.from(original+'\nexport {clear,cornerLine};\n').toString('base64'))
const nodes=lightStreets()
assert.equal(nodes.length,285);assert.equal(nodes.reduce((n,a)=>n+a.links.length,0),1042)
const graph=nodes.map(q=>({id:q.id,x:q.x,z:q.z,links:q.links.map(a=>a.id)}))
const generated='// Generated from original lightStreets() BFS; preserve link order.\nimport Foundation\nextension NativeLightNodes {\n    static let original:[LightNode] = [\n'+graph.map(q=>'        .init(id:'+q.id+',x:'+q.x+',z:'+q.z+',links:['+q.links.join(',')+']),').join('\n')+'\n    ]\n}\n'
assert.equal(generated,fs.readFileSync(path.join(repo,'native/ios/solo/last-light/NativeLightNodes.generated.swift'),'utf8'))
const byPoint=new Map(nodes.map(n=>[n.x+','+n.z,n]))
const statID=new Map(obstacles.map((s,i)=>[s,i])),streetID=new Map(sites.map((s,i)=>[s,i]))
assert.deepEqual([statID.size,streetID.size,chunks.length],[1369,11310,324])
const sorted=s=>[...new Set(s)].sort((a,b)=>a-b)
function owner(x,z){return chunkIndex(x,z)}
// Mirror the audited ordinary City ±9m terrain and ±17m warming square, not
// calls into the native Stage. This course is entirely within ±960; no wrap.
function footprint(x,z,r){
 assert(Math.abs(x)+r<1080&&Math.abs(z)+r<1080,'not non-seam')
 const lo=owner(x-r,z-r),hi=owner(x+r,z+r),a=lo%18,b=hi%18,c=Math.floor(lo/18),d=Math.floor(hi/18)
 assert(b>=a&&b-a<=1&&d>=c&&d-c<=1)
 const ids=[lo];if(b!==a)ids.push(c*18+b);if(d!==c){ids.push(d*18+a);if(b!==a)ids.push(hi)}
 return ids
}
function connected(ids,origin){
 const open=[origin];for(const at of open)for(const id of ids)if(!open.includes(id)&&Math.abs(id%18-at%18)+Math.abs(Math.floor(id/18)-Math.floor(at/18))===1)open.push(id)
 return open.sort((a,b)=>a-b)
}
function neighborhood(ids){
 if(!ids.length||ids.length>4||new Set(ids).size!==ids.length)return false
 const xs=ids.map(i=>i%18),zs=ids.map(i=>Math.floor(i/18))
 return Math.max(...xs)-Math.min(...xs)<=1&&Math.max(...zs)-Math.min(...zs)<=1&&connected(ids,ids[0]).length===ids.length
}
class Refusal extends Error{constructor(why,missing=[]){super(why);this.missing=missing}}
function wanted(x,z,current,scope){
 if(!neighborhood(current)||current.some((v,i)=>!scope.has(v)||(i>0&&current[i-1]>=v)))throw new Refusal('invalidWindow')
 const center=owner(x,z)
 if(!current.includes(center))throw new Refusal('centerNotResident')
 const need=footprint(x,z,9),missing=need.filter(i=>!scope.has(i))
 if(missing.length)throw new Refusal('unsupportedFootprint',missing)
 const warm=connected(footprint(x,z,17).filter(i=>scope.has(i)),center)
 if(warm.every(id=>current.includes(id)))return current
 const next=warm.slice();for(const id of current)if(!next.includes(id)&&neighborhood([...next,id]))next.push(id)
 return next.sort((a,b)=>a-b)
}
function heightAt(x,z){
 const u=(wrap(x)+1080)/3,v=(wrap(z)+1080)/3,i=Math.floor(u),j=Math.floor(v),t=Math.floor(i/40)+18*Math.floor(j/40),c=i%40,r=j%40,a=u-i,b=v-j,o=16+t*6724
 const h=(dx,dz)=>height.readFloatLE(o+4*((r+dz)*41+c+dx))
 const rt=h(1,0),lb=h(0,1)
 if(a+b<=1)return a*rt+b*lb+h(0,0)*(1-a-b)
 return (1-b)*rt+(1-a)*lb+(a+b-1)*h(1,1)
}
function streetAt(x,z){
 const phase=wrap(x+480),v=(wrap(z)+1080)/3,j=Math.floor(v),a=bends.readFloatLE(j*4),b=bends.readFloatLE(((j+1)%720)*4)
 const bend=a+(b-a)*(v-j)
 return Math.min(Math.abs(phase)<180?Math.min(Math.abs(phase-bend),Math.abs(Math.abs(phase)-120)):Math.abs(x-120*Math.round(x/120)),Math.abs(z-120*Math.round(z/120)))
}
let checkedHeight=0,checkedGradient=0,checkedStreet=0,checkedContact=0,checkedStatic=0
const values=createHash('sha256'),checkedTiles=new Set(),memo=new Map()
function equalNumber(a,b){assert(Object.is(a,b),[a,b]);const t=Buffer.alloc(8);t.writeDoubleLE(a);values.update(t)}
const compareList=(a,b)=>assert.deepEqual(a,b)
function geom(x,z){
 const key=x+','+z;if(memo.has(key))return memo.get(key)
 const i=owner(x,z),tile=collision.tiles[i],actual=chunks[i]
 if(!checkedTiles.has(i)){
  checkedTiles.add(i);compareList(actual.nearby.map(o=>statID.get(o)),tile.staticNearby)
  compareList(actual.solids.map(o=>statID.get(o)),tile.staticOwned);checkedStatic++
 }
 const col=Math.floor((x-tile.x)/20),row=Math.floor((z-tile.z)/20)
 assert(0<=col&&col<6&&0<=row&&row<6)
 const list=contactsAt(x,z);compareList(list.map(o=>streetID.get(o)),tile.contactBins[6*row+col]);checkedContact++
 const y=elevation(x,z),d=street(x,z),g={};elevationGradient(x,z,g)
 equalNumber(y,heightAt(x,z));checkedHeight++
 equalNumber(g.gx,.5*(heightAt(x+1,z)-heightAt(x-1,z)));equalNumber(g.gz,.5*(heightAt(x,z+1)-heightAt(x,z-1)));checkedGradient+=2
 equalNumber(d,streetAt(x,z));checkedStreet++
 const result={y,d,list};memo.set(key,result);return result
}
function clearReason(x,z){
 const {d,y}=geom(x,z)
 let reason=''
 if(d>=2)reason='street'
 else if(insideSolid(x,y+.7,z,5))reason='solid'
 else if(ramps.some(r=>Math.abs(x-r.x)<r.w/2+3.6&&Math.abs(z-r.z-(r.dir??1)*r.d/2)<r.d/2+4))reason='ramp'
 assert.equal(clear(x,z),reason==='')
 return reason
}
let gridReject=[],gridClear=[]
for(let z=-960;z<=960;z+=120)for(let x=-960;x<=960;x+=120){
 const reason=clearReason(x,z)
 if(reason)gridReject.push([x,z,reason]);else gridClear.push([x,z])
}
assert.equal(gridClear.length,285);assert(gridClear.every(([x,z])=>byPoint.has(x+','+z)))
const edges=[],rejectedEdges=[]
for(const a of nodes)for(const [dx,dz] of [[120,0],[0,120]]){
 const b=byPoint.get((a.x+dx)+','+(a.z+dz));if(!b)continue
 let failures=[]
 for(let d=5;d<120;d+=5){const x=a.x+dx*d/120,z=a.z+dz*d/120,r=clearReason(x,z);if(r)failures.push([d,r])}
 assert.equal(a.links.includes(b),failures.length===0)
 assert.equal(b.links.includes(a),failures.length===0)
 if(failures.length)rejectedEdges.push({from:a.id,to:b.id,first:failures[0],count:failures.length})
 else edges.push([a.id,b.id])
}
assert.equal(edges.length,521)
const nodeTiles=nodes.map(n=>({id:n.id,tiles:footprint(n.x,n.z,9)}))
assert.deepEqual(nodeTiles,prior.nodeCoverage)
const edgeTiles=nodes.flatMap(a=>a.links.map(b=>({from:a.id,to:b.id,tiles:sorted([...footprint(a.x,a.z,9),...footprint(b.x,b.z,9)])})))
assert.deepEqual(edgeTiles,prior.edgeCoverage)
const required=sorted(nodeTiles.flatMap(n=>n.tiles));assert.deepEqual(required,Array.from({length:324},(_,i)=>i))
// Model every continuous centerline ownership interval in BOTH directions.
// Exact endpoints and all +/-17, +/-9 and center owner boundary crossings,
// plus intervals on either side. Midpoints are enough because owner
// membership is constant on the open intervals. The source 5m clear
// predicate is independent (not a continuous swept physics proof).
const cuts=[0,9,17,103,111,120]
const parameter=sorted([...cuts,...cuts.slice(1).map((v,i)=>(v+cuts[i])/2)])
const allScope=new Set(required)
let states=0,windowChanges=0,maxResident=0,missingTests=0,wrongWindowTests=0
for(const e of edgeTiles){
 const a=nodes[e.from],b=nodes[e.to],dx=(b.x-a.x)/120,dz=(b.z-a.z)/120
 const start=footprint(a.x,a.z,9),target=footprint(b.x,b.z,9)
 let resident=start,seen=[]
 const absent=e.tiles.find(i=>!start.includes(i));assert(absent!==undefined)
 const narrow=new Set(required.filter(i=>i!==absent));let narrowResident=start,refused=false
 for(const d of parameter){
  const x=a.x+dx*d,z=a.z+dz*d,need=footprint(x,z,9)
  const next=wanted(x,z,resident,allScope)
  assert(need.every(i=>next.includes(i)));assert(neighborhood(next));assert(next.includes(owner(x,z)))
  states++;if(next!==resident)windowChanges++;maxResident=Math.max(maxResident,next.length);resident=next
  seen.push(...need)
  if(!refused){
   const old=[...narrowResident]
   try{narrowResident=wanted(x,z,narrowResident,narrow)}
   catch(error){assert(error instanceof Refusal);assert.equal(error.message,'unsupportedFootprint');assert(error.missing.includes(absent));assert.deepEqual(narrowResident,old);refused=true;missingTests++}
  }
 }
 assert(refused);assert(target.every(i=>resident.includes(i)));assert.deepEqual(sorted(seen),e.tiles)
 assert.throws(()=>wanted(a.x,a.z,[324],allScope),e=>e.message==='invalidWindow')
 assert.throws(()=>wanted(a.x,a.z,[0],allScope),e=>e.message==='centerNotResident')
 wrongWindowTests+=2
}
// Continuous owner set exists iff *all* required tiles of each undirected
// edge are selected. Counts are address coverage, not live qualified paths.
const summaries={}
for(const [k,v] of Object.entries(scopes))if(k.startsWith('scope')||k.startsWith('sourceOnly')){
 const m=new Set(v),covered=n=>n.tiles.every(id=>m.has(id)),c=new Set(nodeTiles.filter(covered).map(n=>n.id)),allowed=edgeTiles.filter(covered)
 const from0=new Set(),todo=[0];if(c.has(0))from0.add(0)
 for(const i of todo)if(from0.has(i))for(const e of allowed)if(e.from===i&&!from0.has(e.to)){from0.add(e.to);todo.push(e.to)}
 const f=slot(0),start=footprint(f.x,f.z,9)
 summaries[k]={owners:m.size,completeNodes:c.size,completeDirectedEdges:allowed.length,nodeZeroReachableNodes:from0.size,missingStartFootprint:start.filter(i=>!m.has(i)),missingNodeOwners:required.filter(i=>!m.has(i))}
}
// Controlled original corner-decision census, never installed geometry.
// Test each directed perpendicular transition at 3 legal approach gaps and
// compare actual private original cornerLine with the same explicit decision
// using verified source height/ordered collision bins for every queried point.
const cornerDigest=createHash('sha256')
let turnCount=0,arcTests=0,arcQueries=0,arcAccepted=0,arcRejected={}
for(const n of nodes)for(const prev of n.links)for(const exit of n.links){
 const ux=(prev.x-n.x)/120,uz=(prev.z-n.z)/120,vx=exit.x-n.x,vz=exit.z-n.z
 if(ux*vx+uz*vz!==0)continue;turnCount++
 for(const gap of [50,52.5,55]){
  const p={x:n.x+ux*gap,z:n.z+uz*gap}
  const actual=cornerLine(p,n,exit)
  const ax=p.x-n.x,az=p.z-n.z,bx=vx*.45,bz=vz*.45
  let reason=''
  for(let i=8;i<=40;i++){
   const t=i/48,s=1-t,x=n.x+ax*s*s+bx*t*t,z=n.z+az*s*s+bz*t*t,{d,y,list}=geom(x,z);arcQueries++
   if(d<6.4)continue
   if(d>14.2)reason='street'
   else if(insideSolid(x,y+.7,z,1.96))reason='solid'
   else if(list.some(o=>((x-o.x)**2+(z-o.z)**2)<(1.84+(o.radius??o.w))**2))reason='prop'
   else if(ramps.some(r=>Math.abs(x-r.x)<r.w*.5+2&&Math.abs(z-r.z-(r.dir??1)*r.d*.5)<r.d*.5+2))reason='ramp'
   if(reason)break
  }
  assert.equal(!!actual,reason==='')
  if(actual){assert.deepEqual([actual.ax,actual.az,actual.bx,actual.bz,actual.t,actual.exit.id],[ax,az,bx,bz,0,exit.id]);arcAccepted++}
  else arcRejected[reason]=(arcRejected[reason]??0)+1
  cornerDigest.update(JSON.stringify([prev.id,n.id,exit.id,gap,reason])+'\n');arcTests++
 }
}
// Actual whole original City, not round-oracle's scripted player pose or fake travel.
// Capture the real event update order via public snapshot observations, unchanged
// City.step. Two seeded runs, stock car 31 and real controls, no pose injection.
const actualRuns=[]
for(const bots of [false,true]){
 const g=new City(123,31,'sport'),l=g.arena;let rng=123;l.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296}
 const before={warp:g.warps,x:g.player.x,z:g.player.z,altitude:g.player.altitude}
 assert(l.enter(g,true,bots));assert(!l.enter(g,true,bots))
 assert.deepEqual({x:g.player.x,z:g.player.z,azimuth:g.player.azimuth},slot(0));assert.equal(g.warps,before.warp+1)
 assert.equal(l.heat.cars.length,bots?10:1);assert.equal(g.player.tank,1)
 const entry={warp:g.warps,x:g.player.x,z:g.player.z,altitude:g.player.altitude,owners:footprint(g.player.x,g.player.z,9),nearestNode:nearest(g.player).id}
 let actualSteps=0,distinctBeforeAfter=0,maxDistance=0,change=[],honkStarted=false
 for(let i=1;i<=1152;i++){
  const priorPose={x:g.player.x,z:g.player.z,heat:l.heat.elapsed,rank:l.rank,pickups:l.mine.pickups}
  g.step(1/120,{throttle:1,brake:0,steer:0,nitro:0,handbrake:0})
  if(l.heat.elapsed!==priorPose.heat){
   actualSteps++;assert.equal(i%4,0);assert.equal(l.mine.place,0);assert.equal(l.mine.x,priorPose.x);assert.equal(l.mine.z,priorPose.z)
   const gap=Math.hypot(l.mine.x-g.player.x,l.mine.z-g.player.z)
   if(gap>0)distinctBeforeAfter++;maxDistance=Math.max(maxDistance,gap)
  }
  if(l.rank!==priorPose.rank||l.mine.pickups!==priorPose.pickups){
   assert(l.mine.pickups>priorPose.pickups);assert.equal(g.surface.overdrive,(l.rank-1)*.063)
   change.push({tick:i,rank:l.rank,pickups:l.mine.pickups,appliedSamePhysicalTick:g.surface.overdrive,z:g.player.z,x:g.player.x})
  }
  if(i===240&&bots){const old=l.heat.pairs.length;l.honk(0);assert.equal(l.heat.pairs.length,old+1);honkStarted=true}
 }
 assert.equal(actualSteps,288);assert.equal(distinctBeforeAfter,actualSteps);assert(change.length>0)
 const end={x:g.player.x,z:g.player.z,warp:g.warps,rank:l.rank,pickups:l.mine.pickups,elapsed:l.heat.elapsed}
 l.leave(g);assert(!l.active);assert.equal(l.phase,'');assert.equal(g.warps,end.warp);assert.equal(g.player.x,end.x);assert.equal(g.player.z,end.z);assert(g.settle)
 actualRuns.push({bots,before,entry,actualPhysicalTicks:1152,actualHeatSteps:actualSteps,observedPriorPoseOnEveryHeatStep:true,distinctPreAndPostPose:distinctBeforeAfter,maxPreToPostDistance:maxDistance,rankChanges:change,honkStarted,end,leavePreservedPoseAndWarp:true})
}
const answer={schema:'last-light-route-runtime-ownership-source-v1',sourceRevision:pins.sourceRevision,sourceTree:pins.sourceTree,sourceClosureFiles:pins.rows.length,graphIDOrderSHA:sha(Buffer.from(generated)),nodes:nodes.length,directedEdges:edgeTiles.length,undirectedEdges:edges.length,gridReject,rejectedEdges,actualSourceClearInteriorChecks:edges.length*23,all324RequiredByOriginalNodeFootprints:true,priorHeightCoverageExact:true,routeGuardModel:{samplesPerDirectedEdge:parameter.length,states,windowChanges,maxResident,missingOwnerAtomicRefusals:missingTests,wrongWindowRefusals:wrongWindowTests,actualSwiftExecution:false},scopes:summaries,controlledSourceCorners:{directedTurns:turnCount,arcTests,arcQueries,accepted:arcAccepted,rejected:arcRejected,digest:cornerDigest.digest('hex')},sourceStoreComparisons:{uniquePositions:memo.size,baseHeight:checkedHeight,gradientComponents:checkedGradient,roadDistance:checkedStreet,orderedCollisionBins:checkedContact,actualStaticOwners:checkedStatic,numericBitDigest:values.digest('hex'),allBitExact:true},actualOriginalCity:actualRuns,productBuild:scopes.build,linkedMarkers:scopes.linkedMarkers,menuOffersLastLight:false,actualNativeTravelOrDisplay:false,nativeModeActivation:false}
console.log(JSON.stringify(answer,null,2))
