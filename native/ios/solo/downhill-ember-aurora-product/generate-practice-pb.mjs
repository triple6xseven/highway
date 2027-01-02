#!/usr/bin/env node
// Independent original JS PassRun, new route6/7 first-lap practice PB; no native outputs used.
// node generate-practice-pb.mjs PINNED_REPO EXTRACTED_ORIGINAL OLD_PB_FIXTURE FRESH_OUTPUT
import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {readFile,mkdir,writeFile} from 'node:fs/promises';import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';import {execFileSync} from 'node:child_process';
const [repo,original,oldFile,out]=process.argv.slice(2).map(p=>resolve(p));assert(repo&&original&&oldFile&&out);
const REV='2bb35b1ea71b80acae63d5effbf8e616adc08274',TREE='bdbde5d7dbbece7035d350a02891de8e59e17daf';
const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim();assert.equal(git('rev-parse',REV+':src'),TREE);git('diff','--quiet',REV,'--','src');assert.equal(git('ls-files','--others','--exclude-standard','--','src'),'');assert.equal(process.version,'v24.24.0');
const H=x=>createHash('sha256').update(x).digest('hex'),load=f=>import(pathToFileURL(join(original,'src',f)).href);
const [{Drift},{startPass,activatePass,passCommand,stepPass},{setWeather},{ruleset,stepSeconds},{tougeCourse},{PassRun},{passStorageKey,mountainRoute},{passTable,validFinish,recordFinish,emptyTable},{readLocalPassBoard}]=await Promise.all([load('drift.js'),load('touge-run.js'),load('conditions.js'),load('physics/version.js'),load('touge-track.js'),load('pass-run.js'),load('mountain-contract.js'),load('pass-standings.js'),load('local-pass-board.js')]);
const pins={};for(const n of ['pass-run.js','touge-run.js','drift.js','pass-slide.js'])pins[n]=H(await readFile(join(original,'src',n)));
assert.deepEqual(pins,{"pass-run.js":"b9719d661dcf8937e674ce2a102e23b728d589f364de073988f19df547fe1b33","touge-run.js":"b354047751f5720fe8521768d7ca4e62ece3d15608709fc611ba107b3e74cf64","drift.js":"61f9e279d6ec599dec9c2d7e83c7eaff0a131966ee2fa28e483ce7c217a52523","pass-slide.js":"440659257c7bb2fd3e5adb0bf41d0121d8c655c61475f4ad7ff58a67a809b97e"});
assert.equal(stepSeconds,1/120);const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
function game(index){const g=new Drift(668,31);assert(startPass(g,'practice',1,{index,preset:'sport'}));setWeather(g,'clear');assert.equal(g.course.index,index);assert.equal(g.surface.practice,true);return g;}
function command(g,tick,kind){const p=g.player,s=p.s,v=Math.max(9,p.v),q=g.course,c=q.curvature(s+5),ahead=Math.max(Math.abs(c),Math.abs(q.curvature(s+15)),Math.abs(q.curvature(s+30)));const rate=(c*v*v-1.6*p.x-2.85*p.vx)/v,angle=rate*(g.setup.wheelbase/v+.067)+.115*(rate-p.dynamics.yawRate)-.16*p.slip,rack=g.setup.lock*.86*(1-.91*v*v/(135+v*v));const target=Math.min(28,Math.sqrt(7.5/Math.max(.010,ahead)));let steer=s<87?0:clamp(angle/rack,-1,1),throttle=clamp(.12+.4*(target-p.v),0,1),brake=clamp(.3*(p.v-target-.5),0,.65),handbrake=0;if(kind==='drift'&&s>180&&s<2200&&tick%450<62&&Math.abs(p.x)<2.2&&p.v>14){steer=clamp(steer+Math.sign(c||1)*.8,-1,1);handbrake=.85;throttle=.8;brake=0}return {steer,throttle,brake,handbrake,nitro:false};}
function probe(index,kind){const g=game(index),twin=game(index);let result=null,other=null,events=0,others=0;const run=new PassRun(r=>{events++;if(!result)result={...r}}),run2=new PassRun(r=>{others++;if(!other)other={...r}});run.bind(g,index);run2.bind(twin,index);
 const commands=[],checks=[];let maxSlip=0,air=0,pulseStart=null,firstHit=null;
 for(let tick=1;tick<=22000&&!result;tick++){
  const cmd=command(g,tick,kind);if(kind==='rail'){if(pulseStart===null&&g.player.s>=1940)pulseStart=tick;if(pulseStart!==null&&tick<pulseStart+(index===6?80:100))cmd.steer=index===6?1:-1}
  assert(activatePass(g,cmd)&&activatePass(twin,cmd));g.step(stepSeconds,passCommand(g,{...cmd}));run.tick(g);stepPass(g);twin.step(stepSeconds,passCommand(twin,{...cmd}));run2.tick(twin);stepPass(twin);commands.push(cmd);
  maxSlip=Math.max(maxSlip,Math.abs(g.player.slip));air+=!!g.player.airborne;if(g.hits&&firstHit===null)firstHit=tick;assert.deepEqual(g.player,twin.player);assert.deepEqual(result,other);
  if(tick%37===0&&!result){const e={tick,elapsed:run.elapsed,score:run.score,slide:run.slideState,links:run.links,multiplier:run.multiplier,valid:run.valid};assert.deepEqual(e,{tick,elapsed:run2.elapsed,score:run2.score,slide:run2.slideState,links:run2.links,multiplier:run2.multiplier,valid:run2.valid});checks.push(e);}
 }
 assert(result&&result.valid);assert.equal(events,1);assert.equal(others,1);assert.equal(air,0);
 const data={index,kind,commands,checks,receipt:result,finalStation:g.player.s,hits:g.hits,maxSlip};
 return {data,details:{kind,index,ticks:commands.length,receipt:result,station:g.player.s,hits:g.hits,air,maxSlip,checkRows:checks.length,firstHit,pulseStart,caseSHA256:H(Buffer.from(JSON.stringify(data)+'\n')),commandsSHA256:H(Buffer.from(JSON.stringify(commands)+'\n'))}};
}
const all=[6,7].flatMap(index=>['clean','drift','rail'].map(kind=>probe(index,kind))),cases=all.map(x=>x.data),details=all.map(x=>x.details);
// Freeze source-side expected categories and original record contents before native code runs.
const oldRaw=await readFile(oldFile),old=JSON.parse(oldRaw);assert.equal(H(oldRaw),"4fa37d8d8c4aeb4beef87d53a30d429e45bee8b39269622d0f5657af540deb7c");assert.equal(old.sourceTree,TREE);assert.equal(old.sourceRevision,REV);assert.equal(old.cases.length,10);
const memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},table=passTable(1),div='standard';
for(const c of old.cases){const r=c.receipt,key=passStorageKey(table,'all',div,r.index),prev=readLocalPassBoard(table,div,r.index,false,storage),row=validFinish({...r,name:'Driver'},div);assert(row);storage.setItem(key,JSON.stringify(recordFinish(prev,row,32)));}
const oldKeys=Object.fromEntries(memory);assert.equal(Object.keys(oldKeys).length,6);
const changes=[];
for(const c of cases){const key=passStorageKey(table,'all',div,c.index),prev=readLocalPassBoard(table,div,c.index,false,storage),row=validFinish({...c.receipt,name:'Driver'},div);assert(row);const next=recordFinish(prev,row,32),changed=['time','drift'].filter(k=>next[k]!==prev[k]);if(next!==prev)storage.setItem(key,JSON.stringify(next));changes.push({index:c.index,kind:c.kind,changed,bestTime:next.time[0]?.time??null,bestDrift:next.drift[0]?.drift??null});for(const [k,v]of Object.entries(oldKeys))assert.equal(storage.getItem(k),v);}
assert.notEqual(passStorageKey(table,'all',div,6),passStorageKey(table,'all',div,7));
const oracle={schema:1,sourceRevision:REV,sourceTree:TREE,ruleset,pins,priorSourceSHA256:H(oldRaw),cases,changes};
await mkdir(out,{recursive:false});for(const [n,data] of [['practice-pb.json',oracle],['manifest.json',{sourceRevision:REV,sourceTree:TREE,details,changes,oldKeys:Object.keys(oldKeys)}]]){const b=Buffer.from(JSON.stringify(data)+'\n');await writeFile(join(out,n),b,{flag:'wx'});console.log(n,H(b),b.length)}
console.log(JSON.stringify({details,changes,oldKeys:Object.keys(oldKeys)}));
