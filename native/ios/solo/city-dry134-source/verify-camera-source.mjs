import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
const [source,resources,tape,cameraFile,assetReceipt,glbFile]=process.argv.slice(2);
const sha=b=>createHash('sha256').update(b).digest('hex');
const read=(p,pin)=>{const b=fs.readFileSync(p);assert.equal(sha(b),pin,p);return b};
const load=p=>import(pathToFileURL(path.resolve(source,p)).href);
const pins={'src/city/air.js':'40acf9c6a2b9cd34ff415e9428f16111c21d87f966b2014b853d906e2565b78e','src/city/atlas.js':'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2','src/draw-window.js':'0eca5cd21d05b378431f4e9518d9c179a5df7a8154481e75db12eaa2562df44a','src/city/keep.js':'6cb9f655b2f29b45fd41f0ac962fe9572a99a0b7fa0068c67ca8cab6de4b6ebe','src/city/nightlife.js':'6d0164fcf0ecede5e6e75b2e427456ebc1049dd3035aec69801c1cdf0763625e','src/city/monuments.js':'b4d597dcaaf244dd154ef846d7056de6442f238a9ba95fa319c618bcdf514cde','src/city/street-plan.js':'06df30b40a82d2f08d9084a3b43f8e17957fe4cc7f4f2794e6c1bb680d5b6180','src/island-assets.js':'7fc2aa729ce1f8c00fb3852a39c72694172dbeed81d9fa74dfb00472d1f877fb','src/city/keep-plan.js':'b9052ebd24ed12f00ddd2c6660ca03095337968de7b9f59397cc51258ab12048','node_modules/three/build/three.core.js':'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578'};
for(const [p,h]of Object.entries(pins))read(path.join(source,p),h);
const [T,air,atlas,dw,keepModule,keepPlan,streetPlan,nightlife,art,{GLTFLoader}]=await Promise.all(['node_modules/three/build/three.module.js','src/city/air.js','src/city/atlas.js','src/draw-window.js','src/city/keep.js','src/city/keep-plan.js','src/city/street-plan.js','src/city/nightlife.js','src/island-assets.js','node_modules/three/examples/jsm/loaders/GLTFLoader.js'].map(load));assert.equal(T.REVISION,'187');
const base=JSON.parse(read(path.join(resources,'CityPopulationAssetsV1/Buildings/buildings.v1.json'),'a2adb8cf5c6592a2871bae2efbf7ed44f533993c33709362459ebfe52b7644a7'));
const prior=JSON.parse(read(path.join(resources,'CityAsterionFacadePrior/SupplementReceipt.v1.json'),'9e70f88d562f99051ededddf8fe9ae6092dd3b03b8cb211a0ede834508e37226'));
const ast=JSON.parse(read(path.join(resources,'CityAsterionFacades/AsterionFacadeReceipt.json'),'1f960c5123837cfc3d4b81702f0ac4e92642c0e5cb4ba0910ab4c5360648e76c'));
const add=JSON.parse(read(assetReceipt,'d2dfc27a6be1abeb3c46eecf28ad4a3ac41342e315102b37135d5237330b1d45'));
const packed=new Set([...base.rows.filter(r=>r.packed).map(r=>r.id),...prior.records.map(r=>r.id),...ast.records.map(r=>r.id)]);
const supplied=new Set(add.records.map(r=>r.id)),allPacked=new Set([...packed,...supplied]);assert.equal(packed.size,177);assert.equal(allPacked.size,188);
const sourceTape=JSON.parse(read(tape,'7c2e1bf055226ac361e4890ce5e23ebb4fadf38bb7324f9875b408348cdb3499'));
const cameraBytes=fs.readFileSync(cameraFile),frames=JSON.parse(cameraBytes);assert.equal(frames.length,6890);
const pinnedTape=[{state:{x:0,z:127,y:0,owner:189,streetActive:[]}},...sourceTape.rows.slice(0,6889)];
const mod=n=>(n%18+18)%18,reach=305.76,rad=Math.ceil((reach+base.margin)/120+.5),end=Math.min(rad+1,18-rad);
const windows=base.rows.map(t=>{const w={bounds:new Float32Array(t.window),count:t.indices};w.coarse=dw.groupBounds(w,false);return w});
const box=new T.Box3(),scratchGeo=new T.BufferGeometry(),off=new T.Vector3(),eye=new T.Vector3(),frustum=new T.Frustum(),clip=new T.Matrix4(),cam=new T.PerspectiveCamera();
const scene=new T.Scene(),u={};
for(const [key,value]of Object.entries({clock:0,tideTime:0,flow:0,abyss:0,magic:0,submerged:0,reach,groundTint:new T.Vector3(),horizonColor:new T.Vector3(),storm:new T.Vector4(0,0,0,0),squall:new T.Vector4(0,0,0,0)}))u[key]={value};
const sky=air.makeAtmosphere(scene,u); // source initialization resets reach=380; original view applies Eco visibility next
u.reach.value=reach;u.horizonRange.value=660.04;assert.equal(u.reach.value,305.76);const snow=scene.children.find(o=>o.isPoints);assert(snow);
const kscene=new T.Scene(),g=keepModule.makeKeep(kscene,u,()=>{});let step;do{step=g.next()}while(!step.done);const updateKeep=step.value;
const keepPools=kscene.children.filter(o=>o.isInstancedMesh),keepOther=kscene.children.filter(o=>!o.isInstancedMesh);assert.equal(keepPools.length,6);
const glb=read(glbFile,'76fd5761deea3b84b820663d5f41f97208d60b6f6c7ffe627020df8f56e68e51');
const {palm}=art.islandGeometry(await new GLTFLoader().parseAsync(Uint8Array.from(glb).buffer,''));
const forestScene=new T.Scene(),trees=nightlife.makePalms(forestScene,u,palm,()=>{});
let treeStep;do{treeStep=trees.next()}while(!treeStep.done);const updateTrees=treeStep.value;
const [palmMesh,pineMesh]=forestScene.children.filter(o=>o.isInstancedMesh);assert(palmMesh&&pineMesh);
const pineGeometry=pineMesh.geometry;
const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);let geometryOffset=0;
const geometryChunks=[],geometryRows=[];
for(const [name,attr]of [...Object.entries(pineGeometry.attributes),['index',pineGeometry.index]]){
 const bytes=raw(attr.array);geometryRows.push({name,component:attr.array.constructor.name,itemSize:attr.itemSize,normalized:attr.normalized,count:attr.count,offset:geometryOffset,bytes:bytes.length,sha256:sha(bytes)});
 geometryChunks.push(bytes);geometryOffset+=bytes.length
}
const geometryBytes=Buffer.concat(geometryChunks);fs.writeFileSync('DrySouthOriginalPine.native-source.bin',geometryBytes);
fs.writeFileSync('DrySouthOriginalPineReceipt.json',JSON.stringify({sourceRevision:sourceTape.sourceRevision,sourceTree:sourceTape.sourceTree,sourceOnly:true,componentLayout:'Exact original Three geometry arrays; no Metal layout/pipeline permission',geometryBytes:geometryBytes.length,geometrySHA:sha(geometryBytes),attributes:geometryRows},null,2)+'\n');
const pineIDs=new Set(streetPlan.forest.pine.map(t=>t.id)),palmIDs=new Set(streetPlan.forest.palm.map(t=>t.id));
assert(pinnedTape.every(r=>!(r.state.streetActive??[]).some(id=>pineIDs.has(id)||palmIDs.has(id))),'no original tree hit active, exact no damage source selection');
const allSelectedPines=new Set(),extensionSelectedPines=new Set(),extensionSelectedPalms=new Set(),actualPineFrame=[];
const selectedTreeIDs=(mesh,sites,p)=>{
 const candidates=new Map();
 for(const t of sites){const key=[Math.fround(p.x+atlas.wrap(t.x-p.x)),Math.fround(p.z+atlas.wrap(t.z-p.z))].join(',');assert(!candidates.has(key),'ambiguous exact tree row');candidates.set(key,t.id)}
 const a=mesh.instanceMatrix.array,ids=[];
 for(let i=0;i<mesh.count;i++){const key=[a[16*i+12],a[16*i+14]].join(','),id=candidates.get(key);assert(Number.isInteger(id));ids.push(id)}
 return ids
};
 // actual original tower,nave,arch,gate,vault,ecoSpire
