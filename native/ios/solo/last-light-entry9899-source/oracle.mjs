import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const [repo,sourcePins,output]=process.argv.slice(2)
const pins=JSON.parse(fs.readFileSync(sourcePins)),sha=b=>createHash('sha256').update(b).digest('hex')
for(const [p,,hash] of pins.rows)assert.equal(sha(fs.readFileSync(path.join(repo,p))),hash,p)
const source=p=>import(pathToFileURL(path.resolve(repo,p)).href)
const {City}=await source('src/city/drive.js'),{chunkIndex}=await source('src/city/blocks.js')
const {elevation,street,ramps,oceanDepth,reefBoundary,region,elevationGradient}=await source('src/city/atlas.js')
const {rampBlocksStop}=await source('src/city/ramp-walls.js')
const {challengeGatesActive}=await source('src/city/street.js'),{contactsAt}=await source('src/city/street-plan.js'),{streetTouches,streetQueryRange}=await source('src/city/street-footprints.js')
const result=[]
function observe(g){const p=g.player;return {point:{x:p.x,z:p.z},azimuth:p.azimuth,altitude:p.altitude,groundHeight:elevation(p.x,p.z),warp:g.warps,ridge:!!p.ridge,prototype:!!p.prototype,away:false}}
function controls(g){const p=g.player,d=p.dynamics;return [p.tank,p.empty?1:0,d.torque,d.axleTorque,p.rpm,p.gear,p.shift,p.boost,p.nitro]}
function snap(g){const p=g.player;return [p.x,p.z,p.altitude,p.azimuth,p.v,p.s,p.mx,p.mz,p.dynamics.yawRate]}
for(let run=0;run<2;run++){
 const g=new City(123,31,'sport'),l=g.arena,p=g.player
 let rng=123;l.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296}
 const before=observe(g);assert.equal(g.warps,0);assert(l.enter(g,true,false));assert.equal(g.warps,1)
 assert.deepEqual(snap(g),[-3,-104,0,0,0,0,0,0,0])
 const entry={pose:snap(g),warp:g.warps,observation:observe(g)},rows=[]
 for(let i=1;i<=1250;i++){
  const prior=snap(g),priorControls=controls(g),picks=l.mine.pickups;g.step(1/120,{throttle:1,brake:0,steer:0,nitro:0,handbrake:0})
  const pose=snap(g),owner=chunkIndex(p.x,p.z),rank=l.rank,overdrive=g.surface.overdrive,refill=l.mine.pickups>picks?.55:0
  const gateEnabled=!!challengeGatesActive(p,g.events?.enabled),postQueries=contactsAt(p.x,p.z).filter(q=>q.kind==='post'&&Math.abs(q.x-p.x)<=streetQueryRange(q.kind)&&Math.abs(q.z-p.z)<=streetQueryRange(q.kind)).map(q=>q.id)
  const postTouches=contactsAt(p.x,p.z).filter(q=>postQueries.includes(q.id)&&streetTouches(q,q.x-p.x,q.z-p.z,Math.sin(p.azimuth),Math.cos(p.azimuth),1.41+Math.min(.65,p.v/120*.5))).map(q=>q.id)
  rows.push({prior,pose,owner,rank,overdrive,refill,priorControls,controls:controls(g),depth:oceanDepth(p.x,p.z),probeDepth:oceanDepth(p.x,p.z-9),reefBoundary:reefBoundary(p.x,p.z),region:region(p.x,p.z),grip:g.surface.grip,loose:p.loose,recovery:g.recovery??null,gateEnabled,postQueries,postTouches,weather:!!g.weather,streetHits:g.streets.total,wallHits:g.hits??0,airborne:p.airborne,ground:[g.ground.y,g.ground.gx,g.ground.gz],ramp:!!g.ground.ramp,structure:!!g.ground.structure,traffic:[p.closePasses,g.trafficFlow.combo,g.trafficFlow.until,g.trafficFlow.reward,g.trafficFlow.serial,g.trafficFlow.destroyed,g.trafficFlow.clock]})
 }
 assert.equal(rows.findIndex(q=>q.owner===134)+1,180)
 assert.equal(rows[530].pose[1],-231.08366295174125)
 assert.equal(rows[530].rank,1);assert.equal(rows[530].overdrive,0)
 assert.equal(rows[531].rank,2);assert.equal(rows[531].overdrive,.063);assert.equal(rows[531].refill,.55)
 assert.equal(rows.findIndex(q=>q.owner===116)+1,552)
 result.push({before,entry,rows})
}
assert.deepEqual(result[0],result[1])
const {before,entry,rows}=result[0]
const rec={before,entry,rows,repeatedRank2SameTick:true}
// This data format does not imply any native mode or travel.
fs.writeFileSync(output,JSON.stringify(rec)+'\n',{flag:'wx'})
console.log(JSON.stringify({entry,center134:180,center116:rows.findIndex(q=>q.owner===116)+1,firstDryFootprintExit:rows.findIndex(q=>q.pose[1]<-276)+1,firstActualWet:rows.findIndex(q=>q.depth>0)+1,firstNextRank:rows.findIndex(q=>q.rank>2)+1,firstReefFootprintExit:rows.findIndex(q=>q.pose[1]<-351)+1,firstOwner98:rows.findIndex(q=>q.owner===98)+1,firstReef98FootprintExit:rows.findIndex(q=>q.pose[1]<-471)+1,rankChanges:rows.map((r,i)=>[i+1,r.rank,r.refill]).filter((q,i)=>i===0||rows[i-1].rank!==q[1]||q[2]!==0),first98ExitRow:rows.find(q=>q.pose[1]<-471),firstFullDepth:rows.findIndex(q=>q.depth===1)+1,postQueries:rows.map((r,i)=>[i+1,r.postQueries]).filter(q=>q[1].length),firstReefExitRow:rows.find(q=>q.pose[1]<-351),firstDryExitRow:rows.find(q=>q.pose[1]<-276),firstWetRow:rows.find(q=>q.depth>0),tapeSHA:sha(fs.readFileSync(output))}))
