#!/usr/bin/env node
// Original source only: actual stepPass target replay and paired no-ghost race.
// node generate-grouped.mjs EXACT_SOURCE_REPO ORIGINAL_SOURCE_ARCHIVE EMBER_TARGET AURORA_TARGET FRESH_OUTPUT
import assert from 'node:assert/strict';import {readFile,mkdir,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';import {execFileSync} from 'node:child_process';
const [repo,original,emberTarget,auroraTarget,dir]=process.argv.slice(2).map(p=>resolve(p));assert(repo&&original&&emberTarget&&auroraTarget&&dir);
const REV='2bb35b1ea71b80acae63d5effbf8e616adc08274',TREE='bdbde5d7dbbece7035d350a02891de8e59e17daf';
const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim();assert.equal(git('rev-parse',REV+':src'),TREE);git('diff','--quiet',REV,'--','src');assert.equal(git('ls-files','--others','--exclude-standard','--','src'),'');
assert.equal(process.version,'v24.24.0');
const H=(b)=>createHash('sha256').update(b).digest('hex');
const load=f=>import(pathToFileURL(join(original,'src',f)).href);
const [{Drift},{startPass,activatePass,passCommand,stepPass,encodePass,passCheck,formatTime,decodePass},{selectPass},{stepSeconds,ruleset}]=await Promise.all([load('drift.js'),load('touge-run.js'),load('touge-track.js'),load('physics/version.js')]);assert.equal(stepSeconds,1/120);
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const sets=[{name:'ember',index:6,target:emberTarget,targetSHA:'6b20a20f690384ec21524a65c216482816edd1ded780f5ea5ca19e979d9fa858',targetRaw:12041,targetHits:1,targetCorrected:12281,pulseDir:1,pulse:80},
{name:'aurora',index:7,target:auroraTarget,targetSHA:'c182312de828381dbe77f5192091bade3da8ed147a74d1ce3f670d50734c6062',targetRaw:12348,targetHits:2,targetCorrected:12828,pulseDir:-1,pulse:100}];
await mkdir(dir,{recursive:false});const summary={sourceRevision:REV,sourceTree:TREE,ruleset,sourceOnly:true,routes:[]};
for(const r of sets){
 const raw=await readFile(r.target,'utf8');assert.equal(H(raw),r.targetSHA);const cases=[{id:r.name+'-grouped-paced',cap:26,pulse:0},{id:r.name+(r.index===6?'-grouped-contact':'-grouped-fast'),cap:27.2,pulse:r.index===6?r.pulse:0}];
 const route={index:r.index,name:r.name,sourceTargetSHA256:H(raw),targetRaw:r.targetRaw,targetHits:r.targetHits,targetCorrected:r.targetCorrected,cases:[]};
 for(const cse of cases){
 const {id,cap,pulse}=cse;selectPass(r.index);const check=passCheck(raw,1,r.index);assert.equal(check.flush(),r.targetCorrected);const g=new Drift(668,31),twin=new Drift(668,31);assert(startPass(g,'attack',1,{},check.replay));assert(startPass(twin,'attack',1));
 const rows=[];let acc=0,ps=null,firstHit=null,n=0,air=0,minX=0,maxX=0,firstTail=null,freeze=null,maxSlip=0;let visible=[],seamBefore=null,seamAfter=null;const digest=createHash('sha256');
 for(const throttle of [0,.01]){const raw={steer:0,throttle,brake:1,handbrake:0,nitro:false};assert(!activatePass(g,raw)&&!activatePass(twin,raw));assert.equal(g.pass.ticks,0)}
 while(!g.pass.finished){
  const p=g.player,s=p.s,v=Math.max(9,p.v),q=g.course,c=q.curvature(s+5),ahead=Math.max(Math.abs(c),Math.abs(q.curvature(s+15)),Math.abs(q.curvature(s+30))),rate=(c*v*v-1.6*p.x-2.85*p.vx)/v,angle=rate*(g.setup.wheelbase/v+.067)+.115*(rate-p.dynamics.yawRate)-.16*p.slip,rack=g.setup.lock*.86*(1-.91*v*v/(135+v*v)),target=Math.min(cap,Math.sqrt(7.5/Math.max(.010,ahead))),u=s<87?0:clamp(angle/rack,-1,1);
  acc+=u;let steer=acc>.5?1:acc<-.5?-1:0;acc-=steer;if(pulse){if(ps===null&&s>=1940)ps=n;if(ps!==null&&n<ps+pulse){steer=r.pulseDir;acc=0}}
  const cmd={steer,throttle:clamp(.12+.4*(target-p.v),0,1),brake:clamp(.3*(p.v-target-.5),0,.65),handbrake:0,nitro:false};const packed=[127+steer*127,Math.round(cmd.throttle*255),Math.round(cmd.brake*255),0,0];rows.push(...packed);
  const decodePressure=b=>Math.max(0,Math.min(1,1+((120+60*(b/255-1))-120)/60));const fromTouch={steer,throttle:decodePressure(packed[1]),brake:decodePressure(packed[2]),handbrake:0,nitro:false};assert.equal(Math.round(fromTouch.throttle*255),packed[1]);assert.equal(Math.round(fromTouch.brake*255),packed[2]);assert(activatePass(g,fromTouch)&&activatePass(twin,fromTouch));
  for(let i=0;i<4&&!g.pass.finished;i++){
   const c={...passCommand(g,{...fromTouch})},c2={...passCommand(twin,{...fromTouch})};assert.deepEqual(c,c2);g.step(stepSeconds,c);stepPass(g);twin.step(stepSeconds,c2);stepPass(twin);n++;
   assert(n<=43200&&!g.pass.invalid);assert.deepEqual(g.player,twin.player);assert.deepEqual(g.judge,twin.judge);for(const k of ['hits','score','bestChain','chain','multiplier','time','cooldown'])assert.deepEqual(g[k],twin[k]);assert.deepEqual([g.pass.ticks,g.pass.finished,g.pass.invalid],[twin.pass.ticks,twin.pass.finished,twin.pass.invalid]);
   if(n===r.targetRaw)freeze=JSON.stringify(g.ghost.remote);if(n>r.targetRaw){assert.equal(JSON.stringify(g.ghost.remote),freeze);if(firstTail===null)firstTail=n;}if(n===r.targetCorrected)assert.equal(JSON.stringify(g.ghost.remote),freeze);
   assert.equal(g.pass.lead,g.player.s-g.ghost.remote.s);if(g.hits&&firstHit===null)firstHit=n;air+=!!g.player.airborne;maxSlip=Math.max(maxSlip,Math.abs(g.player.slip));minX=Math.min(minX,g.player.x);maxX=Math.max(maxX,g.player.x);digest.update(Buffer.from(packed));
  }
  const ghostStation=g.ghost.remote.s,playerStation=g.player.s,gap=ghostStation-playerStation;
  if(n%120===0&&gap>6&&gap<38&&playerStation>100&&!g.pass.finished)visible.push({tick:n,playerStation,ghostStation,gap});
  if(n<=r.targetRaw&&playerStation<2400&&ghostStation<2400&&r.targetRaw-n<=4)seamBefore={tick:n,playerStation,ghostStation,gap};
  if(n>=r.targetRaw&&playerStation<2400&&ghostStation>=2400&&seamAfter===null)seamAfter={tick:n,playerStation,ghostStation,gap};
 }
 const json=encodePass(g,{paint:0,rim:0,stripe:false}),bytes=Buffer.from(JSON.parse(json).inputs,'base64'),groupBytes=Buffer.from(rows);assert.equal(json,encodePass(twin,{paint:0,rim:0,stripe:false}));assert.equal(digest.digest('hex'),H(bytes));const corrected=passCheck(json,1,r.index).flush();assert.equal(corrected,n+240*g.hits);assert.equal(air,0);
 const record={id,cap,pulse,sourceTwinExactTicks:n,groups:rows.length/5,groupBytes:rows.length,groupSHA256:H(groupBytes),tapeSHA256:H(json),consumedBytes:bytes.length,consumedSHA256:H(bytes),FNV:JSON.parse(json).check,tick:n,s:g.player.s,hits:g.hits,firstHit,ps,firstTail,tailTicks:Math.max(0,n-r.targetRaw),score:g.score,bestChain:g.bestChain,corrected,rawTime:formatTime(n),correctedTime:formatTime(corrected),air,maxSlip,minX,maxX,finish:g.pass.finished,invalid:g.pass.invalid,finalGroup:rows.slice(-5),finalCommits:n%4||4,beatByCorrected:corrected<r.targetCorrected,beatByRaw:n<r.targetRaw,visible,seamBefore,seamAfter};
 if(id!=='aurora-grouped-fast')assert(visible.length>0,`${id} no original visible candidate`);route.cases.push(record);await writeFile(join(dir,id+'.bin'),groupBytes,{flag:'wx'});await writeFile(join(dir,id+'.attack.json'),json,{flag:'wx'});console.log(JSON.stringify({...record,visibleCount:visible.length,visible:visible.slice(0,3)}));
 }
 const checks=[];for(let i=0;i<=7;i++)checks.push({index:i,format:!!decodePass(raw,1,i),qualified:passCheck(raw,1,i).flush()});const reverse=passCheck(raw,-1,r.index).flush();assert(checks.every(z=>z.format&&z.qualified===(z.index===r.index?r.targetCorrected:null)));assert.equal(reverse,null);route.crossRoute=checks;route.reverse=reverse;summary.routes.push(route);
}
const manifest=JSON.stringify(summary)+'\n';await writeFile(join(dir,'MANIFEST.json'),manifest,{flag:'wx'});console.log('EIGHT_ROUTE_SOURCE_DIGITAL_PAIR_PASS',H(manifest));
