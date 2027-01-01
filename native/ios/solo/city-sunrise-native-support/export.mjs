import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const [repo,pinned,flight,oldFile,out]=process.argv.slice(2);
const revision='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1';
const sha=b=>createHash('sha256').update(b).digest('hex');
const git=(...args)=>execFileSync('git',['-C',repo,...args],{maxBuffer:40*1024*1024});
assert.equal(git('rev-parse',revision+':src').toString().trim(),tree);
const files=git('ls-tree','-r',revision,'src').toString().trim().split('\n').map(l=>{const [m,n]=l.split('\t');return [n,m.split(' ')[2]]}).filter(([n])=>n.endsWith('.js')).sort(([a],[b])=>a<b?-1:a>b?1:0);
const graph=createHash('sha256');for(const [n,id] of files){const b=fs.readFileSync(path.join(pinned,n));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),id);graph.update(n.slice(4)+'\t'+sha(b)+'\n')}
const graphSHA=graph.digest('hex');assert.equal(files.length,511);assert.equal(graphSHA,'6be504d380d73ec5c25950cf9c59c549f1749318a680477b922c6b363f38608e');
const module=n=>pathToFileURL(path.resolve(pinned,'src/city',n)).href;
const {chunks,chunkIndex}=await import(module('blocks.js'));
const {floorAt,City}=await import(module('drive.js'));
const {ramps,elevation,elevationGradient,street,wrap,eventById}=await import(module('atlas.js'));
const {heliosPools}=await import(module('helios-pools.js'));
const {rampBlocksStop}=await import(module('ramp-walls.js'));
const {tyresNearCurb}=await import(module('curbs.js'));
const tapeBytes=fs.readFileSync(path.join(flight,'sunrise-ground.json'));const tape=JSON.parse(tapeBytes);
assert.equal(sha(tapeBytes),'da49e819c2537b6c727c0f176eb818d1943255a4bdb17768ced8238131761996');
const db=new DataView(new ArrayBuffer(8)),bits=n=>{db.setFloat64(0,n,false);return db.getBigUint64(0,false).toString(16).padStart(16,'0')},word=s=>{db.setBigUint64(0,BigInt('0x'+s),false);return db.getFloat64(0,false)};
const halo=(x,z)=>[...new Set([-9,9].flatMap(dx=>[-9,9].map(dz=>chunkIndex(x+dx,z+dz))))].sort((a,b)=>a-b);
const route=tape.rows.slice(0,tape.plan.touch),ids=new Set();let maxHalo=0;
for(const r of route){for(const p of [r.flight.before.state.p,r.after.state.p]){const h=halo(word(p.x),word(p.z));maxHalo=Math.max(maxHalo,h.length);for(const n of h)ids.add(n)}}
const owners=[...ids].sort((a,b)=>a-b);assert.deepEqual(owners,[134,135,152,153,170,171,188,189]);assert.equal(maxHalo,4);
const old=JSON.parse(fs.readFileSync(oldFile)); const missing=owners.filter(id=>!old.tiles.some(t=>t.id===id));assert.deepEqual(missing,[152,153]);
// Ordered actual nearby references. All flags affecting floor selection are checked;
// only regular slabs and explicitly represented oriented rails exist in this halo.
const tiles=owners.map(id=>{const tile=chunks[id];return {id,slabs:tile.nearby.map(s=>s.serial),ramps:(tile.floorRamps??[]).map(r=>ramps.indexOf(r)),pool:tile.heliosPool?heliosPools.indexOf(tile.heliosPool):null}});
const distinct=[...new Map(owners.flatMap(id=>chunks[id].nearby).map(s=>[s.serial,s])).values()].sort((a,b)=>a.serial-b.serial);
const records=distinct.map(s=>{assert(!s.orchidStem&&s.kind!=='canopy'&&!s.copperStem&&!s.galleryLamp&&!s.tapeBeachShelter&&s.kind!=='rock');
 const rail=s.mouthRail?{c:s.mouthRail.c,s:s.mouthRail.s,hw:s.mouthRail.hw,hd:s.mouthRail.hd}:null;
 if(rail)assert.equal(s.mouthRail.g.id,'ridge14');
 return {id:s.serial,kind:s.kind,x:s.x,z:s.z,y:s.y,w:s.w,d:s.d,top:s.top,rail}});
const pools=[...new Set(tiles.map(t=>t.pool).filter(n=>n!==null))].sort((a,b)=>a-b).map(id=>{const p=heliosPools[id];return {id,x:p.x,z:p.z,y:p.y,r:p.r}});
assert.equal(records.length,57);assert.equal(records.filter(s=>s.rail).length,4);assert.equal(pools.length,4);
assert.deepEqual(tiles.flatMap(t=>t.ramps),[4]);
const {setWeather}=await import(pathToFileURL(path.resolve(pinned,'src/conditions.js')).href);
const goal=eventById.sunrise;const game=new City(668,31,'sport');setWeather(game,'clear');assert(game.travel('sunrise'));
const spawn={x:goal.x,z:goal.z,azimuth:goal.angle,altitude:elevation(goal.x,goal.z),seat:0,seed:668,variant:31};
assert.deepEqual([spawn.x,spawn.z,spawn.azimuth,spawn.altitude],[6,-189,Math.PI,0]);assert.deepEqual([game.player.x,game.player.z,game.player.azimuth,game.player.altitude],[spawn.x,spawn.z,spawn.azimuth,spawn.altitude]);assert(!rampBlocksStop(spawn.x,spawn.z,spawn.altitude));
const directory=tiles.map(t=>{const leaf={id:t.id,slabs:t.slabs.map(id=>records.find(s=>s.id===id)),ramps:t.ramps,pool:t.pool===null?null:pools.find(p=>p.id===t.pool)};
 const raw=Buffer.from(JSON.stringify(leaf)+'\n'),name='owner-'+t.id+'.json';fs.writeFileSync(path.join(out,name),raw);
 return {id:t.id,name,bytes:raw.length,sha256:sha(raw),slabCount:leaf.slabs.length};});
