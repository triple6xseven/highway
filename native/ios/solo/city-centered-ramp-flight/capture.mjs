import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';import {execFileSync} from 'node:child_process';import assert from 'node:assert/strict';
const here=path.dirname(fileURLToPath(import.meta.url)),repo=process.argv[2],pinned=process.argv[3],oldFile=process.argv[4];
const revision='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1';
const git=(...args)=>execFileSync('git',['-C',repo,...args],{maxBuffer:40*1024*1024}),sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(git('rev-parse',revision+':src').toString().trim(),tree);
const tracked=new Map(git('ls-tree','-r',revision,'src').toString().trim().split('\n').map(l=>{const [m,n]=l.split('\t');return [n.slice(4),m.split(' ')[2]]}).filter(([n])=>n.endsWith('.js')));
const ghash=createHash('sha256');for(const n of [...tracked.keys()].sort()){const b=fs.readFileSync(path.join(pinned,'src',n));
  assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),tracked.get(n));ghash.update(n+'\t'+sha(b)+'\n')}
const jsGraphSHA=ghash.digest('hex');assert.equal(jsGraphSHA,'6be504d380d73ec5c25950cf9c59c549f1749318a680477b922c6b363f38608e');
const paths=['city/drive.js','city/atlas.js','city/blocks.js','city/curbs.js','city/ramp-walls.js','physics/suspension.js','physics/air-chassis.js','physics/endwise.js','physics/damping.js','physics/roll-contact.js','physics/vehicle.js','physics/version.js','physics/session.js'];
const files=Object.fromEntries(paths.map(n=>{const f='src/'+n,data=fs.readFileSync(path.join(pinned,f));return[f,{gitBlob:tracked.get(n),sha256:sha(data)}]}));
for(const n of ['suspension.js','air-chassis.js','endwise.js','roll-contact.js','damping.js'])assert.equal(git('rev-parse','2bb35b1ea71b80acae63d5effbf8e616adc08274:src/physics/'+n).toString().trim(),tracked.get('physics/'+n),'existing native PassSuspension exact source blob');
const url=n=>pathToFileURL(path.resolve(pinned,'src',n+'.js')).href;
const {City}=await import(url('city/drive')),{setWeather}=await import(url('conditions')),{ramps}=await import(url('city/atlas')),{chunkIndex}=await import(url('city/blocks')),{response}=await import(url('physics/damping'));
const old=JSON.parse(fs.readFileSync(oldFile)),oldScope=new Set(old.tiles.map(t=>t.id));assert.equal(old.sourceRevision,revision);assert.equal(old.sourceTree,tree);
const dv=new DataView(new ArrayBuffer(8)),bits=n=>{if(n==null)return null;assert(Number.isFinite(n),String(n));dv.setFloat64(0,n,false);return dv.getBigUint64(0,false).toString(16).padStart(16,'0')};
const numKeys=['x','z','altitude','mx','mz','v','vx','azimuth','s','heading','yaw','slip','airV','airY','airPitch','grade','bank','flight','launchX','launchZ','launchAt','landAt','flightLength','landings','downforce','kerbLift','strut','strutRate','roll','rollRate','pitch','pitchRate','tumbleRoll','tumblePitch','brake','boost','handbrake','roadPulse','roadKick','roadSide','loose','ridge','prototype'];
const dynKeys=['deflection','heaveRate','touchSpeed','airTime','flightAngle','flightRate','bankRate','endRate','wheelImpulse','preLanding','landing','gradeForce','support','frontLoad','rearLoad','transfer','frontWheel','rearWheel','yawRate'];
const fields=(v,ks)=>Object.fromEntries(ks.map(k=>[k,bits(v[k])]));
const support=g=>({y:bits(g.y),gx:bits(g.gx),gz:bits(g.gz),ramp:g.ramp?ramps.indexOf(g.ramp):null,structure:g.structure?g.structure.serial:null,banked:!!g.banked});
function snapshot(game){
 const p=game.player;
 return {p:fields(p,numKeys),d:fields(p.dynamics,dynKeys),airborne:!!p.airborne,reverse:!!p.reverse,launch:p.launch,roadSound:!!p.roadSound};
}
function complete(game){
 return {state:snapshot(game),ground:support(game.ground),time:bits(game.time),hits:game.hits,warps:game.warps,street:game.streets.total,traffic:game.trafficFlow.destroyed};
}
let source=fs.readFileSync(path.join(pinned,'src/city/drive.js'),'utf8');
const replace=(a,b)=>{assert.equal(source.split(a).length,2,a);source=source.replace(a,b)};
replace('function flight(game,dt,prior,next,railResolved=false){\n  const p=game.player\n', 'let isolatedFlightTrace=null\nexport function setIsolatedFlightTrace(f){isolatedFlightTrace=f}\nfunction flight(game,dt,prior,next,railResolved=false){\n  const p=game.player\n  isolatedFlightTrace?.("before",game,prior,next,dt)\n');
replace('  p.strutRate=p.dynamics.heaveRate\n  if(p.ridge){if(!railResolved)railContact(game,next)}','  p.strutRate=p.dynamics.heaveRate\n  isolatedFlightTrace?.("beforeWalls",game,prior,next,dt)\n  if(p.ridge){if(!railResolved)railContact(game,next)}');
replace('  p.vx=p.mx*Math.cos(p.azimuth)+p.mz*Math.sin(p.azimuth)\n}\n\nexport class City','  p.vx=p.mx*Math.cos(p.azimuth)+p.mz*Math.sin(p.azimuth)\n  isolatedFlightTrace?.("afterFlight",game,prior,next,dt)\n}\n\nexport class City');
source=source.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>"from '"+new URL(p,url('city/drive')).href+"'");
const {City:Instrumented,setIsolatedFlightTrace}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const plans=[{name:'sunrise-ground',dest:'sunrise',cap:null,firstRamp:462,launch:540,touch:996,follow:120,ramp:4,landingStructure:null,landingRamp:null},
 {name:'skyglass-roof',dest:'glass',cap:39,firstRamp:595,launch:700,touch:940,follow:30,ramp:0,landingStructure:0,landingRamp:null},
 {name:'roofline-lift',dest:'roofs',cap:41,firstRamp:571,launch:685,touch:882,follow:12,ramp:1,landingStructure:4,landingRamp:2}];
