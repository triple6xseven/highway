import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
const [source,glbFile,cameraFile,catalogFile,selectionsFile]=process.argv.slice(2);
const sha=b=>createHash('sha256').update(b).digest('hex'),read=(p,h)=>{const b=fs.readFileSync(p);assert.equal(sha(b),h,p);return b},load=p=>import(pathToFileURL(path.resolve(source,p)).href);
const [T,{GLTFLoader},art,nightlife,atlas,streetPlan]=await Promise.all(['node_modules/three/build/three.module.js','node_modules/three/examples/jsm/loaders/GLTFLoader.js','src/island-assets.js','src/city/nightlife.js','src/city/atlas.js','src/city/street-plan.js'].map(load));assert.equal(T.REVISION,'187');
const catalogue=JSON.parse(read(catalogFile,'1d4e7b91c6798cbb36d00a1298ca458c3ff6ca207314b001279cc3869ca911f2')),camera=JSON.parse(fs.readFileSync(cameraFile)),selections=JSON.parse(read(selectionsFile,'8c31ce188f4658e27eddc7a13fa529c2129175f656865d39e1ce3949c7c41efc'));
// Swift JSONEncoder does not promise object key order. Preserve existing
// raw actual frame evidence but independently lock lexicographically
// canonical values (including negative zero if present) on clean reruns.
const canonical=a=>Array.isArray(a)?'['+a.map(canonical).join(',')+']':a!==null&&typeof a==='object'?'{'+Object.keys(a).sort().map(k=>JSON.stringify(k)+':'+canonical(a[k])).join(',')+'}':Object.is(a,-0)?'-0':JSON.stringify(a);
assert.equal(sha(Buffer.from(canonical(camera)+'\n')),'1c2c65a2857210b340e285261de0a6e8f9b71bb3c0c01f4c1b61a8a0e74f6e46');
const glb=read(glbFile,'76fd5761deea3b84b820663d5f41f97208d60b6f6c7ffe627020df8f56e68e51'),{palm}=art.islandGeometry(await new GLTFLoader().parseAsync(Uint8Array.from(glb).buffer,''));
const scene=new T.Scene(),u={reach:{value:305.76}},gen=nightlife.makePalms(scene,u,palm,()=>{});let step;do{step=gen.next()}while(!step.done);const update=step.value;
const [palmMesh,pine]=scene.children.filter(m=>m.isInstancedMesh);assert(palmMesh&&pine);
const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);const b=Buffer.concat([...Object.values(pine.geometry.attributes),pine.geometry.index].map(a=>raw(a.array)));
assert.equal(sha(b),'fd50c5b6227d17e75d9f4cf87b479c7dd17f2f332b6254d1ccb94d4a3733720d');
const first=new Map(),table=new Map(catalogue.pines.map(t=>[t.id,t]));for(const row of selections)for(const id of row.ids)if(!first.has(id))first.set(id,row.tick);
assert.equal(first.size,86);
const sampleTicks=[...new Set(first.values())].sort((a,b)=>a-b),ordered=new Map(selections.map(r=>[r.tick,r.ids]));
const mat=new T.Matrix4(),scale=new T.Vector3(),clip=new T.Matrix4(),frustum=new T.Frustum(),witness=[],seen=new Set();let compared=0;
for(const tick of sampleTicks){
 const f=camera[tick];assert.equal(f.tick,tick);clip.fromArray(f.clip.flat());frustum.setFromProjectionMatrix(clip);
 const p={x:f.x,z:f.z},g={player:p,time:tick/120,streets:{active:new Map()}};update(g,frustum,true,true);
 const byPos=new Map();for(const t of catalogue.pines){const key=[Math.fround(p.x+atlas.wrap(t.x-p.x)),Math.fround(p.z+atlas.wrap(t.z-p.z))].join(',');assert(!byPos.has(key));byPos.set(key,t.id)}
 const expectedIDs=ordered.get(tick),ids=[],rows=[];
 const a=pine.instanceMatrix.array;for(let i=0;i<pine.count;i++){
  const id=byPos.get([a[i*16+12],a[i*16+14]].join(','));assert(Number.isInteger(id));ids.push(id);seen.add(id);
  const t=table.get(id),x=Math.fround(p.x+atlas.wrap(t.x-p.x)),z=Math.fround(p.z+atlas.wrap(t.z-p.z));
  const expected=new Uint32Array(new Float32Array(mat.makeRotationY(t.angle).scale(scale.setScalar(t.scale)).setPosition(x,t.y-.8*t.scale,z).elements).buffer),actual=new Uint32Array(new Float32Array(a.subarray(i*16,i*16+16)).buffer);
  assert.deepEqual([...actual],[...expected],`source matrix words ${tick}:${id}`);rows.push([...actual]);compared+=16;
 }
 assert.deepEqual(ids,expectedIDs);witness.push({tick,ids,rows});
}
assert.equal(seen.size,86);
const doc={schema:1,sourceRevision:catalogue.sourceRevision,sourceTree:catalogue.sourceTree,sourceCameraSHA:sha(fs.readFileSync(cameraFile)),sourceCatalogueSHA:sha(fs.readFileSync(catalogFile)),sourceOrderedSelectionSHA:sha(fs.readFileSync(selectionsFile)),pineGeometrySHA:sha(b),rowEncoding:'Actual original Three Float32 instanceMatrix active rows, each 16 little-endian uint32 words',sourceEco:true,sourceReducedMotion:true,sourceNoTreeDamage:true,firstOccurrence:Object.fromEntries(first),sampleTicks,frames:witness};
const bytes=Buffer.from(JSON.stringify(doc)+'\n');fs.writeFileSync('CityOriginalPineMatrixWitness.generated.json',bytes);console.log('ORIGINAL_PINE_MATRIX_WORDS_PASS',JSON.stringify({unique:seen.size,sampleTicks:sampleTicks.length,componentWords:compared,bytes:bytes.length,sha:sha(bytes)}));
