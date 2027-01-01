import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
const [source,collision]=process.argv.slice(2),sha=b=>createHash('sha256').update(b).digest('hex');
const sourceLeaf=path.join(source,'src/city/street-plan.js'),leafHash='06df30b40a82d2f08d9084a3b43f8e17957fe4cc7f4f2794e6c1bb680d5b6180';
assert.equal(sha(fs.readFileSync(sourceLeaf)),leafHash);
const {forest}=await import(pathToFileURL(sourceLeaf).href);const cb=fs.readFileSync(collision);assert.equal(sha(cb),'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48');const original=JSON.parse(cb);
const groups=new Map(),pines=forest.pine.map((q,i)=>{
 assert.equal(q.id,6614+i);assert.equal(q.kind,'pine');assert.equal(q.scale,q.h*.1);assert(Object.keys(q).length===14);
 const raw=original.streetRecords[q.id];for(const k of ['id','kind','x','y','z','w','d','h','mass','sound','cs','sn'])assert.equal(q[k],raw[k],`source visual vs physical ${q.id} ${k}`);
 const owner=Math.floor((q.x+1080)/120)+18*Math.floor((q.z+1080)/120);
 if(!groups.has(owner))groups.set(owner,[]);groups.get(owner).push(q.id);
 const x=Math.floor(q.x/120)*120+60,z=Math.floor(q.z/120)*120+60;
 assert.equal(owner,Math.floor((x+1080)/120)+18*Math.floor((z+1080)/120));
 return {id:q.id,owner,x:q.x,y:q.y,z:q.z,angle:q.angle,scale:q.scale,h:q.h};
});
assert.equal(pines.length,1331);
const result={schema:1,sourceRevision:original.sourceRevision,sourceTree:original.sourceTree,sourceStreetPlanSHA:leafHash,originalCollisionSourceSHA:sha(cb),kind:'city.forest.pine.original.visual-only',sourceOrder:'Original forest.pine insertion order; grouped by first tile insertion as nightlife.makePalms',treeRadius:16,cap:210,ecoCap:136,base:0.8,groupOwners:[...groups.keys()],groups:[...groups].map(([owner,ids])=>({owner,ids})),pines};
const out=Buffer.from(JSON.stringify(result)+'\n');fs.writeFileSync('CityOriginalPinePlacements.generated.json',out);console.log('ORIGINAL_PINE_CATALOGUE_PASS',JSON.stringify({count:pines.length,groups:groups.size,first:pines[0].id,last:pines.at(-1).id,bytes:out.length,sha:sha(out)}));
