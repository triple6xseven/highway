// Actual original material/atmosphere functions using the original advanced
// physical+pose+camera tape. No generated native values, no renderer/audio.
import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';import {createHash} from 'node:crypto';import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('../../../../../../',import.meta.url)),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1',hash=b=>createHash('sha256').update(b).digest('hex'),git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim();
const [sourcePath,output]=process.argv.slice(2);assert(sourcePath&&output&&process.argv.length===4);assert.equal(git('rev-parse',pin+':src'),tree);assert.equal(process.platform,'linux');assert.equal(process.arch,'x64');assert.equal(process.version,'v24.24.0');
const bytes=await readFile(sourcePath),source=JSON.parse(bytes);assert.equal(source.pin,pin);assert.equal(source.tree,tree);assert.equal(source.sourceDigest,'02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7');assert.equal(source.profile.quality,'eco');assert(source.profile.reduced);
const work=await mkdtemp(join(tmpdir(),'x32-advanced-material-source-'));
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p));git('archive','-o',join(work,'src.tar'),pin,...paths,'package.json');execFileSync('tar',['-xf',join(work,'src.tar'),'-C',work]);await symlink(await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules')),join(work,'node_modules'),'dir');
 const load=p=>import(pathToFileURL(join(work,p)).href),[T,air,grid,biomes,pockets,cars,drive,illumination,graphics,visibility,rain,conditions]=await Promise.all(['node_modules/three/build/three.module.js','src/city/air.js','src/city/atlas.js','src/city/biomes.js','src/city/pockets.js','src/cars.js','src/city/drive.js','src/illumination.js','src/graphics.js','src/visibility.js','src/rain.js','src/conditions.js'].map(load));assert.equal(T.REVISION,'187');
 const sourceFiles=['src/city/air.js','src/city/atlas.js','src/city/grid.js','src/city/biomes.js','src/city/pockets.js','src/city/view.js','src/city/tide.js','src/city/keep.js','src/surface.js','src/world.js','src/rain.js','src/visibility.js','src/graphics.js','src/illumination.js','src/cars.js'];const sourceDigests=Object.fromEntries(await Promise.all(sourceFiles.map(async k=>[k,hash(await readFile(join(work,k)))])));
 const [view,world,surface,tide,keep]=await Promise.all(['src/city/view.js','src/world.js','src/surface.js','src/city/tide.js','src/city/keep.js'].map(k=>readFile(join(work,k),'utf8')));
 const exact=(text,line)=>{assert(text.includes(line),line);return line};assert(surface.includes('clock:0')&&surface.includes('flow:0')&&surface.includes('fullMirror:1,shadowRange:116,lampOrigin:new T.Vector4(),lampSpread:new T.Vector3()'));assert(tide.includes('u.choirChord.value=0\n    sonar.w=0'));assert(keep.includes('u.courtPulse={value:0}'));
 const applyGraphics=new Function('u','pressure','plan','quality','e',[exact(world,"u.detail.value=pressure||plan.eco?0:quality==='ultra'?2:quality==='high'||(quality==='auto'&&plan.scale>=1.8)?1:0"),exact(world,'u.fullMirror.value=pressure||plan.simple?0:1'),exact(world,"u.shadowRange.value=plan.shadows==='off'?0:pressure||plan.eco||plan.shadows==='near'?38:116"),exact(world,'u.playerShadow.value=+e.playerShadow')].join('\n'));
 const beforeLamps=new Function('u','p','g','dt','visibility',[exact(view,'u.clock.value+=dt'),exact(view,'u.reach.value=visibility.city'),exact(view,'u.horizonRange.value=Math.min(680,visibility.skyline)'),exact(view,'u.lift.value=p.airY'),exact(view,'u.carEye.value.set(p.brake,0,0)')].join('\n'));
 const setTide=new Function('u','g','reduced',exact(view,'u.tideTime.value=g.time*(reduced ? .31 : 1)'));
 assert(view.includes('hero.userData.lamps(u.lampOrigin.value,u.lampSpread.value)')&&view.includes('rain.apply(scene,g,eco,reduced,dt)')&&view.includes('sky(p,camera,eco)'));
 const settings=graphics.normalizeGraphics({adaptiveQuality:false,experimental:{fisheyeMode:'off',playerShadow:false}}),plan=graphics.renderPlan({ios:true,android:false,tier:'standard'},'eco',settings);assert(plan.eco&&plan.simple&&!plan.pc&&!plan.adaptiveQuality&&!plan.experimental.playerShadow);
 const original=cars.makeCar(0xc2cbd8,'hero',31,{},true);original.updateMatrixWorld(true);assert.deepEqual(original.children[0].children[0].matrixWorld.elements,new T.Matrix4().elements);assert.equal(original.userData.kit,0);assert(!original.userData.tallWing);assert.deepEqual(illumination.optics[31],[[.520,.680,2.230,.082,.056,.44],[.760,.690,2.228,.158,.066,.60]]);
 function context(){
  const u={};for(const [key,value] of Object.entries({clock:0,flow:0,tideTime:0,abyss:0,magic:0,submerged:0,groundTint:new T.Vector3(),horizonColor:new T.Vector3(),fullMirror:1,detail:0,lampOrigin:new T.Vector4(),lampSpread:new T.Vector3(),carEye:new T.Vector3(),sonar:new T.Vector4(0,0,0,0),choirChord:0,lift:0,courtPulse:0,shadowRange:116,playerShadow:0,resolution:new T.Vector2()}))u[key]={value};
  const scene=new T.Scene(),sky=air.makeAtmosphere(scene,u),r=rain.rainCurtain(u,{storm:()=>{}},true),vis=new visibility.Visibility(u),camera=new T.PerspectiveCamera(),mesh=new T.Object3D();mesh.matrixAutoUpdate=false;const lamp=illumination.lampAnchor(mesh,31);
  applyGraphics(u,0,plan,'eco',plan.experimental);vis.update(0,'eco',0);assert.equal(vis.factor,.08);assert.equal(vis.city,292+172*.08);assert.equal(u.detail.value,0);assert.equal(u.fullMirror.value,0);assert.equal(u.shadowRange.value,38);return {u,scene,sky,r,vis,camera,mesh,lamp};
 }
 const scope=(x,z)=>x>=-120&&x<120&&z>=0&&z<240;
 function prove(x,z){assert(scope(x,z));const q=((Math.round((z+660)/720)%3)+3)%3;assert.equal(biomes.influence(x,z,900,-660+720*q,238,270),0);for(const b of biomes.biomes)assert.equal(biomes.influence(x,z,b.x,b.z),0);for(const b of pockets.cityPockets)assert.equal(pockets.pocketWeight(x,z,b),0);assert.equal(grid.oceanDepth(x,z),0)}
 const v4=v=>v.toArray().concat(0,0,0,0).slice(0,4);
 const raw=(u,camera)=>[v4(camera.position),...['zenith','haze','accent','marker','groundTint','lampOrigin','lampSpread','sonar','carEye','storm','squall'].map(n=>v4(u[n].value)),[u.clock.value,u.tideTime.value,u.submerged.value,u.abyss.value],[u.reach.value,u.horizonRange.value,u.twilight.value,u.detail.value],[u.fullMirror.value,u.lift.value,u.courtPulse.value,u.shadowRange.value],[u.playerShadow.value,u.choirChord.value,0,0]].map(v=>v.map(Math.fround));
 const palette=u=>[...u.zenith.value.toArray(),...u.haze.value.toArray(),...u.accent.value.toArray(),...u.groundTint.value.toArray(),u.submerged.value,u.abyss.value,u.twilight.value,u.magic.value].map(Math.fround);
 let allowed=0,west=0,blocked=0,warpRows=0,resizes=0,maximum=0,zeroDt=0,sameTick=0;
 function render(row,q,override={}){
  const {u,scene,sky,r,vis,camera,mesh,lamp}=q,p={...row.state,brake:row.pose.braking,airY:0,nitro:0},g={player:p,time:row.time,...override};
  u.resolution.value.set(row.width,row.height);camera.position.fromArray(row.camera.eye);beforeLamps(u,p,g,row.dt,vis);mesh.matrix.fromArray(row.pose.matrices[1]);mesh.matrixWorldNeedsUpdate=true;lamp(u.lampOrigin.value,u.lampSpread.value);
  r.apply(scene,g,true,true,row.dt);setTide(u,g,true);sky(p,camera,true);return{raw:raw(u,camera),sky:palette(u),clock:u.clock.value,tideTime:u.tideTime.value};
 }
 const traces=source.traces.map(t=>{const q=context();let prev=null;return{name:t.name,start:t.start,rows:t.rows.map((row,i)=>{
  if(!row.supported||!row.camera?.permitted){blocked++;return{index:i,allowed:false,blocked:true}}
  const x=row.state.x,z=row.state.z,admit=scope(x,z),m=render(row,q);assert(m.raw.flat().every(Number.isFinite));assert.deepEqual(m.raw[0],row.camera.eye.map(Math.fround).concat(0));assert.equal(m.raw[9][0],Math.fround(row.pose.braking));assert.deepEqual(m.raw[10],[0,0,0,0]);assert.deepEqual(m.raw[11],[0,0,0,0]);assert.deepEqual(m.raw[7],[Math.fround(.64),Math.fround(10.6),0,0]);
  if(admit){prove(x,z);assert.equal(m.raw[12][3],0);assert(m.raw[12][2]<=Math.fround(.122));allowed++;maximum=Math.max(maximum,m.sky[12]);}else west++;
  if(row.dt===0)zeroDt++;if(prev){if(prev.tick===row.tick)sameTick++;if(prev.warp!==row.warp)warpRows++;if(prev.width!==row.width||prev.height!==row.height)resizes++}prev=row;
  return{index:i,allowed:admit,blocked:false,...m}
 })}});
 assert.equal(allowed+west,source.coverage.cameraRows);assert.equal(west,source.coverage.westRows);assert.equal(blocked,source.coverage.blocked);assert(allowed>2600&&warpRows>=13&&resizes>190);
 // Actual source alternate climates/quality: use actual original conditions
 // and graphics/air/rain with a real source camera and original stock pose.
 const first=source.traces[0].rows[0],rejections=[];
 for(const label of ['rain','mist','high']){
  const q=context();let weather={};if(label!=='high'){const game=new drive.City(668,31,'sport');conditions.setWeather(game,label);assert(game.weather);weather={weather:game.weather};}
  else{const high=graphics.renderPlan({ios:false,android:false,tier:'standard'},'high',settings);applyGraphics(q.u,0,high,'high',high.experimental);q.vis.update(0,'high',0);}
  const expected=render(first,q,weather);if(label==='high')assert(expected.raw[13][3]!==0);else assert(expected.raw[10].some(v=>v!==0));rejections.push({label,raw:expected.raw,x:first.state.x,z:first.state.z});
 }
 await writeFile(output,JSON.stringify({pin,tree,advancedSourceSHA256:hash(bytes),sourceDigests,traces,rejections,coverage:{allowed,west,blocked,warpRows,resizes,maximum,zeroDt,sameTick}}));console.log('X32 advanced original material',JSON.stringify({allowed,west,blocked,warpRows,resizes,maximum,zeroDt,sameTick,sourceSHA:hash(bytes),outputSHA:hash(await readFile(output))}));
} finally {await rm(work,{recursive:true,force:true})}
