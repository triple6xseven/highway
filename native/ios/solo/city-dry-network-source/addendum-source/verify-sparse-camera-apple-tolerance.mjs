import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
const [source,resources,tape,tapeSHA,cameraFile,assetReceipt,glbFile,output,mode="verify"]=process.argv.slice(2);
assert(mode==="verify"||mode==="expected-only"||mode==="verify-apple-pose-tolerance");
const applePose=mode==="verify-apple-pose-tolerance", verify=mode!=="expected-only", poseTolerance=applePose?1e-5:0;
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
const sourceTape=JSON.parse(read(tape,tapeSHA));assert.equal(sourceTape.sourceRevision,'9c9b6057e748332cb172de3b7a96a4158debb9c6');assert.equal(sourceTape.sourceTree,'b6ee798ba74c022ec92094864d083bbe56fb7cd1');
const cameraBytes=fs.readFileSync(cameraFile),parsed=JSON.parse(cameraBytes),frames=Array.isArray(parsed)?parsed:parsed.frames;
assert(Array.isArray(frames)&&frames.length>0&&frames.length<=256);
const clocks=[0];for(let i=1;i<=sourceTape.rows.length;i++)clocks.push(clocks[i-1]+1/120);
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
const pineIDs=new Set(streetPlan.forest.pine.map(t=>t.id)),palmIDs=new Set(streetPlan.forest.palm.map(t=>t.id));
assert(sourceTape.rows.every(r=>!(r.state.streetActive??[]).some(id=>pineIDs.has(id)||palmIDs.has(id))),'no original tree hit active, exact no damage source selection');
const selectedTreeIDs=(mesh,sites,p)=>{
 const candidates=new Map();
 for(const t of sites){const key=[Math.fround(p.x+atlas.wrap(t.x-p.x)),Math.fround(p.z+atlas.wrap(t.z-p.z))].join(',');assert(!candidates.has(key),'ambiguous exact tree row');candidates.set(key,t.id)}
 const a=mesh.instanceMatrix.array,ids=[];
 for(let i=0;i<mesh.count;i++){const key=[a[16*i+12],a[16*i+14]].join(','),id=candidates.get(key);assert(Number.isInteger(id));ids.push(id)}
 return ids
};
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

