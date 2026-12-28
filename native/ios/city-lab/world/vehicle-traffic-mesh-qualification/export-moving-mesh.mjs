// Actual pinned original Three CPU moving sedan/truck mesh buffers.
// No parked geometry, WebGL, source rewrite, art replacement or GPU.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,writeFile,readFile,rm,mkdir,symlink,realpath} from 'node:fs/promises'
import {tmpdir,endianness} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url)),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1',visualSHA='773931764b865f2c9b92255ba76a8f6b9ccf7872a9829f5bfa637c8416b18736'
assert(process.argv.length===6,'usage: node export-moving-mesh.mjs PACK ORACLE X27_VISUAL_ORACLE THREE_PACKAGE_ROOT')
assert.equal(`${process.version} ${process.platform} ${process.arch} ${process.versions.v8}`,'v24.24.0 linux x64 13.6.233.17-node.66');assert.equal(endianness(),'LE')
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim();assert.equal(git('rev-parse',pin+':src'),tree)
const sha=b=>createHash('sha256').update(b).digest('hex'),raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
const u8=(...a)=>Buffer.from(a),u16=n=>{const b=Buffer.alloc(2);b.writeUInt16LE(n);return b},u32=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b},f32=n=>{const b=Buffer.alloc(4);b.writeFloatLE(n);return b},f64=n=>{const b=Buffer.alloc(8);b.writeDoubleLE(n);return b}
const lock=JSON.parse(git('show',pin+':package-lock.json')).packages['node_modules/three'],three=await realpath(resolve(process.argv[5])),pkg=JSON.parse(await readFile(join(three,'package.json'),'utf8'))
assert.equal(lock.version,'0.187.0');assert.equal(lock.integrity,'sha512-Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA==');assert.equal(pkg.name,'three');assert.equal(pkg.version,lock.version)
const visualBytes=await readFile(process.argv[4]);assert.equal(visualBytes.length,2309799);assert.equal(sha(visualBytes),visualSHA);const visual=JSON.parse(visualBytes)
assert.equal(visual.sourceRevision,pin);assert.equal(visual.sourceTree,tree);assert.equal(visual.three,lock.version)
const work=await mkdtemp(join(tmpdir(),'native-city-moving-mesh-pin-'))
try{
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p)),tar=join(work,'src.tar');git('archive','-o',tar,pin,...paths);execFileSync('tar',['-xf',tar,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}');await mkdir(join(work,'node_modules'));await symlink(three,join(work,'node_modules/three'),'dir');await writeFile(join(work,'three-entry.mjs'),`export * from 'three'`)
 const T=await import(pathToFileURL(join(work,'three-entry.mjs')).href);assert.equal(T.REVISION,'187')
 const load=n=>import(pathToFileURL(join(work,'src',n+'.js')).href),[{makeCityTraffic},{Geometry}]=await Promise.all([load('city/traffic-view'),load('city/prop-geometry')])
 // Observe actual source box creation and actual returned geometry. Do
 // not reimplement or replace private body(truck) or its wheel shapes.
 const boxes=new WeakMap(),observed=new Map(),origBox=Geometry.prototype.box,origFinish=Geometry.prototype.finish
 Geometry.prototype.box=function(...a){const start=this.p.length/3,result=origBox.apply(this,a);let rows=boxes.get(this);if(!rows)boxes.set(this,rows=[]);rows.push({args:a,vertexStart:start,vertexCount:this.p.length/3-start});return result}
 Geometry.prototype.finish=function(...a){const result=origFinish.apply(this,a);observed.set(result,boxes.get(this));return result}
 const scene=new T.Scene();try{makeCityTraffic(scene,{reach:{value:300},pcFullEffects:{value:true}})}finally{Geometry.prototype.box=origBox;Geometry.prototype.finish=origFinish}
 const [sedan,truck,chips]=scene.children;assert.equal(scene.children.length,3);assert(sedan.isInstancedMesh&&truck.isInstancedMesh&&chips.isInstancedMesh);assert.equal(sedan.material,truck.material)
 const material=sedan.material,vertexSHA=sha(material.vertexShader),fragmentSHA=sha(material.fragmentShader)
 assert.equal(material.type,'ShaderMaterial');assert.equal(material.side,T.DoubleSide);assert.equal(material.transparent,false);assert.equal(material.depthWrite,true);assert.equal(material.depthTest,true)
 // Source actual shader uses XYZ only (spare W metadata), source palette
 // for mode1, source lamp/brake input for mode2 and local positive Z.
 for(const source of ['v=(instanceMatrix*vec4(position,1.)).xyz;','paint=tint.w==1.?trafficPaint[int(instanceMatrix[0].w)]:tint.rgb/255.;','if(tint.w==2.&&position.z>0.)paint*=.64+instanceMatrix[1].w*.94;','lamp=tint.w==1.?0.:tint.w;'])assert(material.vertexShader.includes(source))
 const palette=material.uniforms.trafficPaint.value.map(v=>v.toArray().map(c=>{const b=Math.round(c*255);assert.equal(c,b/255);return b}));assert.equal(palette.length,6)
 assert.deepEqual(palette,[[221,115,95],[104,180,199],[209,168,205],[129,136,179],[127,154,187],[220,174,131]])
 const materialFlags=[material.side,+material.transparent,+material.depthWrite,+material.depthTest,3,4,2,0,0,0,3,7,28,0]
 const chunks=[Buffer.from('HCTVMES1'),u16(1),u16(2),u16(+T.REVISION),u16(palette.length),Buffer.from(pin,'hex'),Buffer.from(tree,'hex'),Buffer.from(vertexSHA,'hex'),Buffer.from(fragmentSHA,'hex'),u8(...materialFlags),u32(T.DynamicDrawUsage),u8(...palette.flat())]
 const models=[],sourceGeometry=[]
 for(const [kind,m] of [sedan,truck].entries()){
   const g=m.geometry,p=g.getAttribute('position'),t=g.getAttribute('tint'),ix=g.index;g.computeBoundingBox()
   assert.equal(p.itemSize,3);assert.equal(t.itemSize,4);assert.equal(ix.itemSize,1);assert(!p.normalized&&!t.normalized&&!ix.normalized)
   assert(p.array instanceof Float32Array&&t.array instanceof Uint8Array&&ix.array instanceof Uint16Array);assert.equal(p.count,t.count);assert.equal(m.instanceMatrix.usage,T.DynamicDrawUsage);assert.equal(m.frustumCulled,false);assert.equal(m.count,0)
   assert.equal(m.instanceMatrix.count,kind===0?112:56);assert.equal(m.instanceMatrix.count/(kind===0?4:2),28);assert.equal(g.drawRange.start,0);assert.equal(g.drawRange.count,ix.count)
   assert.equal(p.count,kind===0?372:700);assert.equal(ix.count,kind===0?558:1050)
   const positions=raw(p.array),tints=raw(t.array),indices=raw(ix.array),bounds=[...g.boundingBox.min.toArray(),...g.boundingBox.max.toArray()]
   const wheels=observed.get(g).filter(b=>b.args[1]===0&&b.args[3]===.28&&b.args[4]===.665&&b.args[5]===.69&&b.args[6]===0x1b1935&&(b.args[7]??0)===0).map(b=>({...b,indexStart:b.vertexStart/4*6,indexCount:36,box:b.args.slice(0,6)})).map(({vertexStart,vertexCount,indexStart,indexCount,box})=>({vertexStart,vertexCount,indexStart,indexCount,box}))
   assert.deepEqual(wheels.map(w=>w.vertexStart),kind===0?[116,140,244,268]:[148,172,196,424,448,472]);assert(wheels.every(w=>w.vertexCount===24))
   const modes=[0,0,0,0];for(let i=0;i<t.count;i++){const mode=t.array[i*4+3];assert(mode>=0&&mode<4);modes[mode]++}
   for(const w of wheels)for(let i=w.vertexStart;i<w.vertexStart+w.vertexCount;i++)assert.deepEqual(Array.from(t.array.slice(i*4,i*4+4)),[27,25,53,0])
   for(let q=0;q<p.count/4;q++){const o=q*4;assert.deepEqual(Array.from(ix.array.slice(q*6,q*6+6)),[o,o+1,o+2,o,o+2,o+3])}
   chunks.push(u8(kind,wheels.length),u16(m.instanceMatrix.count),u32(p.count),u32(ix.count),u32(g.drawRange.start),u32(g.drawRange.count),u32(positions.length),u32(tints.length),u32(indices.length),...bounds.map(f32))
   for(const w of wheels)chunks.push(u32(w.vertexStart),u32(w.vertexCount),u32(w.indexStart),u32(w.indexCount),...w.box.map(f64))
   chunks.push(positions,tints,indices)
   models.push({kind,vertices:p.count,indices:ix.count,capacity:m.instanceMatrix.count,drawStart:g.drawRange.start,drawCount:g.drawRange.count,bounds,wheels,modes,positionSHA:sha(positions),tintSHA:sha(tints),indexSHA:sha(indices)})
   sourceGeometry.push({p:p.array,t:t.array,wheels})
 }
 const pack=Buffer.concat(chunks)
 // Every X27 available source instance is an actual original Three CPU
 // write whose Float32 words matched independent native live source data.
 // Apply actual Three Vector4/Matrix4 (XYZ, no homogeneous divide), and
 // independently evaluate ONLY the literal source vertex shader input
 // paint/lamp expression checked above. Not fragment pixels/GPU precision.
 const witnesses=[],admitted=new Set(visual.visualTileIDs),v=new T.Vector4(),matrix=new T.Matrix4();let vertices=0,wheelVertices=0
 for(const trace of visual.traces)for(const [frameIndex,frame] of trace.frames.entries())for(const view of frame.views)for(const row of view.rows){
   if(!row.words||!admitted.has(row.center)||!row.axleIDs.every(id=>admitted.has(id)))continue
   const kind=+row.truck,geometry=sourceGeometry[kind],words=new Uint32Array(row.words),elements=Array.from(new Float32Array(words.buffer));matrix.fromArray(elements)
   assert.equal(elements[3],row.paint);assert.equal(elements[7],+row.braking)
   const world=Buffer.alloc(geometry.p.length*4),shade=Buffer.alloc(geometry.t.length*4),wheel=Buffer.alloc(geometry.wheels.length*24*12)
   for(let i=0;i<geometry.p.length/3;i++){
     const x=geometry.p[i*3],y=geometry.p[i*3+1],z=geometry.p[i*3+2],mode=geometry.t[i*4+3];v.set(x,y,z,1).applyMatrix4(matrix)
     world.writeFloatLE(v.x,i*12);world.writeFloatLE(v.y,i*12+4);world.writeFloatLE(v.z,i*12+8)
     let rgb=mode===1?material.uniforms.trafficPaint.value[elements[3]].toArray():Array.from(geometry.t.slice(i*4,i*4+3),x=>x/255)
     if(mode===2&&z>0)rgb=rgb.map(c=>c*(.64+elements[7]*.94))
     for(let c=0;c<3;c++)shade.writeFloatLE(rgb[c],i*16+c*4);shade.writeFloatLE(mode===1?0:mode,i*16+12)
   }
   for(const [i,w] of geometry.wheels.entries())world.copy(wheel,i*w.vertexCount*12,w.vertexStart*12,(w.vertexStart+w.vertexCount)*12)
   const count=geometry.p.length/3,wheelCount=geometry.wheels.length*24;vertices+=count;wheelVertices+=wheelCount
   witnesses.push({trace:trace.name,frame:frameIndex,view:view.name,id:row.id,kind,vertices:count,wheelVertices:wheelCount,worldSHA:sha(world),shadeSHA:sha(shade),wheelSHA:sha(wheel)})
 }
 assert.equal(witnesses.length,281)
 const oracle={sourceRevision:pin,sourceTree:tree,three:lock.version,visualSHA,packSHA:sha(pack),packBytes:pack.length,material:{vertexSHA,fragmentSHA,flags:materialFlags,usage:T.DynamicDrawUsage,palette},models,witnesses}
 await writeFile(process.argv[2],pack);await writeFile(process.argv[3],JSON.stringify(oracle))
 console.log('CITY_TRAFFIC_MESH_SOURCE',JSON.stringify({packBytes:pack.length,packSHA:sha(pack),models:models.map(m=>[m.kind,m.vertices,m.indices,m.wheels.length,m.modes]),witnesses:witnesses.length,vertices,wheelVertices,material:oracle.material}))
}finally{await rm(work,{recursive:true,force:true})}
