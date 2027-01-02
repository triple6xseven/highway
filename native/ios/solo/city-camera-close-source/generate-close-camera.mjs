#!/usr/bin/env node
// Original source only, actual City.step + exact source view.js branch + Three r187.
// node generate-close-camera.mjs PINNED_REPO THREE_MODULES_DIR FRESH_OUTPUT_JSON
import assert from 'node:assert/strict';import {readFile,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';import {execFileSync} from 'node:child_process';
const [repo,three,output]=process.argv.slice(2).map(p=>resolve(p));assert(repo&&three&&output);assert.equal(process.version,'v24.24.0');
const REV='2bb35b1ea71b80acae63d5effbf8e616adc08274',TREE='bdbde5d7dbbece7035d350a02891de8e59e17daf';const H=b=>createHash('sha256').update(b).digest('hex');
const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim();assert.equal(git('rev-parse',REV+':src'),TREE);git('diff','--quiet',REV,'--','src');assert.equal(git('ls-files','--others','--exclude-standard','--','src'),'');
const paths=['city/view.js','city/drive.js','city/walls.js','city/atlas.js','city/blocks.js','city/pass-camera.js','drive-camera.js','nitro-view.js','lens.js','chase-mount.js','mountain-camera.js','city/test-rides.js','conditions.js'];const pins={};for(const n of paths)pins[n]=H(await readFile(join(repo,'src',n)));
assert.equal(pins['city/view.js'],'f87b183e9da0231bc4ea34cda854399ab36fd0e8905f6fd4c75c397691c80620');assert.equal(pins['city/drive.js'],'b08b25d4bff48f1cce9f7540828c484496f151a34b62f0e989ab242807dc43b7');assert.equal(pins['city/walls.js'],'ecf3b3fa5323e1b520a28a527859aa4c00a11714b08f329984886e7a8d4ae1f1');assert.equal(pins['city/atlas.js'],'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2');
assert.equal(H(await readFile(join(three,'build/three.core.js'))),'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578');pins['three.core.js']=H(await readFile(join(three,'build/three.core.js')));pins['three.module.js']=H(await readFile(join(three,'build/three.module.js')));
const load=n=>import(pathToFileURL(join(repo,'src',n)).href);
const [T,{City},{setWeather},{boomLength},{angle,clamp,smooth,wrap,elevation},{solidsAt,chunkIndex,obstacles},{commitCityProjection,passChase},{DriveCamera},{NitroView},{chaseMountAllowed,cityChaseBearing},{stockRackLift},{bike,heli}]=await Promise.all([
 import(pathToFileURL(join(three,'build/three.module.js')).href),load('city/drive.js'),load('conditions.js'),load('city/walls.js'),load('city/atlas.js'),load('city/blocks.js'),load('city/pass-camera.js'),load('drive-camera.js'),load('nitro-view.js'),load('chase-mount.js'),load('mountain-camera.js'),load('city/test-rides.js')
]);assert.equal(T.REVISION,'187');
const source=await readFile(join(repo,'src/city/view.js'),'utf8'),lensCode=await readFile(join(repo,'src/lens.js'),'utf8');
const slice=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i,[a,b]);return s.slice(i,j)};
const declarations=slice(source,'  let drive=0,roadRush=0,boom=9,yaw=0,base=0,last=null,warp=-1,previousView=\'\',ignoreLaunch=null','  function render(g,hero,view,w,h');
const pre=slice(source,'    const newRide=g!==last||g.warps!==warp','    if(hero.parent!==scene)');
let cameraBranch=slice(source,'    const trail=air?0:p.ridge?','    const offset=mountainChase(');
assert(cameraBranch.includes('let length=chase*(close?.84:1)'));assert(cameraBranch.includes('camera.lookAt(target)'));
cameraBranch=cameraBranch.replace('      camera.lookAt(target)','      result={want,reach,length,squeezed,rise,baseEye,height,grade,ahead,terrainHeight:elevation(x,z),bearing,direction,vertical};\n      camera.lookAt(target)');
const post=slice(source,'    const offset=mountainChase(','    if(g.cinematic)positionShot(camera,g)');
const noOptics=slice(lensCode,'  function framedFov(fov){','  function setOptics(options={})');
const inputs=['T','angle','clamp','smooth','wrap','elevation','sourceBoom','solidRows','chunkIndex','commitCityProjection','passChase','DriveCamera','NitroView','chaseMountAllowed','cityChaseBearing','stockRackLift','bike','heli'];
const body=`
 const camera=new T.PerspectiveCamera(),target=new T.Vector3(),matrix=new T.Matrix4(),frustum=new T.Frustum();
 const mount=new DriveCamera(),mountainChase=passChase(),nitroView=new NitroView();
 const hero={userData:{tallWing:false}},look=null,chaseMount=null,flightPose=null,showFlight=false,body=null,shake=false,reduced=true,passLens=false,flow=0,rim=null,emerald='off';
 const releaseReflection=()=>{},seatCamera=null;let lastBaseFov=0;
 const wideActive=()=>false,lensFlags={x:0};
 ${noOptics}
 ${declarations}
 return function(g,view,w,h,dt) {
  assertAllowed(view,w,h,dt);const p=g.player,test=p.prototype,air=test>bike;
  let rays=[],result=null;const before={boom,yaw,base,view:previousView,warp};
  const boomLength=(p,sn,cs,y,rise,length,shelters)=>{
    const allowed=sourceBoom(p,sn,cs,y,rise,length,shelters),mx=p.x-sn*length*.5,mz=p.z+cs*length*.5;
    rays.push({x:p.x,z:p.z,sn,cs,y,rise,length,allowed,midpointTile:chunkIndex(mx,mz),nearby:solidRows(mx,mz).map(r=>r.serial),brokenShelters:Object.keys(shelters??{}).filter(i=>!!shelters[i]).map(Number)});return allowed};
  ${pre}
  camera.aspect=w/h;camera.near=fp||bonnet||g.cinematic?.1:.23;camera.far=915;
  ${cameraBranch}
  ${post}
  camera.fov=framedFov(camera.fov);commitCityProjection(camera,w,h,offset);camera.updateMatrixWorld();
  const clip=matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(clip);
  const vectors={eye:camera.position.toArray(),target:target.toArray(),fov:camera.fov,near:camera.near,far:camera.far,aspect:camera.aspect,view:camera.matrixWorldInverse.toArray(),projection:camera.projectionMatrix.toArray(),clip:clip.toArray(),planes:frustum.planes.map(q=>[...q.normal.toArray(),q.constant])};
  return {viewID:view,width:w,height:h,dt,reset,newRide,previousView:before.view,priorBoom:reset?null:before.boom,priorYaw:reset?null:before.yaw,priorBase:reset?null:before.base,sceneBearing:yaw,verticalBase:base,boom,rays,...result,...vectors,terrainClamped:vectors.eye[1]>base+result.rise+1e-10};
 }
`;
// Required only in the extracted wrapper; no physical or geometric calculation is replaced.
function assertAllowed(view,w,h,dt){assert(['chase','close'].includes(view)&&w>0&&h>0&&dt>=0&&dt<=.1)}
const makeRig=()=>Function(...inputs,'assertAllowed',body)(T,angle,clamp,smooth,wrap,elevation,boomLength,solidsAt,chunkIndex,commitCityProjection,passChase,DriveCamera,NitroView,chaseMountAllowed,cityChaseBearing,stockRackLift,bike,heli,assertAllowed);
const extractSHA256=H(Buffer.from(declarations+pre+cameraBranch+post+noOptics));const vec=({x,z,azimuth,altitude,v,slip,grade,reverse,airborne,ridge,loose,tumbleRoll,tumblePitch,dynamics})=>({x,z,azimuth,altitude,v,slip,grade,reverse:!!reverse,airborne:!!airborne,ridge:ridge??0,loose,tumbleRoll,tumblePitch,bankRate:dynamics.bankRate,endRate:dynamics.endRate});
const state=g=>({pose:vec(g.player),warp:g.warps,ticks:g.time*120,time:g.time,owner:chunkIndex(g.player.x,g.player.z),hits:g.hits,s:g.player.s,streetHits:g.streets.total,brokenShelters:Object.keys(g.streets.shelters??{}).filter(i=>!!g.streets.shelters[i]).map(Number)});
const newCity=start=>{const g=new City(668,31,'sport');setWeather(g,'clear');if(start)assert(g.travel('orbital',0,start));return g};
const cfg={w:986,h:455};const stockCommand={steer:0,throttle:.4,brake:0,handbrake:0,nitro:false};
const stats={rows:0,cameraSamples:0,closeSamples:0,closeShortened:0,closeSecondRays:0,closeEasedExtension:0,sourceTerrainClamps:0,liveTerrainClamps:0,modeSwitchResets:0,immutablePhysicalSamples:0,numericWords:0};
const record=(g,tick,command,rigs,modes,dt,extent,kind='actualDrive')=>{
 const p0=JSON.stringify(g.player),s0=state(g),rows=[];
 assert(!g.player.airborne&&!g.player.ridge&&!g.player.tumbleRoll&&!g.player.tumblePitch&&!g.player.dynamics.bankRate&&!g.player.dynamics.endRate);
 for(let i=0;i<rigs.length;i++){
  const r=rigs[i](g,modes[i],extent.w,extent.h,dt);
  assert(r.rays.length===1||r.rays.length===2);assert(r.view.length===16&&r.projection.length===16&&r.clip.length===16&&r.planes.length===6);
  assert([r.boom,r.squeezed,r.sceneBearing,r.verticalBase,...r.eye,...r.target,...r.view,...r.projection,...r.clip,...r.planes.flat()].every(Number.isFinite));
  assert.equal(r.want,(extent.w/extent.h<1?7.53:6.14)*(modes[i]==='close'?.84:1));assert(r.boom<=r.rays[0].allowed);assert.equal(r.fov,extent.w/extent.h<1?64:53);assert.equal(r.near,.23);assert.equal(r.far,915);
  if(r.reset){assert.equal(r.priorBoom,null);assert.equal(r.sceneBearing,r.direction);assert.equal(r.verticalBase,g.player.altitude)}
  if(r.previousView&&r.previousView!==modes[i]){assert(r.reset);stats.modeSwitchResets++;}
  if(r.viewID==='close'){stats.closeSamples++;if(r.rays[0].allowed<r.want)stats.closeShortened++;if(r.rays.length===2)stats.closeSecondRays++;if(r.rays[0].allowed===r.want&&r.boom<r.want-1e-8&&!r.reset)stats.closeEasedExtension++;}
  if(r.terrainClamped){stats.sourceTerrainClamps++;if(kind==='actualDrive')stats.liveTerrainClamps++;}
  stats.cameraSamples++;stats.numericWords+=3+3+16*3+6*4+4;rows.push(r);
 }
 assert.equal(JSON.stringify(g.player),p0);assert.deepEqual(state(g),s0);stats.immutablePhysicalSamples++;stats.rows++;
 return {tick,command,kind,physical:s0,frames:rows};
};
const cases=[],capsuleDir=join(repo,'native/ios/solo/city-dry-network-source/frozen-source');
for(const id of ['alt223','west-three-orchid-final']){
 const bytes=await readFile(join(capsuleDir,id+'.capsule.json')),j=JSON.parse(bytes),b=Buffer.from(j.commands,'base64');assert.equal(b.length,j.runs*3);
 const g=newCity(),rigs=[makeRig(),makeRig(),makeRig(),makeRig()],rows=[],commands=[];let tick=0,lastDisplay=0;rows.push(record(g,0,null,rigs,['chase','close','chase','close'],0,cfg));let priorSwitch='chase';
 for(let i=0;i<b.length;i+=3){const code=b[i],n=b.readUInt16LE(i+1),c={steer:code%3-1,throttle:Math.floor(code/3)%2*.4,brake:Math.floor(code/6)*.4,handbrake:0,nitro:false};for(let k=0;k<n;k++){g.step(1/120,c);commands.push(c);tick++;
  if(tick%4===0||tick===j.expected.safeTicks){const next=Math.floor(tick/400)%2?'close':'chase';rows.push(record(g,tick,c,rigs,['chase','close',next,'close'],(tick-lastDisplay)/120,cfg));lastDisplay=tick;priorSwitch=next;}
 }}
 assert.equal(tick,j.expected.safeTicks);const p=g.player;assert.deepEqual([p.x,p.z,p.azimuth,p.v,p.s],j.expected.lastGood);assert(!g.player.loose);
 const physicalSHA256=H(JSON.stringify(commands));const compactRows=rows.map(({frames,...base})=>({...base,frames:frames.slice(0,3)})); // fourth duplicate is an independent exact determinism check.
 for(const row of rows)assert.deepEqual(row.frames[1],row.frames[3]);
 cases.push({id,capsuleSHA256:H(bytes),sourceTicks:tick,physicalSHA256,sourceFinal:j.expected.lastGood,commands,rows:compactRows});
}
// Actual source travel from an authored tower face. Real physical digital
// movement away from it; close and chase include pull-in and eased re-open.
const tower=obstacles[477];assert.equal(tower.serial,477);assert.equal(tower.kind,'tower');
const start={x:tower.x+tower.w/2+2.7,z:tower.z,azimuth:Math.PI/2};
{
 const g=newCity(start),r=[makeRig(),makeRig(),makeRig(),makeRig()],rows=[];let tick=0,old=0;
 for(;tick<=240;tick++){if(tick)g.step(1/120,stockCommand);const c=tick<40?'chase':tick<120?'close':'chase';rows.push(record(g,tick,tick?stockCommand:null,r,['chase','close',c,c],tick?1/120:0,cfg));assert.deepEqual(rows.at(-1).frames[2],rows.at(-1).frames[3]);if(tick===40||tick===120){const a=makeRig()(g,c,cfg.w,cfg.h,0);const b=rows.at(-1).frames[2];for(const k of ['eye','target','fov','near','far','clip','boom','sceneBearing','verticalBase'])assert.deepEqual(a[k],b[k]);}}
 assert(!g.hits&&!g.player.loose);assert(rows.some(x=>x.frames[1].rays[0].allowed<x.frames[1].want));assert(rows.some(x=>x.frames[1].rays[0].allowed===x.frames[1].want&&x.frames[1].boom<x.frames[1].want-1e-8));assert(rows[40].frames[2].reset&&rows[120].frames[2].reset);
 cases.push({id:'tower477-away',start,sourceTicks:240,commands:Array.from({length:240},()=>stockCommand),rows:rows.map(({frames,...base})=>({...base,frames:frames.slice(0,3)}))});
}
// Non-product physical starts: original source admits these positions, but
// current native147 coverage does NOT. Pure projection/terrain tests only.
const controls=[];
for(const [id,start]of [['terrain-clamp',{x:-634,z:651,azimuth:-Math.PI/2}],['castle-gaze',{x:480,z:685,azimuth:0}]]){
 const g=newCity(start);const row=record(g,0,null,[makeRig(),makeRig()],['chase','close'],0,cfg,'sourceMathOnly');controls.push({id,start,row});
}
assert(controls[0].row.frames[1].terrainClamped);
// Portrait framing and mode switching no physics advance, actual same City.
for(const [id,extent]of [['portrait',{w:455,h:986}],['square',{w:600,h:600}]]){
 const g=newCity(start),rig=makeRig(),rows=[record(g,0,null,[rig],['chase'],0,extent,'sourceTravel'),record(g,0,null,[rig],['close'],0,extent,'sourceTravel'),record(g,0,null,[rig],['chase'],0,extent,'sourceTravel')];assert(rows.every(x=>x.frames[0].reset));assert.deepEqual(rows[0].frames[0].eye,rows[2].frames[0].eye);controls.push({id,start,rows});
}
assert(stats.closeShortened>0&&stats.closeSecondRays>0&&stats.closeEasedExtension>0&&stats.sourceTerrainClamps>0&&stats.modeSwitchResets>0);
const bytes=Buffer.from(JSON.stringify({schema:'original-city-close-v1',sourceRevision:REV,sourceTree:TREE,pins,extractSHA256,scope:'Stock reduced-motion no optics, no wing, actual ordinary ground City. Source math only for outside147.',stats,cases,controls})+'\n');
await writeFile(output,bytes,{flag:'wx'});
console.log(JSON.stringify({stats,extractSHA256,sha256:H(bytes),bytes:bytes.length,cases:cases.map(x=>({id:x.id,sourceTicks:x.sourceTicks,rows:x.rows.length})),controls:controls.map(x=>x.id)}));
