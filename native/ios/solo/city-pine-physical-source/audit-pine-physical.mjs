import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
const [source,fullFile,archiveFile,catalogFile,coverageFile,tapeFile]=process.argv.slice(2),sha=b=>createHash('sha256').update(b).digest('hex');
const read=(p,h)=>{const b=fs.readFileSync(p);assert.equal(sha(b),h,p);return b},load=p=>import(pathToFileURL(path.resolve(source,p)).href);
const pins={'src/city/street-plan.js':'06df30b40a82d2f08d9084a3b43f8e17957fe4cc7f4f2794e6c1bb680d5b6180','src/city/street.js':'cd0c0ca86c7649a76c95110b215c9a729083e9efe4e63c2d831c85718147c028','src/city/street-footprints.js':'9b4ab9eea660f2ea1a90a7afd8cb02ca04e9dbc6abc79d0c5a8c75be1cc702e4','src/city/drive.js':'b08b25d4bff48f1cce9f7540828c484496f151a34b62f0e989ab242807dc43b7','src/city/curbs.js':'f88f6cbca2503b801e5ddc90216a540f4c25c082a6c4da1dd49b7ec8a9f01774','src/city/blocks.js':'555e8bb98b107ae8b3a3dbd708f800567c400983940f7ac34290f0794b37300c','src/city/atlas.js':'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2'};
for(const [p,h]of Object.entries(pins))read(path.join(source,p),h);
const [atlas,blocks,plan,foot,street,drive]=await Promise.all(['src/city/atlas.js','src/city/blocks.js','src/city/street-plan.js','src/city/street-footprints.js','src/city/street.js','src/city/drive.js'].map(load));
const full=JSON.parse(read(fullFile,'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48'));
const archive=JSON.parse(read(archiveFile,'868e348315dec2126c056b4448300fbc10ed34bc4dc57be9e63088983ec170d1'));
const catalogue=JSON.parse(read(catalogFile,'1d4e7b91c6798cbb36d00a1298ca458c3ff6ca207314b001279cc3869ca911f2'));
const coverage=JSON.parse(read(coverageFile,'9ba9b6273b91d53b5044a1e6e2ce018cb83d8c5fce1df798cc77e355ef9b665d'));
const tape=JSON.parse(read(tapeFile,'7c2e1bf055226ac361e4890ce5e23ebb4fadf38bb7324f9875b408348cdb3499'));
const city=new drive.City(668,31,'sport');assert(city.streets instanceof street.StreetState);assert.equal(city.setup.mass,1345);
const guard=new Set(archive.tiles.map(t=>t.id)),visual=new Set(coverage.extensionSelectedPines),pineIDs=new Set(catalogue.pines.map(t=>t.id)),pineOwners=new Set(catalogue.groupOwners);
assert.equal(plan.forest.pine.length,1331);assert.equal(plan.sites.length,11310);assert.equal(visual.size,86);
assert.equal(archive.streetRecords.filter(r=>r.kind==='pine').length,0);
for(const [i,t] of plan.forest.pine.entries()){
 assert.equal(t.id,6614+i);const o=plan.sites[t.id],r=full.streetRecords[t.id],v=catalogue.pines[i];
 assert.equal(o.kind,'pine');for(const k of Object.keys(o))assert.equal(t[k],o[k],`visual copy physical field ${k} ${t.id}`);
 assert.deepEqual({...o,queryRange:foot.streetQueryRange(o.kind)},r);
 assert.equal(o.w,.22);assert.equal(o.d,.22);assert.equal(o.mass,97);assert.equal(o.sound,'wood');assert.equal(o.cs,1);assert.equal(o.sn,0);assert.equal(r.queryRange,5);
 assert.equal(v.owner,blocks.chunkIndex(o.x,o.z));assert(plan.streetsAt(o.x,o.z).includes(o));assert(!guard.has(v.owner));
}
let counts={owned:0,bins:0,pineRefs:0,pineBins:0,crossRefs:0},rows=[],cross=[];
for(const q of full.tiles){
 const x=q.x,z=q.z,owned=plan.streetsAt(x+60,z+60).map(o=>o.id);assert.deepEqual(owned,q.streetOwned);
 const own=owned.filter(id=>pineIDs.has(id)),bins=[],nearby=new Set();
 for(let j=0;j<6;j++)for(let i=0;i<6;i++){
  const ids=plan.contactsAt(x+(i+.5)*20,z+(j+.5)*20).map(o=>o.id),n=j*6+i;
  assert.deepEqual(ids,q.contactBins[n],`actual original contact order owner ${q.id} bin ${n}`);counts.bins++;
  const pines=ids.filter(id=>pineIDs.has(id));
  if(pines.length){counts.pineBins++;counts.pineRefs+=pines.length;bins.push({bin:n,ids:pines});for(const id of pines){nearby.add(id);const o=plan.sites[id],actualOwner=blocks.chunkIndex(o.x,o.z);
    if(actualOwner!==q.id){counts.crossRefs++;cross.push({candidateOwner:q.id,bin:n,id,actualOwner})}}}
 }
 if(own.length||bins.length){
  assert(!guard.has(q.id),'no currently admitted134 pine ownership or contact bin');counts.owned+=own.length;
  rows.push({owner:q.id,owned:own,nearby:[...nearby].sort((a,b)=>a-b),bins,visibleFacingIDs:own.filter(id=>visual.has(id))})
 }
}
assert.equal(counts.owned,1331);assert.equal(counts.bins,324*36);
const routeRows=[{state:{x:0,z:127,y:0,a:0,owner:189},sourceFootprint:[170,171,188,189]},...tape.rows.slice(0,6889)];
let minDistance=Infinity,minPair,routePineCandidateTicks=0,routeExtensionPineCandidateTicks=0,routeOwnerPineCandidates=0;
for(const [i,r] of routeRows.entries()){
 const p=r.state,pine=plan.contactsAt(p.x,p.z).filter(o=>o.kind==='pine');
 if(pine.length){routePineCandidateTicks++;if(i>=4056)routeExtensionPineCandidateTicks++}
 for(const id of visual){const o=plan.sites[id],dist=Math.hypot(atlas.wrap(o.x-p.x),atlas.wrap(o.z-p.z));if(i>=4056&&dist<minDistance){minDistance=dist;minPair={tick:i,driverOwner:p.owner,sourceID:id,treeOwner:blocks.chunkIndex(o.x,o.z),x:p.x,z:p.z,treeX:o.x,treeZ:o.z}}}
 for(const id of r.sourceFootprint){const t=full.tiles[id];if(t.streetOwned.some(i=>pineIDs.has(i))||t.contactBins.some(b=>b.some(i=>pineIDs.has(i))))routeOwnerPineCandidates++}
}
assert.equal(routePineCandidateTicks,0);assert.equal(routeOwnerPineCandidates,0);
const routeOwners=Object.fromEntries(rows.filter(r=>r.visibleFacingIDs.length).map(r=>[r.owner,r.visibleFacingIDs]));
const ledger={schema:1,sourceRevision:full.sourceRevision,sourceTree:full.sourceTree,sourcePins:pins,sourceCollisionSHA:sha(fs.readFileSync(fullFile)),actualCityStreetState:true,stockMass:city.setup.mass,shape:{w:.22,d:.22,queryRange:5,mass:97,sound:'wood',cs:1,sn:0,response:'actual StreetState.tick heavy tree'},counts,ownerCount:pineOwners.size,contactOwnerCount:rows.length,owners:rows,crossOwnerCandidates:cross,route:{sourceTicks:6889,extensionTicks:2834,routePineCandidateTicks,routeExtensionPineCandidateTicks,routeOwnerPineCandidates,routeFacingVisualIDs:coverage.extensionSelectedPines,routeFacingVisualOwners:routeOwners,minHorizontalDistance:minDistance,minPair},selected134PineRecordCount:0,sourceOnly:true,noDriveGrant:true};
fs.writeFileSync('CityOriginalPinePhysicalLedger.generated.json',JSON.stringify(ledger)+'\n');
console.log('PINE_ORIGINAL_REGISTRY_PASS',JSON.stringify({counts,ownerCount:pineOwners.size,contactOwnerCount:rows.length,crossOwners:[...new Set(cross.map(x=>x.candidateOwner))],routeFacingOwners:Object.fromEntries(Object.entries(routeOwners).map(([k,v])=>[k,v.length])),routePineCandidateTicks,routeOwnerPineCandidates,minDistance,minPair,sha:sha(fs.readFileSync('CityOriginalPinePhysicalLedger.generated.json'))}));