const wordBits=a=>[...new Uint32Array(new Float32Array(a).buffer)];
const pineMatrix=(mesh)=>([...Array(mesh.count)].map((_,i)=>wordBits(mesh.instanceMatrix.array.subarray(i*16,i*16+16))));
const evidence=[],stats={frames:frames.length,newOwnerFrames:0,oldOwnerFrames:0,paletteWords:0,facadeRows:0,extensionPineIDs:0,extensionPineWords:0,oldOriginalPines:0,oldNativePines:0,maxPlaneResidual:0,maxPoseResidual:0};
let priorTick=-1;
for(const f of frames){
 assert(Number.isInteger(f.tick)&&f.tick>=0&&f.tick<=sourceTape.rows.length&&f.tick>priorTick);priorTick=f.tick;
 const q=f.tick===0?{x:0,z:127,y:0,owner:189,streetActive:[]}:sourceTape.rows[f.tick-1].state;
 assert.equal(f.owner,q.owner);assert(Number.isFinite(f.x)&&Number.isFinite(f.z));const poseResidual=Math.max(Math.abs(f.x-q.x),Math.abs(f.z-q.z));stats.maxPoseResidual=Math.max(stats.maxPoseResidual,poseResidual);
 assert(poseResidual<=poseTolerance,'actual native camera pose outside declared tolerance tick '+f.tick+' residual '+poseResidual);
 // Keep the ACTUAL native frame positions for all original queries. Never
 // snap to the source tape or round before palette/geometry comparisons.
 assert.equal(f.sourceOnly,true);assert(Number.isInteger(f.width)&&Number.isInteger(f.height)&&f.width>f.height&&f.height>0);
 const extension=[223,241].includes(f.owner);stats.newOwnerFrames+=Number(extension);stats.oldOwnerFrames+=Number(!extension);
 assert.equal(atlas.oceanDepth(f.x,f.z),0);assert(atlas.reefBoundary(f.x,f.z)>=182);
 const clock=clocks[f.tick];eye.fromArray(f.eye);cam.position.copy(eye);clip.fromArray(f.clip.flat());frustum.setFromProjectionMatrix(clip);
 for(let j=0;j<6;j++){const v=[...frustum.planes[j].normal.toArray(),frustum.planes[j].constant];for(let k=0;k<4;k++)stats.maxPlaneResidual=Math.max(stats.maxPlaneResidual,Math.abs(v[k]-f.planes[j][k]))}
 const p={x:f.x,z:f.z,airY:0,nitro:0};u.clock.value=clock;u.tideTime.value=clock*.31;sky(p,cam,true);
 const palette=wordBits([...u.zenith.value.toArray(),...u.haze.value.toArray(),...u.accent.value.toArray(),...u.groundTint.value.toArray(),u.submerged.value,u.abyss.value,u.twilight.value,u.magic.value]);assert.deepEqual(wordBits(f.palette),palette,'palette tick '+f.tick);stats.paletteWords+=16;
 assert.equal(snow.visible,f.air,'air tick '+f.tick);const kg={player:p,time:clock,events:null};updateKeep(kg,frustum,true,true);updateTrees({player:p,time:clock,streets:{active:new Map()}},frustum,true,true);
 const kRows=keepPools.reduce((n,m)=>n+m.count,0),keepAura=keepOther[0].visible,keepMotes=keepOther[1].visible;
 const pines=selectedTreeIDs(pineMesh,streetPlan.forest.pine,p),pineWords=pineMatrix(pineMesh),palms=selectedTreeIDs(palmMesh,streetPlan.forest.palm,p);
 if(extension){assert.equal(kRows,0);assert.equal(keepAura,false);assert.equal(keepMotes,false);assert.equal(palms.length,0);if(verify){assert.deepEqual(f.pineIDs,pines,'ordered pine IDs tick '+f.tick);assert.deepEqual(f.pineWords,pineWords,'original 16-column words tick '+f.tick);stats.extensionPineIDs+=pines.length;stats.extensionPineWords+=16*pines.length}}
 else{stats.oldOriginalPines+=pines.length;stats.oldNativePines+=f.pineIDs?.length??0}
 const x=f.x,z=f.z,cx=Math.floor((x+1080)/120),cz=Math.floor((z+1080)/120),facades=[];
 for(let j=-rad;j<end;j++)for(let k=-rad;k<end;k++){
  const id=mod(cz+j)*18+mod(cx+k),t=base.rows[id],s=t.sphere,tx=2160*Math.round((x-t.x)/2160),tz=2160*Math.round((z-t.z)/2160),dx=tx+s[0]-x,dz=tz+s[2]-z,lim=reach+s[3]+13;
  if(dx*dx+dz*dz>=lim*lim)continue;
  const nw=nativeWindow(t,tx,tz,f);off.set(tx,0,tz);box.min.set(t.bounds[0],t.bounds[1],t.bounds[2]).add(off);box.max.set(t.bounds[3],t.bounds[4],t.bounds[5]).add(off);
  const original=frustum.intersectsBox(box)&&dw.drawSpatialWindow(scratchGeo,windows[id],off,frustum,eye,reach)?[scratchGeo.drawRange.start,scratchGeo.drawRange.count]:null;
  assert.deepEqual(original,nw,'source-window/numeric-plan '+f.tick+' tile '+id);if(!original)continue;
  assert(allPacked.has(id),'required original facade asset unavailable '+id);facades.push([id,...original]);
 }
 if(verify){assert.deepEqual(f.facades,facades,'source ordered facade selected rows tick '+f.tick);stats.facadeRows+=facades.length;assert.equal(f.sameActualOwner,true)}
 evidence.push({tick:f.tick,owner:f.owner,extent:[f.width,f.height],extension,reefBoundary:atlas.reefBoundary(x,z),palette,air:snow.visible,keepRows:kRows,keepAura,keepMotes,palmIDs:palms,pineIDs:pines,pineWords:extension?pineWords:[],facades});
}
assert(stats.maxPlaneResidual<2e-10);
const bytes=Buffer.from(JSON.stringify({schema:1,sourceRevision:sourceTape.sourceRevision,sourceTree:sourceTape.sourceTree,sourceOnly:true,sourceTapeSHA:tapeSHA,actualCameraSHA:sha(cameraBytes),mode,poseToleranceMetres:poseTolerance,stats,evidence})+'\n');fs.writeFileSync(output,bytes);
console.log(verify?'DRY_SPARSE_ACTUAL_ORIGINAL_CAMERA_PASS':'DRY_SPARSE_EXPECTED_SOURCE_ONLY',JSON.stringify({stats,sha256:sha(bytes),bytes:bytes.length,noAppleClaim:true}));
