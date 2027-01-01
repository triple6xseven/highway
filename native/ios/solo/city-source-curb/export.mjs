import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';

const here=path.dirname(fileURLToPath(import.meta.url)), repo=process.argv[2], oldJSON=process.argv[3];
const revision='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1';
const git=(...args)=>execFileSync('git',['-C',repo,...args],{maxBuffer:40*1024*1024});
const sha=b=>createHash('sha256').update(b).digest('hex');
if(git('rev-parse',revision+':src').toString().trim()!==tree) throw Error('wrong pinned tree');
if(git('rev-parse',revision).toString().trim()!==revision) throw Error('wrong pinned revision');
const files=['src/city/curbs.js','src/city/trails.js','src/city/climbs.js','src/city/grid.js','src/city/atlas.js','src/mountain-contract.js','src/touge-track.js'];
const manifest=Object.fromEntries(files.map(f=>{
  const data=git('show',revision+':'+f),blob=git('rev-parse',revision+':'+f).toString().trim();
  if(!data.equals(fs.readFileSync(path.join(here,'pinned',f))))throw Error('wrong extracted pinned source '+f);
  return [f,{sha256:sha(data),gitBlob:blob}];
}));
const {curb,paved,curbHeight,tyresNearCurb}=await import(pathToFileURL(here+'/pinned/src/city/curbs.js'));
const {trailAt}=await import(pathToFileURL(here+'/pinned/src/city/trails.js'));
const {gateTile}=await import(pathToFileURL(here+'/pinned/src/city/climbs.js'));
const {block,half,size,wrap}=await import(pathToFileURL(here+'/pinned/src/city/grid.js'));
if(block!==120||half!==1080||size!==2160)throw Error('unsupported City grid');
const flags=[],records=[];
for(let id=0;id<324;id++){
  const x=-half+block*(id%18+.5),z=-half+block*(Math.floor(id/18)+.5);
  const a=paved(x,z),t=trailAt(x,z),g=gateTile(x,z);
  if(g&&g.dir!==-1&&g.dir!==1)throw Error('invalid source gate direction');
  flags.push((a?1:0)|(t?2:0)|(g?(g.dir>0?4:8):0));
  records.push({id,x,z,paved:a,trail:t?.id??null,gate:g?.id??null,dir:g?.dir??0});
}
const old=JSON.parse(fs.readFileSync(oldJSON));
if(old.sourceRevision!==revision||old.sourceTree!==tree||old.schema!==8||old.tiles.length!==41)throw Error('wrong old41');
const oldIDs=old.tiles.map(t=>t.id).sort((a,b)=>a-b), oldSet=new Set(oldIDs);
if(oldSet.size!==41 || oldIDs.some(i=>flags[i] !== (i===189?9:1)))throw Error('old41 mismatch');
const counts={paved:records.filter(r=>r.paved).length,unpaved:records.filter(r=>!r.paved).length,
  trail:records.filter(r=>r.trail).length,positiveGate:records.filter(r=>r.dir===1).length,
  negativeGate:records.filter(r=>r.dir===-1).length,oldOwners:oldSet.size};
const row=flags.map((_,i)=>i%18===0?'        '+flags.slice(i,i+18).join(',')+',':null).filter(Boolean).join('\n');
const generated=`// GENERATED from pinned curbs.js, trails.js, climbs.js, grid.js; do not hand-edit.
import Foundation
enum CitySourceCurbData {
    static let sourceRevision = "${revision}"
    static let sourceTree = "${tree}"
    static let flagsSHA256 = "${sha(Buffer.from(flags))}"
${Object.entries(curb).map(([k,v])=>'    static let '+k+':Double = '+v).join('\n')}
    // Bit 0 paved; bit 1 trail; bit 2 positive gate; bit 3 negative gate.
    // 18x18 row-major, from canonical -1020 centre to +1020. Flags are
    // immutable numeric source policy, not admission of a physical tile.
    static let flags:[UInt8] = [
${row}
    ]
}
`;
fs.writeFileSync(here+'/CitySourceCurbData.generated.swift',generated);
fs.writeFileSync(here+'/manifest.json',JSON.stringify({revision,tree,files:manifest,flagsSHA256:sha(Buffer.from(flags)),generatedSHA256:sha(generated),counts,oldIDs,oldArchiveSHA256:sha(fs.readFileSync(oldJSON)),records},null,2)+'\n');