const stats={frames:frames.length,draws:0,indices:0,missingDraws:0,missingFrames:0,missingIndices:0,extensionDraws:0,extensionMissingDraws:0,extensionMissingFrames:0,extensionMissingIndices:0,extensionKeepRows:0,extensionKeepMotes:0,extensionKeepAura:0,allKeepRows:0,extensionPinePotential:0,extensionPalmPotential:0,extensionPineActualRows:0,extensionPineActualFrames:0,extensionPineMax:0,extensionPalmActualRows:0,extensionPalmActualFrames:0,extensionPalmMax:0,allPineRows:0,airVisible:0,paletteExact:0,paletteWords:0,maxPaletteULP:0,maxPlaneResidual:0};
const seen=new Set(),extensionMissing=new Set(),actualMissing={},neededAfterPack=new Set(),selectedRows=[],firstKeepVisible=[],firstPinePotential=[];const scalarPineMismatch=[];
let clock=0;
function nativeWindow(t,tx,tz,frame){
 const v=frame.eye,planes=frame.planes;
 function visible(a,j,pad,radial){
  const x0=a[j]-pad+tx,y0=a[j+1]-pad,z0=a[j+2]-pad+tz,x1=a[j+3]+pad+tx,y1=a[j+4]+pad,z1=a[j+5]+pad+tz;
  if(radial){const x=Math.max(0,x0-v[0],v[0]-x1),y=Math.max(0,y0-v[1],v[1]-y1),z=Math.max(0,z0-v[2],v[2]-z1);if(x*x+y*y+z*z>=reach*reach)return false}
  for(const q of planes)if(q[0]*(q[0]>0?x1:x0)+q[1]*(q[1]>0?y1:y0)+q[2]*(q[2]>0?z1:z0)+q[3]<0)return false;return true
 }
 if(!visible(t.bounds,0,0,false))return null;
 let first=0,last=t.window.length-6;while(first<=last&&!visible(t.window,first,.035,true))first+=6;while(first<=last&&!visible(t.window,last,.035,true))last-=6;
 if(first>last)return null;return [first/6*192,Math.min(t.indices,(last/6+1)*192)-first/6*192];
}
const sorted=x=>[...x].sort((a,b)=>a-b);
for(let i=0;i<frames.length;i++){
 const f=frames[i],q=pinnedTape[i].state;assert.equal(f.tick,i);assert.equal(f.owner,q.owner);assert.equal(f.x,q.x);assert.equal(f.z,q.z);assert.equal(f.sourceOnly,true);assert.equal(f.width,986);assert.equal(f.height,455);
 assert.equal(atlas.oceanDepth(f.x,f.z),0);assert(Math.abs(atlas.reefBoundary(f.x,f.z))>=182);
 if(i>0)clock+=1/120;
 eye.fromArray(f.eye);cam.position.copy(eye);clip.fromArray(f.clip.flat());frustum.setFromProjectionMatrix(clip);
 for(let j=0;j<6;j++){const v=[...frustum.planes[j].normal.toArray(),frustum.planes[j].constant];for(let k=0;k<4;k++)stats.maxPlaneResidual=Math.max(stats.maxPlaneResidual,Math.abs(v[k]-f.planes[j][k]))}
 const p={x:f.x,z:f.z,airY:0,nitro:0};u.clock.value=clock;u.tideTime.value=clock*.31;sky(p,cam,true);
 const palette=[...u.zenith.value.toArray(),...u.haze.value.toArray(),...u.accent.value.toArray(),...u.groundTint.value.toArray(),u.submerged.value,u.abyss.value,u.twilight.value,u.magic.value];
 const expected=new Uint32Array(new Float32Array(palette).buffer),actual=new Uint32Array(new Float32Array(f.palette).buffer);
 for(let j=0;j<16;j++){stats.paletteWords++;const d=Math.abs(expected[j]-actual[j]);if(!d)stats.paletteExact++;stats.maxPaletteULP=Math.max(stats.maxPaletteULP,d);assert.equal(expected[j],actual[j],`palette ${i}:${j}`)}
 assert.equal(snow.visible,f.air,`source air visible ${i}`);if(snow.visible)stats.airVisible++;
 assert.equal(u.reach.value,305.76);const kg={player:p,time:clock,events:null};updateKeep(kg,frustum,true,true);
 updateTrees({player:p,time:clock,streets:{active:new Map()}},frustum,true,true);
 stats.allPineRows+=pineMesh.count;const actualPines=selectedTreeIDs(pineMesh,streetPlan.forest.pine,p),actualPalms=selectedTreeIDs(palmMesh,streetPlan.forest.palm,p);
 actualPines.forEach(id=>allSelectedPines.add(id));
 if(i>=4056){
  stats.extensionPineActualRows+=pineMesh.count;stats.extensionPineActualFrames+=Number(pineMesh.count>0);stats.extensionPineMax=Math.max(stats.extensionPineMax,pineMesh.count);
  stats.extensionPalmActualRows+=palmMesh.count;stats.extensionPalmActualFrames+=Number(palmMesh.count>0);stats.extensionPalmMax=Math.max(stats.extensionPalmMax,palmMesh.count);
  actualPines.forEach(id=>extensionSelectedPines.add(id));actualPalms.forEach(id=>extensionSelectedPalms.add(id));
  if(actualPines.length)actualPineFrame.push({tick:i,ids:actualPines});
 }

 const kRows=keepPools.reduce((n,m)=>n+m.count,0);stats.allKeepRows+=kRows;
 if(kRows&&firstKeepVisible.length<5)firstKeepVisible.push([i,kRows]);
 if(i>=4056){stats.extensionKeepRows+=kRows;stats.extensionKeepAura+=Number(keepOther[0].visible);stats.extensionKeepMotes+=Number(keepOther[1].visible)}
 // Exact source pre-frustum radial and original source independent leaf window;
 // then equivalent native Swift host-plan numeric logic on same actual camera.
 const x=f.x,z=f.z,cx=Math.floor((x+1080)/120),cz=Math.floor((z+1080)/120),frameRows=[],missing=[];
 for(let j=-rad;j<end;j++)for(let k=-rad;k<end;k++){
  const id=mod(cz+j)*18+mod(cx+k),t=base.rows[id],s=t.sphere,tx=2160*Math.round((x-t.x)/2160),tz=2160*Math.round((z-t.z)/2160),dx=tx+s[0]-x,dz=tz+s[2]-z,lim=reach+s[3]+13;
  if(dx*dx+dz*dz>=lim*lim)continue;
  const nw=nativeWindow(t,tx,tz,f);
  off.set(tx,0,tz);box.min.set(t.bounds[0],t.bounds[1],t.bounds[2]).add(off);box.max.set(t.bounds[3],t.bounds[4],t.bounds[5]).add(off);
  const original=frustum.intersectsBox(box)&&dw.drawSpatialWindow(scratchGeo,windows[id],off,frustum,eye,reach)?[scratchGeo.drawRange.start,scratchGeo.drawRange.count]:null;
  assert.deepEqual(original,nw,`actual source leaf window vs native numeric plan frame ${i} tile ${id}`);
  if(!original)continue;
  seen.add(id);stats.draws++;stats.indices+=original[1];if(i>=4056)stats.extensionDraws++;
  if(!packed.has(id)){
   const r=actualMissing[id]??={first:i,last:i,draws:0,indices:0,extensionDraws:0};r.last=i;r.draws++;r.indices+=original[1];stats.missingDraws++;stats.missingIndices+=original[1];missing.push([id,...original]);if(i>=4056){r.extensionDraws++;extensionMissing.add(id);stats.extensionMissingDraws++;stats.extensionMissingIndices+=original[1]}
   if(!allPacked.has(id))neededAfterPack.add(id);
  }
  frameRows.push([id,...original]);
 }
 if(missing.length){stats.missingFrames++;if(i>=4056)stats.extensionMissingFrames++}
 if(i>=4056&&[4056,4163,4531,5491,5598,6889].includes(i))selectedRows.push({tick:i,owner:f.owner,rows:frameRows,missing});
 // Original source forest individual sphere eligibility before the exact
 // authored group/order/budget pass. Empty set proves no possible pines.
 if(i>=4056){const scalarPines=[];for(const [label,sites]of [['pine',streetPlan.forest.pine],['palm',streetPlan.forest.palm]])for(const t of sites){
  const dx=atlas.wrap(t.x-x),dz=atlas.wrap(t.z-z),limit=reach*.61+16;if(dx*dx+dz*dz>limit*limit)continue;
  const sphere=new T.Sphere(new T.Vector3(x+dx,t.y+t.h*.46,z+dz),16);if(frustum.intersectsSphere(sphere)){if(label==='pine'){stats.extensionPinePotential++;scalarPines.push(t.id);if(firstPinePotential.length<5)firstPinePotential.push([i,t.id])}else stats.extensionPalmPotential++}
 }const absent=actualPines.filter(id=>!scalarPines.includes(id));if(absent.length&&scalarPineMismatch.length<5)scalarPineMismatch.push({tick:i,actual:actualPines.length,scalar:scalarPines.length,absent});}
}
assert.equal(stats.extensionKeepRows,0);assert.equal(stats.extensionKeepAura,0);assert.equal(stats.extensionKeepMotes,0);// Actual source makePalms is authoritative over independent scalar diagnostic.
assert.equal(neededAfterPack.size,0);assert(stats.maxPlaneResidual<2e-10);
const result={sourceRevision:sourceTape.sourceRevision,sourceTree:sourceTape.sourceTree,sourceCameraSHA:sha(cameraBytes),sourceTapeSHA:'7c2e1bf055226ac361e4890ce5e23ebb4fadf38bb7324f9875b408348cdb3499',sourcePins:pins,sourceFacadeReceiptSHA:sha(fs.readFileSync(assetReceipt)),stats,seen:sorted(seen),actualMissing,extensionMissing:sorted(extensionMissing),firstKeepVisible,firstPinePotential,scalarPineMismatch,firstActualPineFrame:actualPineFrame[0],allSelectedPines:sorted(allSelectedPines),extensionSelectedPines:sorted(extensionSelectedPines),extensionSelectedPalms:sorted(extensionSelectedPalms),actualPineSourceGeometrySHA:sha(geometryBytes),actualPineFrameSHA:sha(Buffer.from(JSON.stringify(actualPineFrame))),selectedRows,missingAfterConservativePack:sorted(neededAfterPack),limitations:'Actual native Stage camera source only, original Three source visibility/air functions on those cameras, no actual WebGL GPU/render/presentation or full product parity.'};
fs.writeFileSync('DrySouthActualPineSelections.generated.json',JSON.stringify(actualPineFrame)+'\n');fs.writeFileSync('DrySouthActualCameraCoverage.generated.json',JSON.stringify(result,null,2)+'\n');console.log('DRY_SOURCE_CAMERA_COVERAGE_PASS',JSON.stringify({stats,extensionMissing:result.extensionMissing,actualMissing,missingAfterConservativePack:result.missingAfterConservativePack,sha:sha(fs.readFileSync('DrySouthActualCameraCoverage.generated.json'))}));
