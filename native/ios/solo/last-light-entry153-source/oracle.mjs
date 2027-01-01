import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const [repo,sourcePins,output]=process.argv.slice(2)
const pins=JSON.parse(fs.readFileSync(sourcePins)),sha=b=>createHash('sha256').update(b).digest('hex')
for(const [p,,hash] of pins.rows)assert.equal(sha(fs.readFileSync(path.join(repo,p))),hash,p)
const source=p=>import(pathToFileURL(path.resolve(repo,p)).href)
const {City}=await source('src/city/drive.js'),{chunkIndex}=await source('src/city/blocks.js')
const {elevation,street,ramps}=await source('src/city/atlas.js')
const {rampBlocksStop}=await source('src/city/ramp-walls.js')
const result=[]
function snap(g){const p=g.player;return [p.x,p.z,p.altitude,p.azimuth,p.v,p.s,p.mx,p.mz,p.dynamics.yawRate]}
for(let run=0;run<2;run++){
 const g=new City(123,31,'sport'),l=g.arena,p=g.player
 let rng=123;l.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296}
 assert.equal(g.warps,0);assert(l.enter(g,true,false));assert.equal(g.warps,1)
 assert.deepEqual(snap(g),[-3,-104,0,0,0,0,0,0,0])
 const entry={pose:snap(g),warp:g.warps,weather:g.weather,checkpoint:g.checkpoint},rows=[]
 for(let i=1;i<=532;i++){
  const prior=snap(g),before=l.mine.pickups;g.step(1/120,{throttle:1,brake:0,steer:0,nitro:0,handbrake:0})
  const pose=snap(g),owner=chunkIndex(p.x,p.z),rank=l.rank,overdrive=g.surface.overdrive,refill=l.mine.pickups>before?.55:0
  rows.push({prior,pose,owner,rank,overdrive,refill})
 }
 assert.equal(rows.findIndex(q=>q.owner===134)+1,180)
 assert.equal(rows[530].pose[1],-231.08366295174125)
 assert.equal(rows[530].rank,1);assert.equal(rows[530].overdrive,0)
 assert.equal(rows[531].rank,2);assert.equal(rows[531].overdrive,.063);assert.equal(rows[531].refill,.55)
 result.push({entry,rows})
}
assert.deepEqual(result[0],result[1])
const {entry,rows}=result[0]
const rec={entry,rows,repeatedRank2SameTick:true}
// This data format does not imply any native mode or travel.
fs.writeFileSync(output,JSON.stringify(rec)+'\n',{flag:'wx'})
console.log(JSON.stringify({entry,center134:180,prior532:rows[531].prior,result532:rows[531],tapeSHA:sha(fs.readFileSync(output))}))