const archive={version:1,sourceRevision:revision,sourceTree:tree,sourceTapeSHA256:sha(tapeBytes),spawn,owners:directory};
const raw=Buffer.from(JSON.stringify(archive)+'\n');fs.writeFileSync(path.join(out,'sunrise-support.json'),raw);
// Direct uninstrumented source floorAt, including structure/ramp identities.
// Real route positions plus independent slab, pool and seam probes. Unsupported
// oriented rail candidates retain actual source result for explicit refusal.
const normalize=(r)=>({y:bits(r.y),gx:bits(r.gx),gz:bits(r.gz),ramp:r.ramp?ramps.indexOf(r.ramp):null,structure:r.structure?{kind:r.structure.serial===undefined?'pool':'solid',id:r.structure.serial??heliosPools.indexOf(r.structure)}:null});
const queries=[];let sourceSolid=0,sourceRamp=0,sourcePool=0,unsupportedRail=0;
function emit(x,z,altitude,label){const h=halo(x,z);if(h.some(id=>!ids.has(id)))return;
 const r=floorAt(x,z,altitude,{}),f=normalize(r),e=elevation(x,z),g={};elevationGradient(x,z,g);const id=chunkIndex(x,z);
 // The native isolated floor selector explicitly refuses actual eligible mouth-rail
 // tests. Determine from source ordering before ramp and finalizer with exact source.
 let y=e,block=null;for(const s of chunks[id].nearby){if(s.mouthRail){const {c,s:sn,hw,hd}=s.mouthRail,X=wrap(x-s.x),Z=wrap(z-s.z);if(s.top>y&&s.y<=altitude+.27&&Math.abs(X*c-Z*sn)<hw&&Math.abs(X*sn+Z*c)<hd){block=s.serial;break;}continue}if(s.top<=y||s.top>altitude+.27)continue;if(Math.abs(wrap(x-s.x))<=s.w*.5&&Math.abs(wrap(z-s.z))<=s.d*.5)y=s.top;}
 if(block!==null)unsupportedRail++;else{if(f.structure?.kind==='solid')sourceSolid++;if(f.structure?.kind==='pool')sourcePool++;if(f.ramp!==null)sourceRamp++;}
 queries.push({x:bits(x),z:bits(z),altitude:bits(altitude),owner:id,halo:h,base:bits(e),gx:bits(g.gx),gz:bits(g.gz),street:bits(street(x,z)),floor:f,block,label});}
for(const [i,row] of route.entries()){const p=row.flight.before.state.p;emit(word(p.x),word(p.z),word(p.altitude),'actual-next');}
const start=game.player;emit(start.x,start.z,start.altitude,'actual-spawn');
for(const t of tiles){const c=chunks[t.id];for(const dx of [-45,-24,0,24,45])for(const dz of [-45,-24,0,24,45])for(const y of [0,1,7,25,100])emit(c.x+dx,c.z+dz,y,'tile');}
for(const s of distinct)for(const dx of [-0.5,0,.5])for(const dz of [-.5,0,.5])for(const alt of [s.y,s.top-.27,s.top-.269,s.top+5])emit(s.x+s.w*dx,s.z+s.d*dz,alt,'solid');
for(const p of pools)for(const dx of [-1,-.8,-.4,0,.4,.8,1])for(const dz of [-1,-.8,-.4,0,.4,.8,1])for(const a of [-.2,0,.36,1])emit(p.x+p.r*dx,p.z+p.r*dz,a,'pool');
for(const x of [3,6,9,10,2])for(const z of [-92,-91,-90,-82,-70,-58,-57])for(const a of [0,.5,2,7])emit(x,z,a,'ramp');
for(const x of [-.001,0,.001])for(const z of [-120.001,-120,-119.999,-.001,0,.001,119.999,120,120.001])emit(x,z,0,'seam');
assert(queries.every(q=>q.floor.structure?.id!==-1));
const fixture=Buffer.from(JSON.stringify(queries)+'\n');fs.writeFileSync(path.join(out,'floor-golden.json'),fixture);
const receipt={revision,tree,graphSHA,jsFiles:files.length,sourceTapeSHA256:sha(tapeBytes),oldArchiveSHA256:sha(fs.readFileSync(oldFile)),archiveSHA256:sha(raw),archiveBytes:raw.length+directory.reduce((n,r)=>n+r.bytes,0),manifestBytes:raw.length,owners,missing,maxHalo,slabs:records.length,pools:pools.length,ramps:1,rails:4,sourceFloorQueries:queries.length,sourceSolid,sourceRamp,sourcePool,unsupportedRail,floorGoldenSHA256:sha(fixture)};
fs.writeFileSync(path.join(out,'receipt.json'),JSON.stringify(receipt,null,2)+'\n');console.log(receipt);