const dt=1/120;
function run(plan){
  const game=new City(668,31,'sport');setWeather(game,'clear');game.travel(plan.dest);
  const originalSpawn=complete(game),p=game.player;
  const setup=fields(game.setup,['wheelbase','track','cgHeight','frontWeight','stiffness','damping','mass','radius']);
  const initialWarps=game.warps,rows=[];let firstRamp,launch,touch,owners=[],firstMissing,oldRefusal;
  for(let n=1;n<=plan.touch+plan.follow;n++){
    const need=[...new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>chunkIndex(p.x+dx,p.z+dz))))].sort((a,b)=>a-b);
    if(!oldRefusal&&need.some(id=>!oldScope.has(id))){oldRefusal=n;firstMissing=need.filter(id=>!oldScope.has(id))}
    const c={throttle:plan.cap===null||p.v<plan.cap?1:0,brake:0,steer:0,handbrake:0,nitro:false};
    const before=p.airborne,previous=game.ground.ramp;game.step(dt,c);
    const owner=chunkIndex(p.x,p.z);if(owners.at(-1)!==owner)owners.push(owner);
    if(game.ground.ramp&&!firstRamp)firstRamp=n;
    if(!before&&p.airborne&&!launch){assert.equal(ramps.indexOf(previous),plan.ramp);launch=n}
    if(before&&!p.airborne&&launch&&!touch){touch=n;assert.equal(game.ground.structure?.serial??null,plan.landingStructure);assert.equal(game.ground.ramp?ramps.indexOf(game.ground.ramp):null,plan.landingRamp)}
    assert(!p.ridge&&!p.prototype&&!p.loose&&!p.reverse&&p.kerbLift===0&&game.hits===0&&game.streets.total===0&&game.trafficFlow.destroyed===0&&game.warps===initialWarps,'authentic clean source scope '+plan.name+' '+n)
    if(touch&&n>touch)assert(!p.airborne,'unexpected second jump/bounce within follow-up');
    rows.push({command:c,after:complete(game),owner,halo:need});
  }
  assert.equal(firstRamp,plan.firstRamp);assert.equal(launch,plan.launch);assert.equal(touch,plan.touch);
  assert(oldRefusal&&firstMissing.length);
  const i=new Instrumented(668,31,'sport');setWeather(i,'clear');i.travel(plan.dest);assert.deepEqual(complete(i),originalSpawn);let tick=0,frames={};
  setIsolatedFlightTrace((tag,g,prior,next,d)=>{
    assert.equal(g,i);assert.equal(d,dt);
    const s={state:snapshot(g),prior:support(prior),next:support(next),surfaceLaunch:bits(g.surface.launch??0),time:bits(g.time)};
    assert(!frames[tag],tag);frames[tag]=s;
  });
  for(const row of rows){
    tick++;frames={};i.step(dt,row.command);assert.deepEqual(complete(i),row.after,'instrumented source changes post-step '+tick);
    assert.deepEqual(Object.keys(frames),['before','beforeWalls','afterFlight']);
    row.flight=frames;
    // Ensure walls/rampWalls do not add a hidden physical effect to the
    // selected pure flight channels in these actual source approaches.
    for(const k of ['x','z','altitude','mx','mz','airV','grade','bank','airPitch','flight','rollRate','pitchRate','tumbleRoll','tumblePitch','landAt','landings']){
      assert.equal(frames.beforeWalls.state.p[k],frames.afterFlight.state.p[k],plan.name+' wall effect '+tick+' '+k);
    }
    assert.equal(frames.beforeWalls.state.airborne,frames.afterFlight.state.airborne);
  }
  setIsolatedFlightTrace(null);
  const record={sourceRevision:revision,sourceTree:tree,seed:668,variant:31,preset:'sport',weather:'clear',step:bits(dt),plan,spawn:originalSpawn,setup,
    owners,oldRefusal,firstMissing,rows};
  const b=Buffer.from(JSON.stringify(record)+'\n');fs.writeFileSync(here+'/'+plan.name+'.json',b);
  const at=n=>rows[n-1].after.state,read=(a,key)=>{dv.setBigUint64(0,BigInt('0x'+a.p[key]),false);return dv.getFloat64(0,false)};
  const take=at(launch),land=at(touch);
  const summary={name:plan.name,ticks:rows.length,owners,oldRefusal,firstMissing,firstRamp,launch,touch,follow:plan.follow,launchName:take.launch,
    takeoff:[read(take,'x'),read(take,'z'),read(take,'altitude'),read(take,'airV'),read(take,'v')],touchdown:[read(land,'x'),read(land,'z'),read(land,'altitude'),read(land,'v'),read(land,'flight'),read(land,'flightLength')],landingStructure:plan.landingStructure,landingRamp:plan.landingRamp,sha256:sha(b),bytes:b.length};
  console.log(JSON.stringify(summary));return summary;
}
const summaries=plans.map(run);
const receipt={revision,tree,jsFiles:tracked.size,jsGraphSHA,files,oldArchiveSHA:sha(fs.readFileSync(oldFile)),responseBits:[5.6,25,19,14].map(r=>bits(response(r)(dt))),dt:bits(dt),summaries};
fs.writeFileSync(here+'/receipt.json',JSON.stringify(receipt,null,2)+'\n');
