import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const [repo,sourcePins,collision,tapeFile]=process.argv.slice(2),pins=JSON.parse(fs.readFileSync(sourcePins)),sha=b=>createHash('sha256').update(b).digest('hex')
for(const [p,,hash] of pins.rows)assert.equal(sha(fs.readFileSync(path.join(repo,p))),hash,p)
const c=fs.readFileSync(collision);assert.equal(sha(c),'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48')
const manifest=JSON.parse(c),tile=manifest.tiles[116],source=p=>import(pathToFileURL(path.resolve(repo,p)).href)
const {elevation,elevationGradient,street,reefBoundary,oceanDepth,region,wrap}=await source('src/city/atlas.js')
const {floorAt}=await source('src/city/drive.js'),{insideSolid,chunkIndex}=await source('src/city/blocks.js')
const {bodyWallCandidates}=await source('src/city/walls.js'),{contactsAt}=await source('src/city/street-plan.js')
const {rampBlocksStop}=await source('src/city/ramp-walls.js')
const t=fs.readFileSync(tapeFile);assert.equal(sha(t),'e256c8622068d9a362a0d2df6d4bc1725a762b2080f880594978e43610be784a')
const tape=JSON.parse(t)
const lowX=-4,highX=-2,lowZ=-276,highZ=-240,halo=9
assert.deepEqual([tile.x,tile.z,tile.region,tile.floorRamps,tile.pool],[-120,-360,1,[],null])
const disjoint=(x0,x1,z0,z1)=>x1<lowX||x0>highX||z1<lowZ||z0>highZ
// Analytical conservative rectangle: all cached static candidates,
// including rock's .66 envelope + margin5, disjoint at ALL altitudes.
const staticIDs=tile.staticNearby,staticClearance=[]
for(const id of staticIDs){
 const q=manifest.staticRecords[id],factor=q.kind==='rock'?.66:.5
 const dx=q.w*factor+5,dz=q.d*factor+5
 assert(disjoint(q.x-dx,q.x+dx,q.z-dz,q.z+dz),id)
 staticClearance.push({id,dx,dz,x:q.x,z:q.z,clearance:Math.max(lowX-(q.x+dx),(q.x-dx)-highX,lowZ-(q.z+dz),(q.z-dz)-highZ)})
}
assert.equal(staticIDs.length,6)
// Original wall mask whole corridor lies in column15 and rows11..15.
const col=Math.floor((lowX+120)/7.5),first=Math.floor((lowZ+360)/7.5),last=Math.floor((highZ+360-.000001)/7.5)
assert.equal(col,Math.floor((highX+120)/7.5))
for(let row=first;row<=last;row++)assert.equal(tile.wallRows[row]&(1<<col),0)
const propIDs=[...new Set(tile.contactBins.flat())].sort((a,b)=>a-b),propClearance=[]
assert.deepEqual(propIDs,tile.streetOwned)
for(const id of propIDs){
 const q=manifest.streetRecords[id],r=q.queryRange
 assert(disjoint(q.x-r,q.x+r,q.z-r,q.z+r),id)
 propClearance.push({id,r,clearance:Math.max(lowX-(q.x+r),(q.x-r)-highX,lowZ-(q.z+r),(q.z-r)-highZ)})
}
assert.equal(propIDs.length,26)
// Exact periodic terrain interpolation: all 3m vertices influencing
// center rectangle AND its ±1m original gradient queries are zero.
let latticeWords=0
for(let z=-279;z<=-237;z+=3)for(let x=-6;x<=0;x+=3){assert.equal(elevation(x,z),0);latticeWords++}
// Reef SDF is z+290 in the complete closed support rectangle
// x∈[-13,7],z∈[-285,-231]: a<0, b>0, no wrap. Since min is 5,
// the exact original smooth(-20,5,...) clamps to1 => oceanDepth0.
const support={x:[lowX-halo,highX+halo],z:[lowZ-halo,highZ+halo]}
assert(support.x[0]>-320&&support.x[1]<320)
assert(support.z[0]+840>518&&support.z[1]+840<1080)
assert.equal(support.z[0]+290,5)
let probes=0,sourceProps=0
for(let ix=0;ix<=16;ix++)for(let iz=0;iz<=144;iz++){
 const x=lowX+ix/8,z=Math.min(highZ-.000001,lowZ+iz/4)
 assert.equal(chunkIndex(x,z),116);assert.equal(region(x,z),1)
 const f=floorAt(x,z,0);assert.equal(f.y,0);assert.equal(f.gx,0);assert.equal(f.gz,0);assert(!f.ramp&&!f.structure)
 assert(street(x,z)<=4);assert(!insideSolid(x,.7,z,2.5));assert(!rampBlocksStop(x,z,0))
 assert.equal(bodyWallCandidates(x,z).length,0)
 for(const q of contactsAt(x,z)){sourceProps++;assert(Math.abs(wrap(q.x-x))>5.31||Math.abs(wrap(q.z-z))>5.31)}
 for(const dx of [-halo,halo])for(const dz of [-halo,halo])assert.equal(oceanDepth(x+dx,z+dz),0)
 probes++
}
const start=tape.rows.findIndex(q=>q.owner===116)+1,stop=tape.rows.findIndex(q=>q.pose[1]<lowZ)+1,wet=tape.rows.findIndex(q=>q.depth>0)+1
assert.deepEqual([start,stop,wet],[552,628,645])
for(const row of tape.rows.slice(start-1,stop-1)){
 assert.equal(row.pose[0],-3);assert.equal(row.pose[2],0);assert.equal(row.region,1);assert.equal(row.depth,0);assert.equal(row.probeDepth,0)
 assert.equal(row.grip,1);assert.equal(row.loose,0);assert.equal(row.rank,2);assert.equal(row.overdrive,.063);assert.equal(row.refill,0)
}
assert(tape.rows[stop-1].probeDepth>0 && tape.rows[stop-1].depth===0 && tape.rows[wet-1].depth>0)
const firstWet=tape.rows[wet-1]
assert.equal(firstWet.grip,1) // visual depth is not a new physics grip rule.
console.log(JSON.stringify({owner:116,bounds:{x:[lowX,highX],z:[lowZ,highZ],zUpperExclusive:true},halo,support,analyticalReefBoundaryMin:5,wallMask:{col,first,last},staticClearance,propClearance,latticeWords,probes,sourceProps,sourceEntry:start,dryPrefixLastTick:stop-1,dryEnvelopeRefusal:stop,actualCenterWetTick:wet,dryExit:tape.rows[stop-1],wetFirst:firstWet,sourceCheckpointAtStop:tape.rows[stop-2].recovery},null,2))
