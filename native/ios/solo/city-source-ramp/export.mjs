import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
const here=path.dirname(fileURLToPath(import.meta.url)),repo=process.argv[2],pinned=process.argv[3],oldFile=process.argv[4];
const revision='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1';
const git=(...args)=>execFileSync('git',['-C',repo,...args],{maxBuffer:40*1024*1024});
const sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(git('rev-parse',revision+':src').toString().trim(),tree);
const entries=['atlas.js','blocks.js','drive.js','grid.js','helios-pools.js','site-solids.js','parking.js','ridge-surface.js'];
const files=Object.fromEntries(entries.map(n=>{
  const f='src/city/'+n,data=git('show',revision+':'+f);
  assert(data.equals(fs.readFileSync(path.join(pinned,f))));
  return [f,{gitBlob:git('rev-parse',revision+':'+f).toString().trim(),sha256:sha(data)}]
}));
// Every transitively imported authored JS file is pinned as well.
const sourceFiles=[];
function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){
  const p=path.join(dir,e.name);if(e.isDirectory())walk(p);else if(e.isFile()&&e.name.endsWith('.js'))sourceFiles.push(path.relative(path.join(pinned,'src'),p).split(path.sep).join('/'));
}}
walk(path.join(pinned,'src'));
const trackedJS=new Map(git('ls-tree','-r',revision,'src').toString().trim().split('\n').map(l=>{const [m,n]=l.split('\t');return [n.slice(4),m.split(' ')[2]]}).filter(([n])=>n.endsWith('.js')));
assert.equal(sourceFiles.length,trackedJS.size);
const g=createHash('sha256');
for(const n of sourceFiles.sort()){
  const data=fs.readFileSync(path.join(pinned,'src',n));
  const blob=createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');
  assert.equal(blob,trackedJS.get(n),n);g.update(n+'\t'+sha(data)+'\n');
}
const jsGraphSHA=g.digest('hex');
const url=n=>pathToFileURL(path.resolve(pinned,'src/city',n)).href;
const {floorAt}=await import(url('drive.js'));
const {ramps,rampLevel,rampGrade,elevationGradient,wrap}=await import(url('atlas.js'));
const {chunks,chunkIndex}=await import(url('blocks.js'));
const {block,half,size}=await import(url('grid.js'));
const cfg=ramps.map((r,index)=>({index,name:r.name,x:r.x,z:r.z,w:r.w,d:r.d,h:r.h,base:r.base,dir:r.dir??1}));
const owners=chunks.map(c=>(c.floorRamps??[]).map(r=>ramps.indexOf(r)));
assert.equal(owners.length,324);
assert(owners.every(l=>l.every(i=>i>=0&&i<cfg.length)));
const old=JSON.parse(fs.readFileSync(oldFile));
assert.equal(old.sourceRevision,revision);assert.equal(old.sourceTree,tree);assert.equal(old.tiles.length,41);assert.equal(old.schema,8);
const oldSet=new Set(old.tiles.map(t=>t.id)),rampOwnerIDs=owners.flatMap((l,id)=>l.length?[id]:[]);
assert(rampOwnerIDs.every(id=>!oldSet.has(id)));assert(old.tiles.every(t=>t.floorRamps.length===0));
assert.equal(cfg.length,7);assert.equal(rampOwnerIDs.length,12);
// Canonical numeric stream only. Index/dir written LE Int32, then binary64 words
// in source parameter order, followed by 324 count + ordered ramp IDs bytes.
const seal=Buffer.alloc(cfg.length*56+owners.reduce((n,r)=>n+1+r.length,0));
let off=0;
for(const r of cfg){seal.writeInt32LE(r.index,off);seal.writeInt32LE(r.dir,off+4);off+=8;
for(const v of [r.x,r.z,r.w,r.d,r.h,r.base]){seal.writeDoubleLE(v,off);off+=8}}
for(const l of owners){seal[off++]=l.length;for(const id of l)seal[off++]=id}
assert.equal(off,seal.length);
const flagsHash=sha(seal);
const s=`// GENERATED from unmodified pinned atlas.js/blocks.js. Runtime data only.
import Foundation
enum CitySourceRampData {
    static let sourceRevision = "${revision}"
    static let sourceTree = "${tree}"
    static let sealSHA256 = "${flagsHash}"
    static let ramps:[CitySourceRampFloor.Ramp] = [
${cfg.map(r=>`        .init(id:${r.index},name:"${r.name}",x:${r.x},z:${r.z},width:${r.w},length:${r.d},height:${r.h},base:${r.base},direction:${r.dir}),`).join('\n')}
    ]
    // Actual source order (not a sorted nearest-ramp approximation).
    static let memberships:[Int:[Int]] = [
${rampOwnerIDs.map(id=>'        '+id+':['+owners[id].join(',')+'],').join('\n')}
    ]
}
`;
fs.writeFileSync(here+'/CitySourceRampData.generated.swift',s);
fs.writeFileSync(here+'/manifest.json',JSON.stringify({revision,tree,jsFiles:sourceFiles.length,jsGraphSHA,files,flagsHash,sealBytes:seal.length,generatedSHA256:sha(s),cfg,rampOwnerIDs,owners:rampOwnerIDs.map(id=>({id,ramps:owners[id]})),oldOwners:[...oldSet].sort((a,b)=>a-b),oldArchiveSHA256:sha(fs.readFileSync(oldFile))},null,2)+'\n');