const goldenPath=here+'/golden.bin';
const stream=fs.openSync(goldenPath,'w');
const stride=32, chunk=Buffer.alloc(32*4096);
let pos=0,n=0,oldN=0,nonzero=0,nearN=0,seams=0,seamCorners=0,wraps=0,numericFlags=Array(16).fill(0);
const w=2.705,t=1.75,f=.465,reach=t*.5+w*Math.max(f,1-f)+1e-8;
const owner=(x,z)=>Math.floor((wrap(x)+half)/block)+18*Math.floor((wrap(z)+half)/block);
function probe(x,z,category=0){
  if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>1e7||Math.abs(z)>1e7)throw Error('bad fixture');
  const id=owner(x,z),h=curbHeight(x,z),q=tyresNearCurb(x,z,w,t,f),prior=oldSet.has(id);
  if(id<0||id>=324||!Number.isFinite(h))throw Error('bad source');
  chunk.writeDoubleLE(x,pos);chunk.writeDoubleLE(z,pos+8);chunk.writeDoubleLE(h,pos+16);
  chunk.writeUInt16LE(id,pos+24);chunk[pos+26]=q?1:0;chunk[pos+27]=prior?1:0;chunk[pos+28]=category;chunk.fill(0,pos+29,pos+32);
  pos+=stride;if(pos===chunk.length){fs.writeSync(stream,chunk);pos=0}
  n++;if(prior)oldN++;if(h!==0)nonzero++;if(q)nearN++;numericFlags[flags[id]]++;if(category===1)seams++;if(category===2)seamCorners++;if(category===3)wraps++;
}
const delta=1e-7;
const edgeOffsets=[0,5,10,curb.end/4-delta,curb.end/4,curb.end/4+delta,curb.end/2,curb.end-delta,curb.end,curb.end+delta,60];
const bandOffsets=[curb.back-1-delta,curb.back-1,curb.back-1+delta,
 curb.back-delta,curb.back,curb.back+delta,46.6,
 curb.lip-delta,curb.lip,curb.lip+delta,49,
 curb.face-delta,curb.face,curb.face+delta,curb.edge-delta,curb.edge,curb.edge+delta];
const nearOffsets=[0,8,block*.5-curb.edge-reach-delta,block*.5-curb.edge-reach,block*.5-curb.edge-reach+delta,
 block*.5-curb.back+1+reach-delta,block*.5-curb.back+1+reach,block*.5-curb.back+1+reach+delta,30,59.9,60];
for(const r of records){
  const {x,z}=r;
  probe(x,z);
  for(const a of edgeOffsets)for(const d of bandOffsets)for(const sx of [-1,1])for(const sz of [-1,1]){
    probe(x+sx*a,z+sz*d);probe(x+sx*d,z+sz*a);
  }
  for(const u of nearOffsets)for(const s of [-1,1]){
    probe(x+s*(60-u),z);probe(x,z+s*(60-u));
  }
  // All right and lower tile boundary strips, including canonical torus seams.
  for(const d of [-delta,0,delta,-9,9,-reach,reach])for(const v of [-60,-47,-10,0,10,47,60]){
    probe(x+60+d,z+v,1);probe(x+v,z+60+d,1);
  }
  for(const dx of [-delta,0,delta])for(const dz of [-delta,0,delta])probe(x+60+dx,z+60+dz,2);
  // Same actual curb ring and gate sign in four translated world images.
  for(const [a,b] of [[size,0],[-size,size],[0,-size],[size*100,-size*100]]){
    for(const d of [-49.5,-47.5,47.5,49.5]){probe(x+a,z+b+d,3);probe(x+a+d,z+b,3)}
    probe(x+a,z+b,3);
  }
}
for(const v of [-1e7,-1e7+.125,1e7-.125,1e7])for(const t of [-1e7,-1e7+.125,0,1e7-.125,1e7])probe(v,t,3);
if(pos)fs.writeSync(stream,chunk.subarray(0,pos));fs.closeSync(stream);
const digest=sha(fs.readFileSync(goldenPath));
console.log(JSON.stringify({counts,flagsSHA256:sha(Buffer.from(flags)),goldenSHA256:digest,fixtures:n,oldFixtures:oldN,nonzero,nearN,seams,seamCorners,wraps,numericFlags,bytes:n*stride},null,2));
