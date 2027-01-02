#!/usr/bin/env node
// Original source only: actual stepPass target replay and paired no-ghost race.
// node generate-grouped.mjs EXACT_SOURCE_REPO EXACT_ORIGINAL_GHOST_TAPE FRESH_OUTPUT
import assert from 'node:assert/strict';import {readFile,mkdir,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';import {execFileSync} from 'node:child_process';
const [repo,source,dir]=process.argv.slice(2).map(p=>resolve(p));assert(repo&&source&&dir);
const REV='2bb35b1ea71b80acae63d5effbf8e616adc08274',TREE='bdbde5d7dbbece7035d350a02891de8e59e17daf';
const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim();assert.equal(git('rev-parse',REV+':src'),TREE);git('diff','--quiet',REV,'--','src');assert.equal(git('ls-files','--others','--exclude-standard','--','src'),'');
assert.equal(process.version,'v24.24.0');
const H=(b)=>createHash('sha256').update(b).digest('hex'),raw=await readFile(source,'utf8');assert.equal(H(raw),'22315cda1327a05e15bf0b76219390b6a4e7d3f68705a16015d4e0bbe36ba782');
const load=f=>import(pathToFileURL(join(repo,'src',f)).href);
const [{Drift},{startPass,activatePass,passCommand,stepPass,encodePass,passCheck,formatTime,decodePass},{selectPass},{stepSeconds,ruleset}]=await Promise.all([load('drift.js'),load('touge-run.js'),load('touge-track.js'),load('physics/version.js')]);assert.equal(stepSeconds,1/120);
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const cases=[{id:'orchard-grouped-penalty',cap:26,pulse:96,expectedRaw:11418,expectedHits:1,expectedGroups:'f118daa1bd7edfb7b5020585ad093274324e553bf283a3bd31fcffd653dd599b',expectedConsumed:'4238bb8a0ee1ffcbf8f6eee6503d18b7ecc9083d289dd44f951fed3b3459281d',expectedTape:'f2a4ec8dcf0440e342262c9494848d40daff5b84efde072046dc81fc5d9a4364'},
{id:'orchard-grouped-corrected-pb',cap:27.2,pulse:0,expectedRaw:11013,expectedHits:0,expectedGroups:'2eea9ece7945daff489880279bf9f6bd9313b7246a10b801a98652636ed915c4',expectedConsumed:'dc5aa4e32ca2e9c4e62962d041a7279259907ae26438731748025ca6423e19ee',expectedTape:'5e408c7b747fca10909ea5ddcbef21383e3cb2f71e57f2582cb6251eef0e1abc'}];
await mkdir(dir,{recursive:false});const summary={sourceRevision:REV,sourceTree:TREE,ruleset,sourceTargetSHA256:H(raw),targetRaw:10951,targetHits:1,targetCorrected:11191,cases:[]};
for(const cse of cases) {
 const {id,cap,pulse,expectedRaw,expectedHits,expectedGroups,expectedConsumed,expectedTape}=cse;
 selectPass(5);const check=passCheck(raw,1,5);assert.equal(check.flush(),11191);const g=new Drift(668,31),twin=new Drift(668,31);assert(startPass(g,'attack',1,{},check.replay));assert(startPass(twin,'attack',1));
 const rows=[];let acc=0,ps=null,firstHit=null,n=0,air=0,minX=0,maxX=0,firstTail=null,freeze=null,maxSlip=0;const digest=createHash('sha256');
 for(const throttle of [0,.01]){const raw={steer:0,throttle,brake:1,handbrake:0,nitro:false};assert(!activatePass(g,raw)&&!activatePass(twin,raw));assert.equal(g.pass.ticks,0)}
 while(!g.pass.finished){
  const p=g.player,s=p.s,v=Math.max(9,p.v),q=g.course,c=q.curvature(s+5),ahead=Math.max(Math.abs(c),Math.abs(q.curvature(s+15)),Math.abs(q.curvature(s+30))),rate=(c*v*v-1.6*p.x-2.85*p.vx)/v,angle=rate*(g.setup.wheelbase/v+.067)+.115*(rate-p.dynamics.yawRate)-.16*p.slip,rack=g.setup.lock*.86*(1-.91*v*v/(135+v*v)),target=Math.min(cap,Math.sqrt(7.5/Math.max(.010,ahead))),u=s<87?0:clamp(angle/rack,-1,1);
  acc+=u;let steer=acc>.5?1:acc<-.5?-1:0;acc-=steer;if(pulse){if(ps===null&&s>=1940)ps=n;if(ps!==null&&n<ps+pulse){steer=-1;acc=0}}
  const cmd={steer,throttle:clamp(.12+.4*(target-p.v),0,1),brake:clamp(.3*(p.v-target-.5),0,.65),handbrake:0,nitro:false};
  const packed=[127+steer*127,Math.round(cmd.throttle*255),Math.round(cmd.brake*255),0,0]; rows.push(...packed);
  // Same actual Arrows pressure: physical view y in [60,120], not an analog steering injection.
  const decodePressure=b=>Math.max(0,Math.min(1,1+((120+60*(b/255-1))-120)/60));
  const fromTouch={steer,throttle:decodePressure(packed[1]),brake:decodePressure(packed[2]),handbrake:0,nitro:false};assert.equal(Math.round(fromTouch.throttle*255),packed[1]);assert.equal(Math.round(fromTouch.brake*255),packed[2]);
  assert(activatePass(g,fromTouch)&&activatePass(twin,fromTouch));
  for(let i=0;i<4&&!g.pass.finished;i++){
   const c={...passCommand(g,{...fromTouch})},c2={...passCommand(twin,{...fromTouch})};assert.deepEqual(c,c2);g.step(stepSeconds,c);stepPass(g);twin.step(stepSeconds,c2);stepPass(twin);n++;
   assert(n<=43200&&!g.pass.invalid);assert.deepEqual(g.player,twin.player);assert.deepEqual(g.judge,twin.judge);for(const k of ['hits','score','bestChain','chain','multiplier','time','cooldown'])assert.deepEqual(g[k],twin[k]);assert.deepEqual([g.pass.ticks,g.pass.finished,g.pass.invalid],[twin.pass.ticks,twin.pass.finished,twin.pass.invalid]);
   if(n===10951)freeze=JSON.stringify(g.ghost.remote);
   if(n>10951){assert.equal(JSON.stringify(g.ghost.remote),freeze);if(firstTail===null)firstTail=n;}
   if(n===11191)assert.equal(JSON.stringify(g.ghost.remote),freeze);
   assert.equal(g.pass.lead,g.player.s-g.ghost.remote.s);
   if(g.hits&&firstHit===null)firstHit=n;air+=!!p.airborne;maxSlip=Math.max(maxSlip,Math.abs(p.slip));minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);
   digest.update(Buffer.from(packed));
  }
 }
 const json=encodePass(g,{paint:0,rim:0,stripe:false}),bytes=Buffer.from(JSON.parse(json).inputs,'base64'),groupBytes=Buffer.from(rows);assert.equal(json,encodePass(twin,{paint:0,rim:0,stripe:false}));assert.equal(digest.digest('hex'),H(bytes));const corrected=passCheck(json,1,5).flush();assert.equal(corrected,n+240*g.hits);
 assert.equal(n,expectedRaw);assert.equal(g.hits,expectedHits);assert.equal(air,0);assert.equal(H(groupBytes),expectedGroups);assert.equal(H(bytes),expectedConsumed);assert.equal(H(json),expectedTape);
 const record={id,cap,pulse,sourceTwinExactTicks:n,groups:rows.length/5,groupBytes:rows.length,groupSHA256:H(groupBytes),tapeSHA256:H(json),consumedBytes:bytes.length,consumedSHA256:H(bytes),FNV:JSON.parse(json).check,tick:n,s:g.player.s,hits:g.hits,firstHit,ps,firstTail,tailTicks:n-10951,score:g.score,bestChain:g.bestChain,corrected,rawTime:formatTime(n),correctedTime:formatTime(corrected),air,maxSlip,minX,maxX,finish:g.pass.finished,invalid:g.pass.invalid,finalGroup:rows.slice(-5),finalCommits:n%4||4,beatByCorrected:corrected<11191,beatByRaw:n<10951};
 summary.cases.push(record);
 await writeFile(join(dir,id+'.bin'),groupBytes,{flag:'wx'});
 await writeFile(join(dir,id+'.attack.json'),json,{flag:'wx'});
 console.log(JSON.stringify(record));
}
const checks=[];for(let i=0;i<=5;i++)checks.push({index:i,format:!!decodePass(raw,1,i),qualified:passCheck(raw,1,i).flush()});const reverse=passCheck(raw,-1,5).flush();assert(checks.every((r,i)=>r.format&&r.qualified===(i===5?11191:null)));assert.equal(reverse,null);summary.crossRoute=checks;summary.reverse=reverse;
await writeFile(join(dir,'MANIFEST.json'),JSON.stringify(summary)+'\n',{flag:'wx'});
