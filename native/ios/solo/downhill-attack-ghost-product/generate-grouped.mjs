#!/usr/bin/env node
// Original actual wheel/Arrows-representable 4-tick sample-and-hold source witness.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
const [repo,fixtures,out]=process.argv.slice(2).map(resolvePath=>resolve(resolvePath));
const H=b=>createHash('sha256').update(b).digest('hex');
const REV='2bb35b1ea71b80acae63d5effbf8e616adc08274',TREE='bdbde5d7dbbece7035d350a02891de8e59e17daf';
const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim();
assert.equal(git('rev-parse',REV+':src'),TREE);git('diff','--quiet',REV,'--','src');assert.equal(git('ls-files','--others','--exclude-standard','--','src'),'');
const load=f=>import(pathToFileURL(join(repo,'src',f)).href);
const [{Drift},{startPass,activatePass,passCommand,stepPass,encodePass,passCheck},{selectPass},{stepSeconds}]=await Promise.all([load('drift.js'),load('touge-run.js'),load('touge-track.js'),load('physics/version.js')]);
assert.equal(stepSeconds,1/120);
const ghostJSON=await readFile(join(fixtures,'route4-attack-clean-pulse65.attack.json'),'utf8');
const ticket=passCheck(ghostJSON,1,4);assert.equal(ticket.flush(),12684);
const newGame=ghost=>{selectPass(4);const g=new Drift(668,31);assert(startPass(g,'attack',1,{},ghost));return g;};
const a=newGame(ticket.replay),b=newGame(null),clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
let acc=0,ps=null,firstHit=null,frozen=null;const groups=[],consumed=[];
const fromByte=n=>clamp(1+((120+60*(n/255-1))-120)/60,0,1);
while(!a.pass.finished&&a.pass.ticks<43200){
 const p=a.player,s=p.s,v=Math.max(9,p.v),q=a.course,c=q.curvature(s+5),ahead=Math.max(Math.abs(c),Math.abs(q.curvature(s+15)),Math.abs(q.curvature(s+30)));
 const rate=(c*v*v-1.6*p.x-2.85*p.vx)/v,angle=rate*(a.setup.wheelbase/v+.067)+.115*(rate-p.dynamics.yawRate)-.16*p.slip,rack=a.setup.lock*.86*(1-.91*v*v/(135+v*v)),target=Math.min(26,Math.sqrt(7.5/Math.max(.010,ahead)));
 const u=s<87?0:clamp(angle/rack,-1,1);acc+=u;let steer=acc>.5?1:acc<-.5?-1:0;acc-=steer;
 const n=a.pass.ticks;if(ps===null&&s>=1940)ps=n;if(ps!==null&&n<ps+68){steer=-1;acc=0;}
 const g=[127+127*steer,Math.round(255*clamp(.12+.4*(target-p.v),0,1)),Math.round(255*clamp(.3*(p.v-target-.5),0,.65)),0,0];groups.push(...g);
 for(let i=0;i<4&&!a.pass.finished;i++){
  const raw={steer,throttle:fromByte(g[1]),brake:fromByte(g[2]),handbrake:0,nitro:false};
  for(const x of [a,b]){assert(activatePass(x,raw));x.step(stepSeconds,passCommand(x,{...raw}));stepPass(x);}
  assert.deepEqual(a.player,b.player);assert.deepEqual(a.judge,b.judge);assert.equal(a.score,b.score);assert.equal(a.hits,b.hits);assert.equal(a.time,b.time);assert(!a.player.airborne);assert.equal(a.pass.lead,a.player.s-a.ghost.remote.s);
  if(a.hits&&firstHit===null)firstHit=a.pass.ticks;
  if(a.pass.ticks===12444)frozen=JSON.stringify(a.ghost.remote);
  if(a.pass.ticks>12444)assert.equal(JSON.stringify(a.ghost.remote),frozen);
  consumed.push(...g);
 }
}
assert(a.pass.finished&&!a.pass.invalid&&b.pass.finished&&!b.pass.invalid);
const json=encodePass(a,{paint:0,rim:0,stripe:false}),wire=JSON.parse(json),actual=Buffer.from(wire.inputs,'base64');
assert.equal(a.pass.ticks,12827);assert.equal(a.hits,1);assert.equal(firstHit,10453);assert.equal(ps,10344);assert.equal(a.score,2);assert.equal(a.bestChain,2);assert.equal(passCheck(json,1,4).flush(),13067);
assert.equal(H(Buffer.from(groups)),'3ff1724051eb194d0160a4e1dc1ccceddf6edc58d2302984949584392cd38703');
assert.equal(H(actual),'e370e0518c59600bd4357f43a3ea4e3852eb9651f4cf735c8031b18455523eee');assert.deepEqual(actual,Buffer.from(consumed));
await writeFile(out,Buffer.from(groups),{flag:'wx'});
console.log("ORIGINAL_GROUPED_GHOST_PAIR_PASS",a.pass.ticks,a.hits,firstHit,a.score,a.bestChain,wire.check,H(actual),H(Buffer.from(groups)),a.player.s);