// Reference slices of the exact source floorAt, only to isolate the boundary
// between its prior slab selection and subsequent pool/Dawn/Parking finalizers.
// Independently compare every composed source result with unmodified floorAt.
const source=fs.readFileSync(path.join(pinned,'src/city/drive.js'),'utf8');
const pre=source.indexOf('  const localRamps=tile.floorRamps\n'),post=source.indexOf('  if(tile.heliosPool)poolFloor');
const imports=source.slice(0,source.indexOf('\nconst still={}')).replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>"from '"+new URL(p,url('drive.js')).href+"'");
const start=source.indexOf('export function floorAt(');
const end=source.indexOf('\n}\n',post)+3;
assert(start>0&&pre>start&&post>pre&&end>post);
const slab=source.slice(start,pre);
const loop=source.slice(pre,post);
const postText=source.slice(post,end);
const before=slab+'  if(out.structure){out.gx=out.gz=0}else elevationGradient(x,z,out)\n  return out\n}\n';
const staged=slab+loop+'  return out\n}\n';
const synth='export function rampOnly(x,z,altitude,out){\n  const tile=chunks[chunkIndex(x,z)]\n'+loop+'  return out\n}\n';
const finalizer='export function finalizeOnly(x,z,altitude,out){\n  const tile=chunks[chunkIndex(x,z)]\n'+postText;
const moduleText=imports+'\n'+before+'\n'+staged.replace('export function floorAt','export function beforeFinalizers')+'\n'+synth+'\n'+finalizer;
const {floorAt:beforeRamps,beforeFinalizers,rampOnly,finalizeOnly}=await import('data:text/javascript;base64,'+Buffer.from(moduleText).toString('base64'));
assert.equal(postText,'  if(tile.heliosPool)poolFloor(tile.heliosPool,x,z,altitude,out)\n  dawnDialCourtFloor(x,z,altitude,out)\n  parkingFloor(x,z,altitude,out)\n  return out\n}\n');
const dv=new DataView(new ArrayBuffer(8)),bits=n=>{dv.setFloat64(0,n,false);return dv.getBigUint64(0,false)},unbits=n=>{dv.setBigUint64(0,n,false);return dv.getFloat64(0,false)};
const up=n=>n===0?Number.MIN_VALUE:n<0?unbits(bits(n)-1n):unbits(bits(n)+1n),down=n=>-up(-n),around=n=>[down(n),n,up(n)];
const eq=(a,b)=>assert(Object.is(a.y,b.y)&&Object.is(a.gx,b.gx)&&Object.is(a.gz,b.gz)&&a.structure===b.structure&&a.ramp===b.ramp,'floor witness mismatch');
const stride=80,b=Buffer.alloc(stride*4096),fd=fs.openSync(here+'/golden.bin','w');let pos=0,n=0,composed=0,synthetic=0,oldN=0,oldFinalized=0,retained=0,selected=Array(7).fill(0),rejected=0,lower=0,finalChanges=0,realRetained=0,realLower=0,finalizedWhileRamp=0;
const categories={};
function emit(x,z,altitude,prior,result,cat){
  assert(prior.ramp===null,'prior route contamination');
  assert.equal(result.structure,prior.structure,'original ramp does not replace structure witness');
  const id=chunkIndex(x,z),rid=result.ramp===null?-1:ramps.indexOf(result.ramp),sid=prior.structure===null?-1:prior.structure.serial;
  assert(rid===-1||rid>=0);assert(Number.isInteger(sid)&&sid>=-1);
  assert([x,z,altitude,prior.y,prior.gx,prior.gz,result.y,result.gx,result.gz].every(Number.isFinite));
  for(const [i,v] of [x,z,altitude,prior.y,prior.gx,prior.gz,result.y,result.gx,result.gz].entries())b.writeDoubleLE(v,pos+i*8);
  b.writeUInt16LE(id,pos+72);b.writeInt16LE(sid,pos+74);b.writeInt16LE(rid,pos+76);b[pos+78]=cat;b[pos+79]=0;
  pos+=stride;if(pos===b.length){fs.writeSync(fd,b);pos=0}n++;categories[cat]=(categories[cat]??0)+1;
  if(rid>=0){selected[rid]++;if(sid>=0)retained++;if(result.y<prior.y)lower++}else rejected++;
}
function real(x,z,a,cat){
  const before=beforeRamps(x,z,a,{}),stage=beforeFinalizers(x,z,a,{}),direct=floorAt(x,z,a,{});
  eq(stage,rampOnly(x,z,a,{...before}));const actual=finalizeOnly(x,z,a,{...stage});eq(actual,direct);
  if(stage.ramp){if(stage.structure)realRetained++;if(stage.y<before.y)realLower++}
  if(actual.y!==stage.y||actual.structure!==stage.structure||!Object.is(actual.gx,stage.gx)||!Object.is(actual.gz,stage.gz)){
    finalChanges++;if(stage.ramp)finalizedWhileRamp++;
  }
  emit(x,z,a,before,stage,cat);composed++;
  if(oldSet.has(chunkIndex(x,z))){assert(stage.ramp===null);eq(before,stage);oldN++;if(actual.structure!==stage.structure||!Object.is(actual.y,stage.y))oldFinalized++}
}
function fake(x,z,a,y,structure,cat){
  const prior={y,gx:0,gz:0,structure,ramp:null};
  if(!structure)elevationGradient(x,z,prior);
  const out=rampOnly(x,z,a,{...prior});
  emit(x,z,a,prior,out,cat);synthetic++;
}
const fakeSlab={serial:0};
for(const [i,r] of ramps.entries()){
  const s=r.dir??1;
  const X=[r.x,r.x-r.w*.25,r.x+r.w*.25,...around(r.x-r.w*.5),...around(r.x+r.w*.5)];
  const Z=[...around(r.z),...around(r.z+s*r.d),...around(r.z+s*r.d*.25),r.z+s*r.d*.5,r.z+s*r.d*.75];
  for(const x of X)for(const z of Z){
    const y=rampLevel(r,z);
    for(const a of [-1,0,8,9,20,...around(y-.68),y+.5,y+1]) real(x,z,a,0);
    for(const a of around(y-.68))for(const p of [...around(y+.02),...around(y),y-.5])for(const st of [null,fakeSlab])fake(x,z,a,p,st,1);
  }
  for(const [dx,dz] of [[size,0],[-size,size],[0,-size],[size*100,-size*100]])for(const u of [-.5,0,.5])for(const f of [0,.5,1]){
    const x=r.x+dx+r.w*u,z=r.z+dz+s*r.d*f,y=rampLevel(r,z);
    for(const a of around(y-.68))real(x,z,a,2);
  }
}
// Ordered source list contains the two (spatially disjoint) Skyglass and
// Roofline definitions in owner175; probe its full tile and shared edges.
for(const id of rampOwnerIDs){
  const c=chunks[id];
  for(const dx of [-60,-59.99,-40,-10,0,10,40,59.99,60])for(const dz of [-60,-59.99,-30,-10,0,10,30,59.99,60])for(const a of [0,5,8,10,14,50])real(c.x+dx,c.z+dz,a,3)
}
// Old41: actual source slabs/pools/terrain around each centre and protected
// contact seam, not a fixture with invented all-zero floor heights.
for(const id of oldSet){
  const c=chunks[id];
  for(const dx of [-50,-30,0,30,50])for(const dz of [-50,-30,0,30,50])for(const a of [0,1,7,30,500])real(c.x+dx,c.z+dz,a,4);
  if(c.heliosPool){const p=c.heliosPool;for(const dx of [-p.r,-p.r*.95,-1,0,1,p.r*.95,p.r])for(const dz of [-p.r,-1,0,1,p.r])for(const a of [p.y-.44,p.y,p.y+1])real(p.x+dx,p.z+dz,a,5)}
}
// Dawn/Parking untouched-phase anchors (their specialized integration is separate).
for(const [cx,cz] of [[-513,76],[386,192],[454,180],[420,180]])for(const dx of [-8,-1,0,1,8])for(const dz of [-12,0,12])for(const a of [0,1,7,14,20])real(cx+dx,cz+dz,a,6);
if(pos)fs.writeSync(fd,b.subarray(0,pos));fs.closeSync(fd);
assert(selected.every(x=>x>0));assert(retained>0&&lower>0&&oldN>0&&oldFinalized>0);
console.log(JSON.stringify({fixtures:n,composed,synthetic,oldN,oldFinalized,retained,lower,realRetained,realLower,selected,rejected,categories,finalChanges,finalizedWhileRamp,sealSHA256:flagsHash,goldenSHA256:sha(fs.readFileSync(here+'/golden.bin')),bytes:n*stride},null,2))
