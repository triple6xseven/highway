import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const [source,fixtures,out]=process.argv.slice(2).map(x=>resolve(x));const sha=b=>createHash('sha256').update(b).digest('hex');
const src=f=>readFile(join(source,'src',f),'utf8'),load=f=>import(pathToFileURL(join(source,'src',f)).href);
const [world,main,lens,cars,drive,chas,nitro,driftTrack]=await Promise.all(['world.js','main.js','lens.js','cars.js','drive-camera.js','chase-mount.js','nitro-view.js','drift-track.js'].map(src));
assert(main.includes('!race.ghost&&!race.trial&&!race.lesson&&'));assert(cars.includes('car.userData.tallWing=hero&&shape===28'));assert(lens.includes('lastBaseFov=fov\n    return wideActive()?updateWide():lensFlags.x?fisheyeFov(fov,lensFlags.x):fov'));
const extract=(text,start,end)=>{let a=text.indexOf(start);assert(a>=0,start);let b=text.indexOf(end,a);assert(b>a,end);return text.slice(a,b)};
// Exact original expressions from world.js. Never regenerate expected outputs
// from native Swift or replace the Three camera or original camera classes.
const changedSource=extract(world,'    const nextView=race.shot||','    const seed=menu?54:race.seed');
// Original rack/PC-only owners have no camera fields on the admitted ground lesson.
const changed=changedSource.replace('    if(fromSeat)seatCamera.update(p,dt,changed,reduced,look,rim?.side)\n','').replace('    if(resetRack&&pcPassReflectActive){pcEnvironment.dispose();pcPassReflectActive=false}\n','').replace('    rack.update(p,dt,resetRack,reduced,race.time,race.setup?.radius)\n','');
const impulse=extract(world,'    const power=menu?0:p.nitro','    u.flow.value=flow');
const body=extract(world,'      const boost=clamp((p.v-25)/49,0,1)','    }\n    if(look&&!fromSeat)');
const glance=extract(world,'    if(look&&!fromSeat)','    if(banked&&!studio');
const mountLine=extract(world,'    mount.apply(camera,p,dt,','    devCameraActive=false');
const projection=extract(world,'    camera.fov=lens.framedFov(camera.fov)','    if(course){\n      sky.releasePc()');
const flowLine=extract(main,'    flow+=((race.drifting?Math.min(1,.22+.17*race.multiplier):0)-flow)','    if(race.course)radio.tick');
const [{Drift},{chooseDrive},{startLesson,activateLesson,judgeLesson},{getSetup},{headingAt,curvatureAt},{ChaseMount,chaseMountAllowed},{DriveCamera},{NitroView},{MountainChaseLead,mountainChaseAllowed,mountainDepth,mountainSpan,mountainZoom,mountainYaw,stockRackLift},{stepSeconds}]=await Promise.all(['drift.js','physics/session.js','academy.js','physics/profiles.js','drift-track.js','chase-mount.js','drive-camera.js','nitro-view.js','mountain-camera.js','physics/version.js'].map(load));
let threePath=join(source,'node_modules/three/build/three.module.js');try{await readFile(threePath)}catch{threePath=join(source,'../node_modules/three/build/three.module.js')}
const T=await import(pathToFileURL(threePath).href); // exact Three 0.187.0 lock
assert.equal(T.REVISION,'187');
const inCabin=v=>v==='cockpit'||v==='driver';
const ctor=new Function('T','headingAt','ChaseMount','chaseMountAllowed','DriveCamera','NitroView','MountainChaseLead','mountainChaseAllowed','mountainDepth','mountainSpan','mountainZoom','mountainYaw','stockRackLift','inCabin',`
const clamp=T.MathUtils.clamp,damp=T.MathUtils.damp;
const chaseMount=new ChaseMount(),chaseLead=new MountainChaseLead(),mount=new DriveCamera(),nitroView=new NitroView();
const camera=new T.PerspectiveCamera(54,1,.1,520),u={sun:{value:0},scale:{value:0},horizon:{value:0}};
let lastRace,lastView='',lastWarps=0,chaseX=-1.9,yaw=0,tilt=0,elasticity=0,land=0,air=0,kick=0,kickRate=0,shock=0,shockRate=0,impacts=0,landings=0,launch=false,flightCamera=0;
return function(race,dt,flow,view,w,h,reduced,shakeRoad,look,lookBack){
  const p=race.player,s=p.s,heading=headingAt,aspect=w/h,portrait=aspect<.94;
  const menu=false,studio=null,rear=!!lookBack,course=null,arcade=false,drifting=true,match=race.match??race.ghost,flightPose=null,viewport=false,emerald=false,rim=null,grade=0,eclipse=false,comfort=reduced?0:1,hero={userData:{tallWing:false}},banked=null;
  const bonnet=view==='bonnet'&&!rear,close=view==='close'&&!rear,fp=!rear&&inCabin(view),fromSeat=false;
  const lens={framedFov:fov=>fov}; // explicitly locked original no fisheye, no wide optical mode
  let targetX=.5,horizon=.406;
  const sprung=null,lane=p.x;
  ${changed}
  assertSource(!launch && !p.airborne && p.airY===0 && p.landings===0 && (p.roadPulse||0)===0 && !p.roadKick && !p.roadSide);
  ${impulse}
  ${body}
  ${glance}
  ${mountLine}
  camera.aspect=aspect;
  ${projection}
  camera.updateMatrixWorld(true);
  const r=camera.matrixWorld.elements,proj=camera.projectionMatrix.elements;
  return {eye:camera.position.toArray(),right:[r[0],r[1],r[2]],up:[r[4],r[5],r[6]],back:[r[8],r[9],r[10]],fov:camera.fov,screenHorizon:horizon,shaderHorizon:u.horizon.value,sun:u.sun.value,scale:u.scale.value,projection:[proj[0],proj[5],proj[8],proj[9],proj[10],proj[14]],frameYaw:chaseMount.armed?chaseMount.yaw:yaw,sourceDt:dt,changed,railBase:chaseMount.armed?chaseMount.lane+chaseMount.shoulder:chaseX,cue,nitro:p.nitro,flow,kick,shock,sourceNoisePhase:mount.phase};
}
function assertSource(v){if(!v)throw Error('Admitted Academy source branch invariant violated')}
`);
const makeCamera=()=>ctor(T,headingAt,ChaseMount,chaseMountAllowed,DriveCamera,NitroView,MountainChaseLead,mountainChaseAllowed,mountainDepth,mountainSpan,mountainZoom,mountainYaw,stockRackLift,inCabin);
const advanceFlow=new Function('race','dt','flow',flowLine+'\nreturn flow');
function makeGame(index){const g=new Drift(668,31);assert(chooseDrive(g,'sport',null,{}));assert(startLesson(g,index));assert.deepEqual(g.setup,getSetup(31,null));assert(!g.course&&!g.city&&!g.match&&!g.openLAN);return g;}
const cases=[];const rows=[];let serial=0;
// All fixtures are the original physical command recipes, not camera poses.
for(let idx=0;idx<10;idx++){
 const name=idx<8?`lesson${idx}-success`:idx===8?'lesson6-natural-rail':'lesson7-timeout';const fix=JSON.parse(await readFile(join(fixtures,name+'.json')));const index=fix.lesson;
 const cam=makeCamera(),twin=makeCamera();let g=makeGame(index),copy=makeGame(index),flow=0,tick=0,draw=0,generation=0;const start=rows.length;
 const input=()=>fix.rows[tick].command;
 function frame(commands,opts={}){
  const dt=opts.dt??commands.length*stepSeconds,renderDt=opts.frozen?0:opts.renderDt??dt;const v=opts.view??'chase',w=opts.w??1170,h=opts.h??540,reduced=!!opts.reduced,shake=opts.shake!==false,look=opts.look??null,rear=!!opts.rear;
  let terminal=!!(g.lesson.complete||g.lesson.failed);for(const c of commands){assert(!terminal);assert(activateLesson(g,c)&&activateLesson(copy,c));g.step(stepSeconds,c);copy.step(stepSeconds,c);judgeLesson(g,stepSeconds,c);judgeLesson(copy,stepSeconds,c);tick++;assert.deepEqual(g.player,copy.player);if(g.lesson.complete||g.lesson.failed){terminal=true;break}}
  if(!terminal&&!opts.frozen&&g.lesson.started)flow=advanceFlow(g,dt,flow);
  const useDt=terminal?0:renderDt;const result=cam(g,useDt,flow,v,w,h,reduced,shake,look,rear),again=twin(copy,useDt,flow,v,w,h,reduced,shake,look,rear);assert.deepEqual(result,again);assert.equal(result.sourceDt,useDt);
  rows.push({serial:++serial,name,generation,index,reset:!!opts.reset,draw:draw++,tick,commands,runDt:dt,renderDt:useDt,frozen:!!opts.frozen||terminal,view:v,w,h,reduced,shake,look,rear,terminal,expected:result,sourceState:{s:g.player.s,x:g.player.x,v:g.player.v,heading:g.player.heading,slip:g.player.slip,yaw:g.player.yaw,roll:g.player.roll,pitch:g.player.pitch,deflection:g.player.dynamics.deflection,ax:g.player.dynamics.ax,ay:g.player.dynamics.ay,gear:g.player.gear,hits:g.hits,impactSpeed:g.player.impactSpeed??0,nitro:g.player.nitro,drifting:g.drifting,multiplier:g.multiplier,time:g.time,terminal}});
 }
 frame([],{frozen:true,reset:true,dt:0});frame([],{frozen:true,dt:0});
 while(tick<fix.rows.length){const n=Math.min([2,4,1,3,2,1][draw%6],fix.rows.length-tick);const commands=[];for(let i=0;i<n;i++)commands.push(fix.rows[tick+i].command);
  // Deliberate varying cadence, close/chase/rear/glance/reduced toggles on
  // the long lesson only. Camera controls cannot change physics commands.
  const morph=index===6&&idx===6;const state=draw%140;const view=morph&&state>=38&&state<55?'close':morph&&state>=72&&state<82?'bonnet':morph&&state>=100&&state<110?'cockpit':'chase';
  frame(commands,{dt:n*stepSeconds,renderDt:n*stepSeconds,view,w:morph&&state>=115?960:1170,h:540,reduced:morph&&state>=56&&state<64,look:morph&&state>=82&&state<89?{yaw:.38,pitch:-.11}:null,rear:morph&&state>=92&&state<97});
  if(morph&&draw%59===0){frame([],{frozen:true,dt:0,view});frame([],{frozen:true,dt:0,view});}
 }
 assert.equal(tick,fix.rows.length);assert.equal(g.lesson.complete,fix.summary.complete);assert.equal(g.lesson.failed,fix.summary.failed);
 frame([],{frozen:true,dt:0});
 // Actual same world renderer, new lesson object: preserve original noise
 // phase while resetting per-game spring state and flow; no replay authority.
 if(idx===7){generation++;g=makeGame(index);copy=makeGame(index);tick=0;flow=0;frame([],{frozen:true,dt:0,reset:true});frame([{steer:.6,throttle:0,brake:0,handbrake:1,nitro:false}],{});}
 cases.push({name,index,frames:rows.length-start});console.log('ACTUAL_SOURCE_CAMERA_CASE',name,cases.at(-1).frames);
}
// Nitro is separate, genuine moving-grid lesson input, source stock physics.
{
 const index=6,name='lesson6-nitro-source',cam=makeCamera(),twin=makeCamera();let g=makeGame(index),copy=makeGame(index),flow=0;const start=rows.length;let tick=0;
 for(let frame=0;frame<180;frame++){
  const commands=frame===0?[]:Array.from({length:2},()=>({steer:0,throttle:1,brake:0,handbrake:0,nitro:true}));let terminal=false;
  for(const c of commands){assert(activateLesson(g,c)&&activateLesson(copy,c));g.step(stepSeconds,c);copy.step(stepSeconds,c);judgeLesson(g,stepSeconds,c);judgeLesson(copy,stepSeconds,c);tick++;assert.deepEqual(g.player,copy.player);if(g.lesson.complete||g.lesson.failed){terminal=true;break}}
  const dt=commands.length*stepSeconds;if(!terminal&&g.lesson.started)flow=advanceFlow(g,dt,flow);const renderDt=terminal?0:dt,w=1170,h=540,view='chase';let result=cam(g,renderDt,flow,view,w,h,false,true,null,false);assert.deepEqual(result,twin(copy,renderDt,flow,view,w,h,false,true,null,false));
  rows.push({serial:++serial,name,generation:0,index,reset:frame===0,draw:frame,tick,commands,runDt:dt,renderDt,frozen:terminal||frame===0,view,w,h,reduced:false,shake:true,look:null,rear:false,terminal,expected:result,sourceState:{s:g.player.s,x:g.player.x,v:g.player.v,heading:g.player.heading,slip:g.player.slip,yaw:g.player.yaw,roll:g.player.roll,pitch:g.player.pitch,deflection:g.player.dynamics.deflection,ax:g.player.dynamics.ax,ay:g.player.dynamics.ay,gear:g.player.gear,hits:g.hits,impactSpeed:g.player.impactSpeed??0,nitro:g.player.nitro,drifting:g.drifting,multiplier:g.multiplier,time:g.time,terminal}});if(terminal)break;
 }
 assert(rows.slice(start).some(r=>r.expected.cue>.5));cases.push({name,index,frames:rows.length-start});console.log('ACTUAL_SOURCE_CAMERA_CASE',name,cases.at(-1).frames);
}
// Two completely physical wide lane drives near the original guardrail.
// This input-only controller never sets an x/yaw/pose. It proves both ±7.12 m
// authored camera clamp boundaries while remaining on the actual source road.
for(const target of [-7.36,7.36]){
  const index=6,name=target<0?'lesson6-near-negative-rail-source':'lesson6-near-positive-rail-source',cam=makeCamera(),twin=makeCamera();const g=makeGame(index),copy=makeGame(index),start=rows.length;let flow=0,tick=0,clamped=0;
  for(let frame=0;frame<=2200;frame++){
    const p=g.player,d=p.dynamics,k=curvatureAt(p.s+5),turn=k*p.v*p.v-.92*(p.x-target)-2.9*p.vx,angle=turn*g.setup.wheelbase/Math.max(100,p.v**2),scale=.86*(1-.91*p.v**2/(135+p.v**2)),steering=(angle+(p.slip+.13*d.yawRate)*.65)/(g.setup.lock*scale);
    const commands=frame===0?[]:[{steer:Math.max(-1,Math.min(1,steering)),throttle:Math.max(0,Math.min(1,.13+.5*(13-p.v))),brake:Math.max(0,Math.min(.5,.3*(p.v-13-.25))),handbrake:0,nitro:false}];
    let terminal=!!(g.lesson.complete||g.lesson.failed);for(const c of commands){assert(!terminal);assert(activateLesson(g,c)&&activateLesson(copy,c));g.step(stepSeconds,c);copy.step(stepSeconds,c);judgeLesson(g,stepSeconds,c);judgeLesson(copy,stepSeconds,c);tick++;assert.deepEqual(g.player,copy.player);if(g.lesson.complete||g.lesson.failed){terminal=true;break}}
    const dt=commands.length*stepSeconds;if(!terminal&&g.lesson.started)flow=advanceFlow(g,dt,flow);const renderDt=terminal?0:dt,w=1170,h=540,view='chase';const result=cam(g,renderDt,flow,view,w,h,false,false,null,false);assert.deepEqual(result,twin(copy,renderDt,flow,view,w,h,false,false,null,false));
    if(result.eye[0]===Math.sign(target)*7.12)clamped++;
    rows.push({serial:++serial,name,generation:0,index,reset:frame===0,draw:frame,tick,commands,runDt:dt,renderDt,frozen:terminal||frame===0,view,w,h,reduced:false,shake:false,look:null,rear:false,terminal,expected:result,sourceState:{s:g.player.s,x:g.player.x,v:g.player.v,heading:g.player.heading,slip:g.player.slip,yaw:g.player.yaw,roll:g.player.roll,pitch:g.player.pitch,deflection:g.player.dynamics.deflection,ax:g.player.dynamics.ax,ay:g.player.dynamics.ay,gear:g.player.gear,hits:g.hits,impactSpeed:g.player.impactSpeed??0,nitro:g.player.nitro,drifting:g.drifting,multiplier:g.multiplier,time:g.time,terminal}});if(terminal)break;
  }
  assert(clamped>0&&!g.hits,'actual near-rail original source clamp reached without a hit');cases.push({name,index,frames:rows.length-start,clamped,physicalTicks:tick});console.log('ACTUAL_SOURCE_CAMERA_CASE',name,cases.at(-1));
}
await mkdir(out);const payload={schema:'academy-original-camera-v1',originalRevision:'2bb35b1ea71b80acae63d5effbf8e616adc08274',sourceTree:'bdbde5d7dbbece7035d350a02891de8e59e17daf',sourcePins:Object.fromEntries([['world.js',world],['main.js',main],['lens.js',lens],['cars.js',cars],['drive-camera.js',drive],['chase-mount.js',chas],['nitro-view.js',nitro],['drift-track.js',driftTrack]].map(([k,v])=>[k,sha(v)])),extractedPins:Object.fromEntries(Object.entries({changedSource,impulse,body,glance,mountLine,projection,flowLine}).map(([k,v])=>[k,sha(v)])),three:T.REVISION,actualSourceTwins:true,physicalDisplay:false,productActivation:false,cases,rows};const bytes=JSON.stringify(payload)+'\n';await writeFile(join(out,'camera-original.json'),bytes,{flag:'wx'});console.log('ACTUAL_ORIGINAL_ACADEMY_CAMERA_PASS',rows.length,sha(bytes),Buffer.byteLength(bytes));
