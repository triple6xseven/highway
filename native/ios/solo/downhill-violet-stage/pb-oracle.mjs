// Actual original practice PB controller and Drift physics, not native output.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const [source,output]=process.argv.slice(2).map(p=>resolve(p));
const raw=await readFile(join(source,'source-receipt.json'));assert.equal(createHash('sha256').update(raw).digest('hex'),'ab07ca285386c7eef14e2c846ec228fd14ebbe7177cd20f17187693c0fc007a3');
const receipt=JSON.parse(raw);assert.equal(receipt.sourceRevision,'2bb35b1ea71b80acae63d5effbf8e616adc08274');assert.equal(receipt.sourceTree,'bdbde5d7dbbece7035d350a02891de8e59e17daf');
const load=f=>import(pathToFileURL(join(source,'source','src',f)).href);
const [{Drift},{startPass,activatePass,passCommand,stepPass},{setWeather},{ruleset,stepSeconds},{tougeCourse},{PassRun}]=await Promise.all([load('drift.js'),load('touge-run.js'),load('conditions.js'),load('physics/version.js'),load('touge-track.js'),load('pass-run.js')]);
const pins={};for(const n of ['pass-run.js','touge-run.js','drift.js','pass-slide.js'])pins[n]=createHash('sha256').update(await readFile(join(source,'source','src',n))).digest('hex');
assert.deepEqual(pins,{"pass-run.js":"b9719d661dcf8937e674ce2a102e23b728d589f364de073988f19df547fe1b33","touge-run.js":"b354047751f5720fe8521768d7ca4e62ece3d15608709fc611ba107b3e74cf64","drift.js":"61f9e279d6ec599dec9c2d7e83c7eaff0a131966ee2fa28e483ce7c217a52523","pass-slide.js":"440659257c7bb2fd3e5adb0bf41d0121d8c655c61475f4ad7ff58a67a809b97e"});
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
function probe(index,kind){const g=new Drift(668,31);assert(startPass(g,'practice',1,{index,preset:'sport'}));setWeather(g,'clear');const course=tougeCourse(1,index);let result=null;const run=new PassRun(r=>{if(!result)result={...r}});run.bind(g,index);
 const commands=[],checks=[];let maxSlip=0;
 for(let tick=1;tick<=22000&&!result;tick++){
  const p=g.player,s=p.s,v=Math.max(9,p.v),c=course.curvature(s+5),ahead=Math.max(Math.abs(c),Math.abs(course.curvature(s+15)),Math.abs(course.curvature(s+30)));const rate=(c*v*v-1.6*p.x-2.85*p.vx)/v,angle=rate*(g.setup.wheelbase/v+.067)+.115*(rate-p.dynamics.yawRate)-.16*p.slip,rack=g.setup.lock*.86*(1-.91*v*v/(135+v*v));const target=Math.min(28,Math.sqrt(7.5/Math.max(.010,ahead)));
  let steer=s<87?0:clamp(angle/rack,-1,1),throttle=clamp(.12+.4*(target-p.v),0,1),brake=clamp(.3*(p.v-target-.5),0,.65),handbrake=0;
  // Deliberate brief original handbrake perturbations, still actual controls.
  if(kind==='drift' && s>180 && s<2200 && tick%450<62 && Math.abs(p.x)<2.2 && p.v>14){steer=clamp(steer+Math.sign(c||1)*.8,-1,1);handbrake=.85;throttle=.8;brake=0}
  const cmd={steer,throttle,brake,handbrake,nitro:false};assert(activatePass(g,cmd));g.step(stepSeconds,passCommand(g,cmd));run.tick(g);stepPass(g);commands.push(cmd);maxSlip=Math.max(maxSlip,Math.abs(g.player.slip));
  if(tick%37===0&&!result)checks.push({tick,elapsed:run.elapsed,score:run.score,slide:run.slideState,links:run.links,multiplier:run.multiplier,valid:run.valid});
 }
 assert(result,`original route ${index} ${kind} did not finish station ${g.player.s}`);assert(result.valid);return {index,kind,commands,checks,receipt:result,finalStation:g.player.s,hits:g.hits,maxSlip};
}
const cases=[];for(const i of [0,1,2,3]){const data=probe(i,'clean');cases.push(data);console.log('ORIGINAL_PRACTICE_PB',i,data.commands.length,data.receipt.time,data.receipt.drift,data.hits,data.maxSlip)}
const extra=probe(3,'drift');cases.push(extra);console.log('ORIGINAL_PRACTICE_PB_DRIFT',extra.commands.length,extra.receipt.time,extra.receipt.drift,extra.hits,extra.maxSlip);
for(const kind of ['clean','drift']){const data=probe(4,kind);cases.push(data);console.log('ORIGINAL_VIOLET_PB',kind,data.commands.length,data.receipt.time,data.receipt.drift,data.hits,data.maxSlip)}
const result={schema:1,sourceRevision:receipt.sourceRevision,sourceTree:receipt.sourceTree,ruleset,pins,cases};const bytes=Buffer.from(JSON.stringify(result)+'\n');await writeFile(output,bytes,{flag:'wx'});console.log('ORIGINAL_NATIVE_PB_ORACLE_PASS',createHash('sha256').update(bytes).digest('hex'));
