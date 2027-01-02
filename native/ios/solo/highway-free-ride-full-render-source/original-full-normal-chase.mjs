import assert from 'node:assert/strict';import fs from 'node:fs/promises';import {createHash} from 'node:crypto';import {dirname,join,resolve} from 'node:path';import {fileURLToPath} from 'node:url';import * as T from 'three';import {ChaseMount,chaseMountAllowed} from './src/chase-mount.js';import {DriveCamera} from './src/drive-camera.js';import {NitroView} from './src/nitro-view.js';import {MountainChaseLead,mountainChaseAllowed,mountainDepth,mountainSpan,mountainZoom,mountainYaw,stockRackLift} from './src/mountain-camera.js';import {arcadeHeight} from './src/arcade-track.js';
const root=dirname(fileURLToPath(import.meta.url)),input=JSON.parse(await fs.readFile(resolve(process.argv[2]))),H=x=>createHash('sha256').update(x).digest('hex'),world=await fs.readFile(join(root,'src/world.js'),'utf8'),lines=world.split('\n'),take=(a,b)=>lines.slice(a-1,b).join('\n');
// Executed literally from the pinned original world.js, not a separately
// reimplemented JS camera. Only the single full-screen unbanked stock
// Arcade Chase scope at a committed tick, no interpolation/look/dev/fish.
assert(take(750,758).includes('lastRace!==race||warped'));assert(take(773,798).includes('flightCamera=flightPose'));assert(take(960,1031).includes('chaseMount.update'));assert(take(1102,1102).includes('mount.apply'));assert(take(1123,1125).includes('camera.setViewOffset'));
const factory=Function('T','ChaseMount','chaseMountAllowed','DriveCamera','NitroView','MountainChaseLead','mountainChaseAllowed','mountainDepth','mountainSpan','mountainZoom','mountainYaw','stockRackLift','arcadeHeight',`return function(){
 const race={player:{}},camera=new T.PerspectiveCamera(60,2,.1,520),chaseMount=new ChaseMount(),mount=new DriveCamera(),nitroView=new NitroView(),chaseLead=new MountainChaseLead(),u={sun:{value:.5},scale:{value:1},horizon:{value:.5}};
 const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),damp=T.MathUtils.damp;
 let lastRace=null,lastView='menu',lastWarps=0,chaseX=0,land=0,yaw=0,tilt=0,elasticity=0,kick=0,kickRate=0,shock=0,shockRate=0,impacts=0,air=0,landings=0,launch=false,flightCamera=0,flow=0;
 return function(actual,dt,w,h,reduced){
 Object.assign(race.player,actual);race.time=actual.time;race.hits=actual.hits;const p=race.player,s=p.s,aspect=w/h,portrait=aspect<.94,menu=false,match=null,course=null,arcade=true,drifting=false,fp=false,bonnet=false,fromSeat=false,close=false,rear=false,studio=null,viewport=null,look=null,eclipse=false,eclipseCameraBounds=null,warped=false,view='chase',nextView='chase',changed=lastRace!==race||lastView!==view,resetRack=lastRace!==race||warped||menu,heading=()=>0,headingAt=()=>0,hero={userData:{tallWing:false}},shade=false,sprung=null,flightPose=null,lane=p.x,comfort=reduced?0:1,shakeRoad=true,grade=Math.atan((arcadeHeight(s+1)-arcadeHeight(s-1))*.5),power=p.nitro;
 const target=Math.min(1,actual.combo*.2)*Math.min(1,actual.comboTime);flow+=(target-flow)*(1-Math.exp(-dt*3));
 ${take(750,758)}
 lastRace=race;lastView=nextView;lastWarps=0;
 ${take(773,798)}
 let horizon=.406,targetX=.5;
 ${take(960,1031)}
 ${take(1102,1102)}
 ${take(1123,1125)}
 camera.updateMatrixWorld(true);
 return {position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),euler:[camera.rotation.x,camera.rotation.y,camera.rotation.z],fov:camera.fov,horizon,sourceHorizon:u.horizon.value,sun:u.sun.value,scale:u.scale.value,grade,flow,projection:camera.projectionMatrix.elements.slice(),viewInverse:camera.matrixWorldInverse.elements.slice(),mount:{yaw:chaseMount.yaw,lane:chaseMount.lane??0,shoulder:chaseMount.shoulder,distance:chaseMount.distance,height:chaseMount.height,lens:chaseMount.lens,horizon:chaseMount.horizon,armed:chaseMount.armed},cameraAir,shock,kick,cue};
 }
}`)(T,ChaseMount,chaseMountAllowed,DriveCamera,NitroView,MountainChaseLead,mountainChaseAllowed,mountainDepth,mountainSpan,mountainZoom,mountainYaw,stockRackLift,arcadeHeight);
function actualPlayer(row){const g=row.ground,p=g.motion,a=g.assists,d=g.drivetrain,q=g.suspension,o=row.outer;return {...p,...a,...d,...q,...o,variant:31,alive:true,dynamics:{...q,...d,ax:g.force.ax,ay:g.force.ay,wheelAngle:a.wheelAngle,frontWheel:p.frontWheel,rearWheel:p.rearWheel,recovering:p.recovering}}}
const scenarios=[['rigid-fresh-steady',false,1],['rigid-fresh-steer',false,1],['exposed-throttle-extended',false,1]],result=[];for(const [name,reduced,cadence]of scenarios){const run=factory(),rows=input.rows.filter(r=>r.name===name&&r.tick%cadence===0),frames=[];let prior=0;for(const row of rows){let w=960,h=540;if(row.tick>=2160){w=1170;h=540}const dt=(row.tick-prior)/120;prior=row.tick;const sample=run(actualPlayer(row),dt,w,h,reduced);assert(sample.position.every(Number.isFinite));frames.push({tick:row.tick,dt,w,h,reduced,source:sample})}result.push({name,reduced,cadence,frames})}
const receipt={schema:1,sourceRevision:input.sourceRevision,sourceWorldSHA256:H(Buffer.from(world)),sourceBlocks:[[750,758],[773,798],[960,1031],[1102,1102],[1123,1125]],scope:'single stock unbanked Arcade Chase, full normal committed tick source; 3 genuine R4 drives, no rear/look/fp/studio/dev/flight interpolation',scenarios:result};await fs.writeFile(resolve(process.argv[3]),JSON.stringify(receipt)+'\n',{flag:'wx'});console.log('FREE_RIDE_ORIGINAL_CHASE_LITERAL_SOURCE_ORACLE',result.reduce((a,b)=>a+b.frames.length,0),'frames',H(Buffer.from(world)));
