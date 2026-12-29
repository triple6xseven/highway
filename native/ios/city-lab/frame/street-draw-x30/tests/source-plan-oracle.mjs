// Actual untouched source makeStreetProps rows after original frustum/nearby/order
// filtering, including surrounding districts. Retain the exact 4-tile subset.
import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('../../../../../../',import.meta.url)),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1';const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim();assert.equal(git('rev-parse',pin+':src'),tree);
const [out]=process.argv.slice(2);assert(out&&process.argv.length===3);const work=await mkdtemp(join(tmpdir(),'x30-street-source-'));
try {
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p));git('archive','-o',join(work,'src.tar'),pin,...paths,'package.json');execFileSync('tar',['-xf',join(work,'src.tar'),'-C',work]);await symlink(await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules')),join(work,'node_modules'),'dir');
 const load=p=>import(pathToFileURL(join(work,p)).href),[T,plan,blocks,street,view]=await Promise.all(['node_modules/three/build/three.module.js','src/city/street-plan.js','src/city/blocks.js','src/city/street.js','src/city/street-view.js'].map(load));assert.equal(T.REVISION,'187');
 const uniforms={reach:{value:305.76}},scene=new T.Scene(),gen=view.makeStreetProps(scene,uniforms,()=>{});let step;do{step=gen.next()}while(!step.done);const draw=step.value,meshes=scene.children.filter(m=>m.isInstancedMesh),kinds=[...plan.streetKinds,'farLamp'];
 const tiles=[170,171,188,189],owned=plan.sites.filter(o=>tiles.includes(blocks.chunkIndex(o.x,o.z))&&plan.streetKinds.includes(o.kind)),ids=new Set(owned.map(o=>o.id));assert.equal(ids.size,140);
 const camera=new T.PerspectiveCamera(72,896/414,.08,660.04),frustum=new T.Frustum(),clip=new T.Matrix4(),frames=[];
 const words=a=>Array.from(new Uint32Array(Float32Array.from(a).buffer));
 // The source street-view was compiled above, not reimplemented to produce
 // these expected arrays. Include source farLamp, near fade, winding, wrapped
 // origin, elevated views, source signal changes, and opposing camera views.
 for(const [i,o] of owned.entries()){
  const eye=[o.x+2+(i%7===0?2160:0),o.y+5+(i%9===0?2:0),o.z+(o.kind==='lamp'&&i%2===0?65:12)],target=[o.x+(i%7===0?2160:0),o.y+o.h*.5,o.z];
  camera.position.set(...eye);camera.lookAt(...target);camera.updateMatrixWorld(true);clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(clip);
  const body={x:o.x,z:o.z,altitude:o.y},time=(i%21)*3,eco=i%4!==0,reach=eco?305.76:410.14;uniforms.reach.value=reach;
  draw({player:body,time,streets:new street.StreetState(),trafficFlow:{clock:time}},camera,frustum,eco,true,false);const batches=[];let outside=0;
  for(const [m,mesh] of meshes.entries()){const keys=[],packed=[];for(let j=0;j<mesh.count;j++){
   const matrix=mesh.instanceMatrix.array.subarray(j*16,j*16+16),id=Math.round(matrix[7]/.039);if(!ids.has(id)){outside++;continue}keys.push(id);
   const rgb=mesh.instanceColor.array.subarray(j*3,j*3+3),event=mesh.geometry.attributes.event.array.subarray(j*4,j*4+4);packed.push(...words([...matrix,...rgb,0,...event]));
  }if(keys.length)batches.push({kind:kinds[m],keys,words:packed})}
  frames.push({eye,clip:clip.toArray(),view:camera.matrixWorldInverse.toArray(),projection:camera.projectionMatrix.toArray(),body,time,eco,reach,batches,outside});
 }
 assert(frames.reduce((n,f)=>n+f.outside,0)>0);await writeFile(out,JSON.stringify({pin,tree,frames}));console.log('X30 original source complete row capture (four scoped owned districts)',frames.length,'batches',frames.reduce((n,f)=>n+f.batches.length,0),'rows',frames.reduce((n,f)=>n+f.batches.reduce((m,b)=>m+b.keys.length,0),0),'outside omitted',frames.reduce((n,f)=>n+f.outside,0));
} finally {await rm(work,{recursive:true,force:true})}
