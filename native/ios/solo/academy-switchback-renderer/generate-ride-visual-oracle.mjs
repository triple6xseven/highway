import assert from 'node:assert/strict';import {readFileSync,writeFileSync} from 'node:fs';import {join,resolve} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const [visual,physics,out]=process.argv.slice(2).map(x=>resolve(x));const sha=b=>createHash('sha256').update(b).digest('hex');
const load=f=>import(pathToFileURL(join(visual,'source/src',f)).href);const [{driftRibbon,courseLength},{routeAtmosphere}]=await Promise.all([load('drift-track.js'),load('districts.js')]);
const wasmBytes=readFileSync(join(visual,'source/public/road.wasm'));assert.equal(sha(wasmBytes),'1ef5fc2ff6a38338f9a5c6ee72b4b24797cc0dd8bfc7c0fef1edce669b683c5f');const wasm=new WebAssembly.Instance(new WebAssembly.Module(wasmBytes)).exports,rows=wasm.rows(),columns=wasm.columns();assert.equal(courseLength,1680);const template=new Float32Array(wasm.memory.buffer,wasm.update(0,0),rows*columns*5);const ribbon=driftRibbon(template,columns,rows);const physManifest=readFileSync(join(physics,'MANIFEST.json'));assert.equal(sha(physManifest),'ce21449f0245f08a924b5e7b50459312d38c6f33d345aeead648758c7b2f2b8d');
const output=[];function point(d,x){return ribbon.at(d,x,{set:(x,y,z)=>[x,y,z]})};const scenes=[false,true,'crown'];
for(const name of [...Array.from({length:8},(_,i)=>'lesson'+i+'-success'),'lesson6-natural-rail','lesson7-timeout']){
 const raw=readFileSync(join(physics,name+'.json'));const f=JSON.parse(raw);assert.equal(f.sourceRevision,'2bb35b1ea71b80acae63d5effbf8e616adc08274');const samples=[];
 for(let tick=0;tick<=f.rows.length;tick++){
  if(f.lesson!==7&&tick!==0&&tick!==1&&tick!==f.rows.length&&tick%1000!==0)continue;
  const row=tick?f.rows[tick-1]:null,q=row?row.expected:f.initial.state,pace=row?row.pace:f.initial.pace,p=q.ground.motion,h=q.history,start=f.lesson%3,reverse=tick%3===2;
  ribbon.update(p.s,null,reverse);const cols=[];for(let i=0;i<ribbon.vertices.length;i+=7)cols.push(ribbon.vertices[i]);
  const a=routeAtmosphere(p.s,scenes[start],{});const factor=.69,traffic=Math.min(298,(284+144*factor)*.92);let other=null;
  if(pace){const m=pace.ground.motion,d=m.s-p.s,depth=reverse?-d:d;const at=point(d,m.x),b=point(d+1,m.x);const yaw=Math.atan2(b[0]-at[0],-(b[2]-at[2]))+m.yaw;const t=Math.max(0,Math.min(1,(traffic-depth)/(traffic*(1-.73))));const coverage=t*t*(3-2*t);other={tick:pace.ground.tick,station:m.s,lateral:m.x,speed:m.v,yaw,location:at,visible:!(Math.abs(d)<4.4&&Math.abs(m.x-p.x)<1.9)&&depth>=-15&&coverage>.001,coverage};}
  samples.push({tick,station:p.s,carX:p.x,carYaw:p.yaw,time:h.time,pace:other,roadEvery7:cols,sea:a.sea,magic:a.magic,district:scenes.indexOf(a.stage),distanceM:p.s%960,run:p.s%4096,lapPosition:p.s%1680,dustStation:(p.s-(reverse?157:0))%92,nitro:q.ground.assists.nitro,reverse});
 }
 output.push({name,lesson:f.lesson,physicsSHA256:sha(raw),samples});
}
writeFileSync(out,JSON.stringify({schema:1,sourceRevision:'2bb35b1ea71b80acae63d5effbf8e616adc08274',sourceTree:'bdbde5d7dbbece7035d350a02891de8e59e17daf',runs:output}));console.log('ACADEMY_ACTUAL_SOURCE_COMMITTED_VISUAL_ORACLE',output.reduce((a,b)=>a+b.samples.length,0),'frames, source-only');
