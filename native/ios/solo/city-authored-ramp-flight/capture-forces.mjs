import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';import {execFileSync} from 'node:child_process';import assert from 'node:assert/strict';
const here=path.dirname(fileURLToPath(import.meta.url)),repo=process.argv[2],pinned=process.argv[3],flightDir=process.argv[4];
const receipt=JSON.parse(fs.readFileSync(path.join(flightDir,'receipt.json'))),revision=receipt.revision,tree=receipt.tree;
const sha=b=>createHash('sha256').update(b).digest('hex');
const git=(...args)=>execFileSync('git',['-C',repo,...args],{maxBuffer:40*1024*1024});
assert.equal(git('rev-parse',revision+':src').toString().trim(),tree);
const tracked=new Map(git('ls-tree','-r',revision,'src').toString().trim().split('\n').map(l=>{const [m,n]=l.split('\t');return [n.slice(4),m.split(' ')[2]]}).filter(([n])=>n.endsWith('.js')));
const hash=createHash('sha256');for(const n of [...tracked.keys()].sort()){const b=fs.readFileSync(path.join(pinned,'src',n));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),tracked.get(n));hash.update(n+'\t'+sha(b)+'\n')}
assert.equal(hash.digest('hex'),receipt.jsGraphSHA);
const url=n=>pathToFileURL(path.resolve(pinned,'src',n+'.js')).href;
const {setWeather}=await import(url('conditions')),{ramps}=await import(url('city/atlas'));
const dv=new DataView(new ArrayBuffer(8)),bits=n=>{if(n==null)return null;assert(Number.isFinite(n),String(n));dv.setFloat64(0,n,false);return dv.getBigUint64(0,false).toString(16).padStart(16,'0')};
const numKeys=['x','z','altitude','mx','mz','v','vx','azimuth','s','heading','yaw','slip','airV','airY','airPitch','grade','bank','flight','launchX','launchZ','launchAt','landAt','flightLength','landings','downforce','kerbLift','strut','strutRate','roll','rollRate','pitch','pitchRate','tumbleRoll','tumblePitch','brake','boost','handbrake','roadPulse','roadKick','roadSide','loose','ridge','prototype'];
const dynKeys=['deflection','heaveRate','touchSpeed','airTime','flightAngle','flightRate','bankRate','endRate','wheelImpulse','preLanding','landing','gradeForce','support','frontLoad','rearLoad','transfer','frontWheel','rearWheel','yawRate'];
const fields=(v,ks)=>Object.fromEntries(ks.map(k=>[k,bits(v[k])]));
const localKeys=['v','vx','x','s','yaw','heading','slip'];
const localDynamics=['longitudinal','lateral','frontWheel','rearWheel','yawRate'];
const local=(p,d)=>({...fields(p,localKeys),...fields(d,localDynamics),recovering:!!d.recovering});
const snapshot=(p,d)=>({p:fields(p,numKeys),d:fields(d,dynKeys),airborne:!!p.airborne,reverse:!!p.reverse,launch:p.launch,roadSound:!!p.roadSound});
function complete(game){return {state:snapshot(game.player,game.player.dynamics),ground:{y:bits(game.ground.y),gx:bits(game.ground.gx),gz:bits(game.ground.gz),ramp:game.ground.ramp?ramps.indexOf(game.ground.ramp):null,structure:game.ground.structure?game.ground.structure.serial:null,banked:!!game.ground.banked},time:bits(game.time),hits:game.hits,warps:game.warps,street:game.streets.total,traffic:game.trafficFlow.destroyed}}
function edit(source,a,b){assert.equal(source.split(a).length,2,a);return source.replace(a,b)}
let vehicle=fs.readFileSync(path.join(pinned,'src/physics/vehicle.js'),'utf8');
vehicle=edit(vehicle,'export function stepVehicle(p,dt,command=empty,setup,road=empty) {','let forceTrace=null\nexport function setForceTrace(f){forceTrace=f}\nexport function stepVehicle(p,dt,command=empty,setup,road=empty) {');
vehicle=edit(vehicle,'  const d=p.dynamics\n  const cs=Math.cos(p.yaw), sn=Math.sin(p.yaw)','  const d=p.dynamics\n  forceTrace?.("initial",p,d,road,null)\n  const cs=Math.cos(p.yaw), sn=Math.sin(p.yaw)');
vehicle=edit(vehicle,'  const keep=1-clamp((resistance+bodyScrub)*dt/Math.max(.001,speed),0,1)','  forceTrace?.("force",p,d,road,{burn,body,bodyScrub})\n  const keep=1-clamp((resistance+bodyScrub)*dt/Math.max(.001,speed),0,1)');
vehicle=vehicle.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>"from '"+new URL(p,url('physics/vehicle')).href+"'");
const vehicleURL='data:text/javascript;base64,'+Buffer.from(vehicle).toString('base64');
const {setForceTrace}=await import(vehicleURL);
let drive=fs.readFileSync(path.join(pinned,'src/city/drive.js'),'utf8');
drive=edit(drive,"import {stepVehicle} from '../physics/vehicle.js'","import {stepVehicle} from '"+vehicleURL+"'");
drive=edit(drive,'function motion(game,dt,command,ground){','let motionTrace=null\nexport function setMotionTrace(f){motionTrace=f}\nfunction motion(game,dt,command,ground){');
drive=edit(drive,'  stepVehicle(p,dt,cmd,game.setup,r)\n  if(r.freeFlight){','  stepVehicle(p,dt,cmd,game.setup,r)\n  motionTrace?.("local",p,d,r)\n  if(r.freeFlight){');
drive=edit(drive,'  p.mx=p.v*sn+p.vx*c\n  p.mz=p.vx*sn-p.v*c','  motionTrace?.("wind",p,d,r)\n  p.mx=p.v*sn+p.vx*c\n  p.mz=p.vx*sn-p.v*c');
drive=edit(drive,'  p.z=wrap(z+dz)\n}\n\nfunction flight','  p.z=wrap(z+dz)\n  motionTrace?.("world",p,d,r)\n}\n\nfunction flight');
drive=drive.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>"from '"+new URL(p,url('city/drive')).href+"'");
const {City,setMotionTrace}=await import('data:text/javascript;base64,'+Buffer.from(drive).toString('base64'));
const records=[];let total=0,bodies=0;
for(const summary of receipt.summaries){
 const tapePath=path.join(flightDir,summary.name+'.json'),bytes=fs.readFileSync(tapePath);
 assert.equal(sha(bytes),summary.sha256);const tape=JSON.parse(bytes);
 const game=new City(tape.seed,tape.variant,tape.preset);setWeather(game,tape.weather);game.travel(tape.plan.dest);
 assert.deepEqual(complete(game),tape.spawn);
 assert(game.setup.drag===Number(game.setup.drag));
 const rows=[];let trace={};
 setForceTrace((tag,p,d,road,data)=>{
   assert(!trace[tag],tag);
   if(tag==='initial')trace[tag]={frame:local(p,d),suspension:snapshot(p,d)};
   else{
     trace[tag]={...fields(d,['ax','ay','gradeForce','frontLoad','rearLoad','yawRate','frontWheel','rearWheel']),
      ...fields(p,['boost','brake','handbrake','tumbleRoll','tumblePitch']),curvature:bits(road.curvature||0),crossSlope:bits(road.crossSlope||0),
      impact:bits(p.impact||0),railGap:bits(p.railGap),airborne:!!p.airborne,modernDeflection:d.deflection!=null,bodyContact:!!data.body,
      bodyScrub:bits(data.bodyScrub),prototype:!!p.prototype,burn:bits(data.burn||0),bankRate:bits(d.bankRate),flightRate:bits(d.flightRate),
      endRate:bits(d.endRate),wheelImpulse:bits(d.wheelImpulse),citySport:!!road.citySport,
      streetClutch:!!road.streetClutch,free:!!road.free,driverSport:!!road.driverSport,suspension:snapshot(p,d)};
   }
 });
 setMotionTrace((tag,p,d,r)=>{assert(!trace[tag],tag);trace[tag]=tag==='local'?local(p,d):tag==='wind'?{yawRate:bits(d.yawRate),bankRate:bits(d.bankRate),slip:bits(p.slip),v:bits(p.v),freeFlight:!!r.freeFlight}:snapshot(p,d)});
 // Through first touchdown; existing source follow-up is separately qualified
 // by vertical witness; ground bodyContact after a return is not waived.
 for(const row of tape.rows.slice(0,tape.plan.touch)){
   trace={};game.step(1/120,row.command);
   assert.deepEqual(complete(game),row.after,'instrumented source changed actual trajectory');
   assert.deepEqual(Object.keys(trace),['initial','force','local','wind','world']);
   assert.deepEqual(trace.world,row.flight.before.state,'actual pre-flight world source mismatch');
   if(trace.force.bodyContact)bodies++;
   assert(!trace.force.bodyContact&&trace.force.bodyScrub==='0000000000000000'&&!trace.force.prototype&&trace.force.free,'unqualified actual source motion path');
   rows.push(trace);total++;
 }
 setForceTrace(null);setMotionTrace(null);
 const o={name:summary.name,sourceTapeSHA256:summary.sha256,setup:{mass:bits(game.setup.mass),drag:bits(game.setup.drag)},rows};
 const b=Buffer.from(JSON.stringify(o)+'\n');fs.writeFileSync(here+'/'+summary.name+'-force.json',b);
 records.push({name:summary.name,ticks:rows.length,sha256:sha(b),bytes:b.length});
}
const out={revision,tree,jsGraphSHA:receipt.jsGraphSHA,sourceReceiptSHA256:sha(fs.readFileSync(path.join(flightDir,'receipt.json'))),total,bodies,records};
fs.writeFileSync(here+'/force-receipt.json',JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify(out));
