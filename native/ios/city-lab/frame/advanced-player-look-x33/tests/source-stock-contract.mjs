// Independent stock original geometry/material contract: real pinned Three
// constructors, not a derivation from the scoped native vertex buffers.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFile,mkdtemp,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('../../../../../..',import.meta.url)));
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1',art='2bb35b1ea71b80acae63d5effbf8e616adc08274';
const git=(...args)=>execFileSync('git',['-C',root,...args],{maxBuffer:48*1024*1024});
const sha=x=>createHash('sha256').update(x).digest('hex');
assert.equal(git('rev-parse',`${pin}:src`).toString().trim(),tree);
const assetRoot=join(root,'native/ios/renderer/assets');
const base=await readFile(join(assetRoot,'ZxcMobile.json')),side=await readFile(join(assetRoot,'materials/ZxcMobile.materials.json'));
const sidecar=JSON.parse(side),receipt=JSON.parse(await readFile(join(assetRoot,'materials/ZxcMobile.materials.provenance.json')));
assert.equal(receipt.sourceRevision,art);assert.equal(sha(base),'3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca');assert.equal(sha(side),'26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd');
assert.equal(Object.keys(receipt.sourceSha256).length,97);
for(const [path,digest] of Object.entries(receipt.sourceSha256)){
 assert.equal(sha(git('show',`${art}:${path}`)),digest,`foreign material art blob ${path}`);
 assert.equal(sha(git('show',`${pin}:${path}`)),digest,`source drift from art blob ${path}`);
}
const work=await mkdtemp(join(tmpdir(),'x33-stock-source-'));
try {
 const tar=git('archive',pin,'src','package.json','package-lock.json');execFileSync('tar',['-x','-C',work],{input:tar,maxBuffer:40*1024*1024});
 await symlink(resolve(process.env.HIGHWAY_NODE_MODULES ?? join(root,'node_modules')),join(work,'node_modules'),'dir');
 const load=path=>import(pathToFileURL(join(work,path)));
 const T=await load('node_modules/three/build/three.module.js'),{makeCar}=await load('src/cars.js'),{makeStreetProps}=await load('src/city/street-view.js'),{stockFinish,rims}=await load('src/garage.js');assert.equal(T.REVISION,'187');
 const stock=stockFinish(31),paint=stock.coat,rim=rims[stock.rim][1];assert.equal(paint,0xc2cbd8);assert.equal(rim,0xffffff);assert.equal(stock.stripe,false);
 const car=makeCar(paint,'hero',31,{},true);car.userData.customize(paint,false,rim);car.updateMatrixWorld(true);
 const solid=[],panes=[];car.traverse(o=>{if(o.geometry?.attributes.finish)solid.push(o);if(o.geometry?.attributes.glazing)panes.push(o)});
 assert.equal(solid.length,2);assert.equal(panes.length,1);
 function state(o,transparent,side,write,order){const m=o.material;assert.equal(m.transparent,transparent);assert.equal(m.side,side);assert.equal(m.depthTest,true);assert.equal(m.depthWrite,write);assert.equal(m.depthFunc,T.LessEqualDepth);assert.equal(o.renderOrder,order);assert(m.colorWrite);}
 state(solid[0],false,T.DoubleSide,true,-2);state(solid[1],false,T.DoubleSide,true,-1);state(panes[0],true,T.FrontSide,false,0);
 const body=solid[0].material,opt=panes[0].material;assert.deepEqual(body.defines,{SOLID_COAT:1,PERIOD_COAT:1});assert(body.fog&&body.toneMapped&&opt.fog&&opt.toneMapped);
 assert.equal(opt.blending,T.CustomBlending);assert.equal(opt.blendSrc,T.OneFactor);assert.equal(opt.blendDst,T.OneMinusSrcAlphaFactor);assert.equal(opt.blendEquation,T.AddEquation);
 for(const [key,src] of Object.entries({bodyVertex:body.vertexShader,bodyFragment:body.fragmentShader,opticalVertex:opt.vertexShader,opticalFragment:opt.fragmentShader}))assert.equal(sha(src),receipt.sourceShaderSHA256[key]);
 assert.deepEqual(sidecar.stock,{paintHex:'C2CBD8',rimHex:'FFFFFF',paintLinear:new T.Color(paint).toArray(),rimLinear:[1,1,1]});
 function sphere(mesh,count,digest,center,radius){const g=mesh.geometry,p=g.attributes.position;assert.equal(p.count,count);assert.equal(sha(Buffer.from(p.array.buffer,p.array.byteOffset,p.array.byteLength)),digest);g.computeBoundingSphere();assert.deepEqual(g.boundingSphere.center.toArray(),center);assert.equal(g.boundingSphere.radius,radius);}
 const o=panes[0],g=o.geometry,tag=g.attributes.glazing;assert.equal(g.index.count,4416);
 sphere(o,919,'903730b22f221a31a07f8ee8182110c05b2e738bd11e901535b7266c5a198eea',[0,0.9126139283180237,0.019661664962768555],2.4088959782697184);
 const runs=[];let prior=-1;for(let i=0;i<g.index.count;i+=3){const k=tag.getX(g.index.getX(i));assert.equal(k,tag.getX(g.index.getX(i+1)));assert.equal(k,tag.getX(g.index.getX(i+2)));if(k!==prior){runs.push([k,0]);prior=k;}runs.at(-1)[1]+=3;}
 const sideCenter=[0,1,2].map(j=>(Math.min(...sidecar.optical.attributes.map(p=>p[j]))+Math.max(...sidecar.optical.attributes.map(p=>p[j])))/2);assert.deepEqual(sideCenter,[0,0.9126139283180237,-0.24683833122253418]);
 assert.deepEqual(runs,[[0,24],[1,1968],[2,828],[1,768],[2,828]]);assert.deepEqual(sidecar.optical.groups.map(x=>[x.kind,x.indexCount]),[[1,2736],[2,1656]]);
 const sequence=[...Array.from({length:1968},(_,i)=>i),...Array.from({length:828},(_,i)=>2736+i),...Array.from({length:768},(_,i)=>1968+i),...Array.from({length:828},(_,i)=>3564+i)];
 const pointsByIndex=i=>sidecar.optical.attributes[sidecar.optical.indices[i]].slice(0,3);
 const p=g.attributes.position;const srcPoint=i=>[p.getX(g.index.getX(i)),p.getY(g.index.getX(i)),p.getZ(g.index.getX(i))].map(x=>x===0?0:x);
 for(let i=0;i<sequence.length;i++)assert.deepEqual(pointsByIndex(sequence[i]),srcPoint(i+24),`original triangle order ${i}`);
 const sourceCorners=Buffer.alloc(sequence.length*12),sideCorners=Buffer.alloc(sequence.length*12),indices=Buffer.alloc(sequence.length*2);
 for(let i=0;i<sequence.length;i++){srcPoint(i+24).forEach((v,j)=>sourceCorners.writeFloatLE(v,i*12+j*4));pointsByIndex(sequence[i]).forEach((v,j)=>sideCorners.writeFloatLE(v,i*12+j*4));indices.writeUInt16LE(sidecar.optical.indices[sequence[i]],i*2);}
 assert(sourceCorners.equals(sideCorners));console.log('X33 optical source corner Float32LE SHA256',sha(sourceCorners),'reordered native UInt16LE SHA256',sha(indices));assert.deepEqual(o.matrixWorld.elements,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
 const scene=new T.Scene();for(const _ of makeStreetProps(scene,{},()=>{})){}const points=[];scene.traverse(x=>{if(x.isPoints)points.push(x)});assert.equal(points.length,1);const glow=points[0];state(glow,true,T.FrontSide,false,0);assert.equal(glow.material.blending,T.AdditiveBlending);sphere(glow,2497,'58bbf9056b922a3e188138455eb7cbade7757d02a5d69770d723fa5e6bc4a1eb',[-0.01300048828125,30.118191719055176,0.00048828125],1495.1732046869456);
 assert(opt.fragmentShader.includes('submerged')&&opt.fragmentShader.includes('fog_fragment')&&opt.fragmentShader.includes('colorspace_fragment')&&body.fragmentShader.includes('tonemapping_fragment'));
 const native=await readFile(join(root,'native/ios/renderer/materials/ZxcMaterialShaders.metal'),'utf8');assert(!native.includes('submerged'),'native dry source limitation changed: requalify rather than conceal');
 console.log('X33 stock source PASS 97 exact original/art blobs, real geometry/spheres, 5 original optical runs including omitted halo 0 (verified exact 4 remaining runs in grouped sidecar), real body/optics/glow material states, original stock paint/rim. Existing native dry analytic material is NOT full browser color/fog/optics parity.');
} finally {await rm(work,{recursive:true,force:true});}
