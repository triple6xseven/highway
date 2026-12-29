// Source-only visual coverage witness. No runtime, WebGL output or release access.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {gzipSync} from 'node:zlib';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('../../../../../',import.meta.url)), dir=fileURLToPath(new URL('./',import.meta.url));
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1';
const output=process.argv[2];assert(output,'usage: capture.mjs OUT.json [missing-facades.bin]');const assetOutput=process.argv[3],rowsOutput=process.argv[4];
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim(),sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(process.version,'v24.24.0');assert.equal(git('rev-parse',pin+':src'),tree);
const work=await mkdtemp(join(tmpdir(),'x36-render-census-'));
try{
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(x=>/\.(js|json)$/.test(x));
 git('archive','-o',join(work,'source.tar'),pin,...paths,'public/islands.glb','package.json');
 execFileSync('tar',['-xf',join(work,'source.tar'),'-C',work]);const deps=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));await symlink(deps,join(work,'node_modules'),'dir');
 const modulePath=p=>pathToFileURL(join(work,p)).href;
 const [T,{GLTFLoader},blocksView,blocks,grid,nightlife,art,streetPlan,parked,meetView,streetView,skyrail,prop,surface,pass,drive,rides,mountain,walls,visibility,game]=await Promise.all(['node_modules/three/build/three.module.js','node_modules/three/examples/jsm/loaders/GLTFLoader.js',...['city/blocks-view','city/blocks','city/atlas','city/nightlife','island-assets','city/street-plan','city/parked','city/meet-view','city/street-view','city/skyrail','city/prop-geometry','city/surface-tiles','city/pass-camera','drive-camera','city/test-rides','mountain-camera','city/walls','visibility','city/drive'].map(x=>'src/'+x+'.js')].map(p=>import(modulePath(p))));
 assert.equal(T.REVISION,'187');assert.equal(sha(await readFile(join(deps,'three/build/three.core.js'))),'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578');
 const glb=await readFile(join(work,'public/islands.glb')), {palm}=art.islandGeometry(await new GLTFLoader().parseAsync(Uint8Array.from(glb).buffer,''));
 // Source canvas is write-only for CPU placement/indices; do not generate or qualify textures.
 const ops=['save','restore','translate','rotate','fillRect','strokeRect','resetTransform','beginPath','arc','ellipse','fill','fillText','rect','clip','transform','moveTo','lineTo','stroke','closePath'];
 globalThis.document={createElement(tag){assert.equal(tag,'canvas');return {width:0,height:0,getContext(kind){assert.equal(kind,'2d');const v=Object.fromEntries(ops.map(k=>[k,()=>{}]));v.createLinearGradient=v.createRadialGradient=()=>({addColorStop(){}});return new Proxy(v,{get(t,k){assert(k in t,'unexpected canvas read: '+String(k));return t[k]}})}}}};
 const gl={canvas:{addEventListener(n){assert.equal(n,'webglcontextrestored')}},createVertexArray(){return null},createBuffer(){return null}};
 const scene=new T.Scene(),u={detail:{value:0},resolution:{value:new T.Vector2(896,414)},pcFoliage:{value:0},clock:{value:0},pcEffects:{value:0}};
 const vis=new visibility.Visibility(u);vis.update(0,'eco',0);u.reach={value:vis.city};u.horizonRange={value:Math.min(680,vis.skyline)};assert.equal(u.reach.value,305.76);assert.equal(u.horizonRange.value,660.04);
 const finish=g=>{let step;do{step=g.next()}while(!step.done);return step.value},own=fn=>{const n=scene.children.length,update=fn();return {update,meshes:scene.children.slice(n)}};
 const mat=blocksView.facadeMaterial(u,false,false),inner=blocksView.facadeMaterial(u,true,false),brush=()=>{};
 const buildings=own(()=>finish(blocksView.makeBlocks(scene,u,brush,mat,inner,gl,new AbortController().signal))),detail=buildings.meshes.slice(1,-1),sky=buildings.meshes[0];assert.equal(detail.length,324);
 const terrain=own(()=>surface.surfaceTiles(scene,new T.MeshBasicMaterial(),u,new T.MeshBasicMaterial())),trees=own(()=>finish(nightlife.makePalms(scene,u,palm,brush))),park=own(()=>meetView.buildMeets(scene,mat)),street=own(()=>finish(streetView.makeStreetProps(scene,u,brush))),rail=own(()=>skyrail.skyRail(scene,mat,prop.Geometry));
 const kinds=['shelter','phone','fountain','hedge','railing','timber','bench','bin','pot','kiosk','table','board','lamp','urn','cone','bollard','crates','signal','farLamp','glow'];assert.equal(street.meshes.length,kinds.length);
 const g=new game.City(668,31,'sport');const view=await readFile(join(work,'src/city/view.js'),'utf8'),fovLine=view.match(/camera\.fov=\(fp\?64:portrait\?64:53\)[^\n]*/)?.[0];
 const start=view.indexOf('      const wing=!test&&hero.userData.tallWing'),end=view.indexOf('\n    }\n    const offset=mountainChase',start);assert(start>=0&&end>start&&fovLine);
 const cameraBlock=new Function('p','g','hero','w','h','dt','reset','base','bearing','boom','camera','target','T','boomLength','elevation','wrap','smooth','stockRackLift','bike','heli',
 `const fp=false,bonnet=false,close=false,air=false,test=0,cinema=false,chaseMount=null,comfort=0,portrait=w/h<1,turn=0,tilt=0,drive=0,push=0,roadRush=0,hot=false,sn=Math.sin(bearing),cs=Math.cos(bearing);\n${fovLine}\n${view.slice(start,end)}\nreturn boom;`);
 const asset=join(root,'native/ios/city-lab/world/city-buildings-visual-x34/assets/BuildingTiles.source.tar.gz');
 const archive=n=>execFileSync('tar',['-xzOf',asset,n],{maxBuffer:8<<20});
 const manifestBytes=archive('buildings.v1.json'),manifest=JSON.parse(manifestBytes);
 assert.equal(sha(manifestBytes),'a2adb8cf5c6592a2871bae2efbf7ed44f533993c33709362459ebfe52b7644a7');
 const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength), sorted=s=>[...s].sort((a,b)=>a-b);
 const tileOf=new Map(detail.map((m,i)=>[m,i])), allDetail=new Set(), sourceKinds=new Map();
 function materialPrefix(mesh){if(sourceKinds.has(mesh))return sourceKinds.get(mesh);const geo=mesh.geometry,ix=geo.index.array,t=geo.attributes.tint.array,pr=new Uint32Array(1+ix.length/3);for(let n=0;n<ix.length;n+=3){const k=t[4*ix[n]+3];assert(k===t[4*ix[n+1]+3]&&k===t[4*ix[n+2]+3]);const ok=k<=23||k===32||(k>=40&&k<=56);pr[1+n/3]=pr[n/3]+(ok?0:3)}sourceKinds.set(mesh,pr);return pr}
 const key=(...v)=>v.map(Math.fround).join(',');
 const skySources=blocks.obstacles.filter(b=>b.top>=5&&b.kind!=='keep'&&b.kind!=='portal'&&b.kind!=='sceneProp'),skyMap=new Map(skySources.map(b=>[key(b.x,b.y+b.h*.5,b.z,b.w*.997,b.h*.998,b.d*.997),b.serial]));
 const skyBlob=await readFile(join(root,'native/ios/city-lab/world/city-skyline-visual-x34/fixtures/SkylinePlacements.bin'));assert.equal(sha(skyBlob),'4cce0de8d0fff7830d8ab74c355cc96a8b37003dec78c8c8f9ef1ab8c90f970a');assert.deepEqual(skySources.map(b=>b.serial),Array.from({length:skyBlob.readUInt32LE(8)},(_,i)=>skyBlob.readUInt32LE(16+52*i)));
 const palms=JSON.parse(await readFile(join(root,'native/ios/city-lab/frame/advanced-palm-city-x34/fixtures/PalmCityPlacements.json'))).palms;assert.deepEqual(palms.map(o=>o.id),streetPlan.forest.palm.map(o=>o.id));
 const fromMatrix=(mesh,fn)=>{const a=mesh.instanceMatrix.array;return Array.from({length:mesh.count},(_,i)=>{const id=fn(a.subarray(i*16,i*16+16));assert(Number.isInteger(id));return id})};
 const positionMap=(sites,p)=>new Map(sites.map(s=>[key(p.x+grid.wrap(s.x-p.x),p.z+grid.wrap(s.z-p.z)),s.id]));
 const ids=[133,134,135,136,151,154,169,170,171,187,188,189,190],newIDs=[133,134,135,136,151,154,190],rows=[],rejected=[];
 for(const id of ids){const c=blocks.chunks[id];
  for(const [ox,oz] of [[-56,-56],[-56,0],[-56,56],[0,-56],[0,56],[56,-56],[56,0],[56,56]]){const x=c.x+ox,z=c.z+oz,base=grid.elevation(x,z);assert.equal(blocks.chunkIndex(x,z),id);
   if(grid.street(x,z)>6||blocks.insideSolid(x,base+.6,z,.9)){rejected.push([id,x,z]);continue}
   for(let h=0;h<8;h++){const bearing=h*Math.PI/4,w=896,height=414,dt=0,reset=true;const grade=0;const p={x,z,altitude:base,mx:0,mz:0,grade,v:0,airY:0,airPitch:0,roll:0,bank:0,ridge:0,prototype:0};g.player=p;g.time=0;g.lookBack=false;g.cinematic=false;
    const c=new T.PerspectiveCamera(53,w/height,.23,915),target=new T.Vector3(),hero={userData:{tallWing:false}};
    const boom=cameraBlock(p,g,hero,w,height,dt,reset,base,bearing,9,c,target,T,walls.boomLength,grid.elevation,grid.wrap,grid.smooth,mountain.stockRackLift,rides.bike,rides.heli);
    const mount=new drive.DriveCamera(),offset=pass.passChase()(g,c,w,height,null,false,false,dt,0,0,reset,false,0,'chase',null);assert.equal(offset,undefined);mount.apply(c,p,dt,false,reset,false,true,0);pass.commitCityProjection(c,w,height,offset);c.updateMatrixWorld(true);
    const clip=new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse),f=new T.Frustum().setFromProjectionMatrix(clip);
    buildings.update(p,true,f,c.position,true,dt,reset,g,true);terrain.update(p,f,c.position);trees.update(g,f,true,true);park.update(g,f,true);street.update(g,c,f,true,true,false);rail.update(g,f);
    const detailRows=buildings.update.shadowCasters().map(m=>{const id=tileOf.get(m),{start,count}=m.geometry.drawRange,pr=materialPrefix(m);assert(Number.isInteger(id)&&start%3===0&&count%3===0&&count>0&&start+count<=m.geometry.index.count);allDetail.add(id);return [id,start,count,pr[(start+count)/3]-pr[start/3],m.material===inner?1:0,m.position.x,m.position.z]});
    const skyIDs=fromMatrix(sky,a=>skyMap.get(key(a[12],a[13],a[14],a[0],a[5],a[10]))),palmMap=positionMap(palms,p),palmIDs=fromMatrix(trees.meshes[0],a=>palmMap.get(key(a[12],a[14]))),parkMap=positionMap(parked.parked,p),parkIDs=park.meshes.flatMap(m=>fromMatrix(m,a=>parkMap.get(key(a[12],a[14]))));
    const terrainIDs=terrain.meshes.flatMap((m,bin)=>{const a=m.geometry.attributes.tileOrigin.array;return Array.from({length:m.geometry.instanceCount},(_,i)=>{const patch=((grid.wrap(a[i*2+1])+1050)/60)*36+(grid.wrap(a[i*2])+1050)/60;assert(Number.isInteger(patch)&&patch>=0&&patch<1296);return [bin,patch]})});
    assert(Math.hypot(c.position.x-x,c.position.z-z)<=6.14000001);
    rows.push({id,x,z,h,eye:c.position.toArray(),glClip:clip.toArray(),boom,detail:detailRows,sky:skyIDs,palms:palmIDs,park:parkIDs,terrain:terrainIDs,pines:trees.meshes[1].count,rail:rail.meshes[0].count,street:Object.fromEntries(street.meshes.map((m,i)=>[kinds[i],m.visible?(m.isInstancedMesh?m.count:m.geometry.drawRange.count):0]).filter(([,n])=>n>0)),glow:buildings.meshes.at(-1).visible?buildings.meshes.at(-1).geometry.drawRange.count:0})
   }
  }
 }
 // Necessary conditions for ANY facade leaf surviving source drawSpatialWindow:
 // eye must be within Eco reach of a padded source leaf. Ignore y/frustum to
 // overapproximate; a stock reset Chase has at most 6.14m horizontal offset.
 // Allow all adjacent periodic translations rather than choosing a favourable wrap.
 const envelope={};for(const id of ids){const c=blocks.chunks[id],possible=[];for(const m of manifest.rows){
   let near=false;for(const tx of [-2160,0,2160])for(const tz of [-2160,0,2160]){if(near)continue;
     // Keep the closed tile rectangle, conservative at either half-open boundary.
     for(let j=0;j<m.window.length;j+=6){const b=m.window,dx=Math.max(0,b[j]+tx-.035-(c.x+60),c.x-60-b[j+3]-tx-.035),dz=Math.max(0,b[j+2]+tz-.035-(c.z+60),c.z-60-b[j+5]-tz-.035);
       if(Math.hypot(dx,dz)<=305.76+6.14+1e-8){near=true;break}}
   }if(near)possible.push(m.id);
 }envelope[id]=possible;for(const r of rows.filter(r=>r.id===id))assert(r.detail.every(a=>possible.includes(a[0])))}
 const conservative=new Set(Object.values(envelope).flat());
 const streams=[],missing=[];let offset=0;const tested=[];for(const id of sorted(conservative)){
  const g=detail[id].geometry,record=manifest.rows[id],p=g.attributes.position.array,t=g.attributes.tint.array,ix=g.index.array;
  assert.equal(p.length/3,record.vertices);assert.equal(ix.length,record.indices);assert.equal(ix.BYTES_PER_ELEMENT,record.indexStride);
  const vb=Buffer.alloc(record.vertices*16);for(let i=0;i<record.vertices;i++){for(let j=0;j<3;j++)vb.writeFloatLE(p[i*3+j],16*i+4*j);vb.set(t.subarray(4*i,4*i+4),16*i+12)}const ib=raw(ix);
  if(record.packed){assert.equal(sha(vb),record.vertexSHA256);assert.equal(sha(ib),record.indexSHA256);tested.push(id)}else{missing.push({id,vertexOffset:offset,vertices:record.vertices,indexOffset:offset+vb.length,indices:ix.length,indexStride:ix.BYTES_PER_ELEMENT,vertexSHA256:sha(vb),indexSHA256:sha(ib)});const pad=Buffer.alloc((4-ib.length%4)%4);streams.push(vb,ib,pad);offset+=vb.length+ib.length+pad.length}
 }
 const blob=Buffer.concat(streams);if(assetOutput)await writeFile(resolve(assetOutput),gzipSync(blob,{level:9}));
 const sum=(xs,fn)=>xs.reduce((a,x)=>a+fn(x),0),unique=(xs,fn)=>sorted(new Set(xs.flatMap(fn)));
 const summary=use=>{const needed=unique(use,r=>r.detail.map(a=>a[0])),absent=needed.filter(i=>!manifest.rows[i].packed);const streetRows=Object.fromEntries(kinds.map(k=>[k,sum(use,r=>r.street[k]??0)]).filter(([,n])=>n));
 return {views:use.length,spots:new Set(use.map(r=>key(r.x,r.z))).size,selected:needed,missing:absent,buildingDraws:sum(use,r=>r.detail.length),viewsMissingTile:sum(use,r=>Number(r.detail.some(([id])=>!manifest.rows[id].packed))),missingTileDraws:sum(use,r=>r.detail.filter(([id])=>!manifest.rows[id].packed).length),excludedDynamicIndices:sum(use,r=>sum(r.detail,a=>a[3])),viewsWithDynamicIndices:sum(use,r=>Number(r.detail.some(a=>a[3]))),skylineIDs:unique(use,r=>r.sky).length,palmIDs:unique(use,r=>r.palms).length,parkedIDs:unique(use,r=>r.park).length,terrainPatches:unique(use,r=>r.terrain.map(a=>a[1])).length,terrainBins:unique(use,r=>r.terrain.map(a=>a[0])),pineInstances:sum(use,r=>r.pines),railInstances:sum(use,r=>r.rail),buildingGlowPoints:sum(use,r=>r.glow),streetRows}};
 const sourceRows=Buffer.from(rows.map(r=>JSON.stringify(r)+'\n').join(''));
 if(rowsOutput)await writeFile(resolve(rowsOutput),gzipSync(sourceRows,{level:9}));
 const doc={schema:1,sourceRevision:pin,sourceTree:tree,three:T.REVISION,reach:u.reach.value,horizon:u.horizonRange.value,ids,newIDs,excluded:[152,153,172],rejected,sourceRowsSHA256:sha(sourceRows),existingVerifiedTiles:tested,conservativeEnvelope:envelope,all:summary(rows),expanded:summary(rows.filter(r=>newIDs.includes(r.id))),byTile:Object.fromEntries(ids.map(i=>[i,summary(rows.filter(r=>r.id===i))])),supplement:{bytes:blob.length,sha256:sha(blob),records:missing}};
 await writeFile(resolve(output),JSON.stringify(doc,null,2)+'\n');console.log(JSON.stringify({views:doc.all.views,newViews:doc.expanded.views,newMissing:doc.expanded.missing,missingFrames:doc.expanded.viewsMissingTile,bytes:blob.length,source:doc.sourceRowsSHA256}));
}finally{await rm(work,{recursive:true,force:true})}
