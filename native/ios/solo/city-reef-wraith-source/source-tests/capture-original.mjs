import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
const [root,tapes,out]=process.argv.slice(2)
const hash=b=>createHash('sha256').update(b).digest('hex')
const file=n=>path.resolve(root,n),load=n=>import(pathToFileURL(file(n)).href)
const [T,air,atlas,drive,conditions]=await Promise.all([load('node_modules/three/build/three.module.js'),load('src/city/air.js'),load('src/city/atlas.js'),load('src/city/drive.js'),load('src/conditions.js')])
assert.equal(T.REVISION,'187');assert.equal(atlas.reefCenter,840)
const airSource=fs.readFileSync(file('src/city/air.js'),'utf8'),driveSource=fs.readFileSync(file('src/city/drive.js'),'utf8'),viewSource=fs.readFileSync(file('src/city/view.js'),'utf8')
assert(airSource.includes('const at=(d,x,to)=>to.set(x*1.52,5,-d)'))
assert(airSource.includes('const clock={...u,clock:u.tideTime}'))
assert(airSource.includes('const medusae=makeWraiths(shoal,clock,at,true)'))
assert(airSource.includes('diver.s=175+reefCenter-wrap(p.z+reefCenter)'))
assert(airSource.includes('shoal.position.set(p.x-wrap(p.x),0,p.z)'))
assert(airSource.includes('medusae(diver,presence,eco,false)'))
assert(driveSource.includes('  time=0')&&driveSource.match(/this\.time\+=dt/g).length===1)
assert(viewSource.includes('u.tideTime.value=g.time*(reduced ? .31 : 1)'))
const specs=[
 ['north-spine','d74b6b936671890c2eca2216b1525ef02aeb1b2009620b52614df84881167914',12582],
 ['east-glassline','5004a4cffa02d2e39f94a872ded51269b4c8bc81ce41c03f6632a2a716b07e5b',22919],
 ['west-lateral','6fc7e902f95c19f4487465a42a3a8b9268394a560adc630028aaff58ab8fb0cb',12783],
 ['west-bridge','b3f851550658a5c64917a96f1327a82502ab69f78a4df9b20dfad62ef4518cb4',14767]
]
const sv='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const originalTape=(label,pin,n)=>{const bytes=fs.readFileSync(path.join(tapes,label+'.json'));assert.equal(hash(bytes),pin);const t=JSON.parse(bytes);assert.equal(t.sourceRevision,sv);assert.equal(t.sourceTree,tree);assert.equal(t.rows.length,n);return t}
// Previous authenticated original route replay already verified all positions.
// Raw time was omitted from those tapes; prove the actual original single
// exact time update with a real source City-step prefix, then use that
// same addition each tick (not tick/120, wall clock or accumulated display time).
const sample=originalTape(...specs[0]),g=new drive.City(668,31,'sport')
conditions.setWeather(g,'clear');assert.equal(g.time,0)
let time=0
for(let i=0;i<120;i++){g.step(1/120,sample.rows[i].command);time+=1/120;assert.equal(g.time,time);assert.equal(g.player.x,sample.rows[i].state.x);assert.equal(g.player.z,sample.rows[i].state.z)}
function setup(){
 const scene=new T.Scene(),u={}
 for(const [key,value]of Object.entries({clock:0,tideTime:0,flow:0,abyss:0,magic:0,submerged:0,groundTint:new T.Vector3(),horizonColor:new T.Vector3(),storm:new T.Vector4(0,0,0,0),squall:new T.Vector4(0,0,0,0),resolution:new T.Vector2(986,455),aspect:986/455}))u[key]={value}
 const camera=new T.PerspectiveCamera(),sky=air.makeAtmosphere(scene,u)
 const group=scene.children.find(o=>o.isGroup&&o.children.some(m=>m.isInstancedMesh&&m.material.uniforms.farLimit))
 assert(group)
 const near=group.children.find(m=>m.isInstancedMesh&&m.renderOrder===-4&&m.material.uniforms.farLimit)
 const far=group.children.find(m=>m.isInstancedMesh&&m.renderOrder===-5&&m.material.uniforms.farLimit)
 const dust=group.children.find(m=>m.isPoints&&m.renderOrder===-2&&m.material.uniforms.farLimit)
 assert(near&&far&&dust&&near.material===far.material&&near.material.uniforms===dust.material.uniforms)
 for(const m of [near,far]){assert.equal(m.instanceMatrix.count,12);assert.equal(m.instanceMatrix.usage,T.DynamicDrawUsage);assert.equal(m.frustumCulled,false);assert.equal(m.material.side,T.DoubleSide);assert.equal(m.material.forceSinglePass,true);assert.equal(m.material.transparent,true);assert.equal(m.material.depthWrite,false);assert.equal(m.material.depthTest,true);assert.equal(m.material.depthFunc,T.LessEqualDepth);assert.equal(m.material.blending,T.CustomBlending);assert.equal(m.material.blendSrc,T.OneFactor);assert.equal(m.material.blendDst,T.OneMinusSrcAlphaFactor);assert.equal(m.material.blendSrcAlpha,null);assert.equal(m.material.blendDstAlpha,null)}
 assert.equal(dust.frustumCulled,false);assert.equal(dust.material.blending,T.AdditiveBlending);assert.equal(dust.material.premultipliedAlpha,false);assert.equal(dust.material.depthTest,true);assert.equal(dust.material.depthWrite,false);assert.equal(dust.material.depthFunc,T.LessEqualDepth);assert.equal(dust.geometry.attributes.position.count,178)
 return {scene,u,camera,sky,group,near,far,dust}
}
const world=setup()
function geometry(m,name){
 const g=m.geometry,p=g.attributes.position,q=g.attributes.strand,idx=g.index.array
 assert.equal(p.count,q.count);assert(idx instanceof Uint16Array)
 const v=Buffer.alloc(p.count*20),e=Buffer.alloc(idx.length*2)
 for(let i=0;i<p.count;i++){for(let j=0;j<3;j++)v.writeFloatLE(p.array[3*i+j],20*i+4*j);for(let j=0;j<2;j++)v.writeFloatLE(q.array[2*i+j],20*i+12+4*j)}
 for(let i=0;i<idx.length;i++)e.writeUInt16LE(idx[i],2*i)
 fs.writeFileSync(path.join(out,name+'.vertices.bin'),v);fs.writeFileSync(path.join(out,name+'.indices.bin'),e)
 return {vertices:p.count,indices:idx.length,vbytes:v.length,ibytes:e.length,vsha:hash(v),isha:hash(e),renderOrder:m.renderOrder}
}
const nearGeo=geometry(world.near,'near'),farGeo=geometry(world.far,'far')
const dustBytes=Buffer.alloc(178*12);for(let i=0;i<178*3;i++)dustBytes.writeFloatLE(world.dust.geometry.attributes.position.array[i],4*i)
fs.writeFileSync(path.join(out,'dust.vertices.bin'),dustBytes)
const shaders={}
for(const [name,m]of [['medusa',world.near],['dust',world.dust]])for(const [stage,text]of [['vert',m.material.vertexShader],['frag',m.material.fragmentShader]]){
 const leaf=name+'.'+stage+'.glsl';fs.writeFileSync(path.join(out,leaf),text);shaders[leaf]=hash(text)
}
function update(w,x,z,seconds,eco=true){
 const {u,camera,sky,group,near,far,dust}=w;u.clock.value=seconds;u.tideTime.value=seconds*.31
 camera.position.set(x,5,z);sky({x,z,airY:0,nitro:0},camera,eco)
 const depth=u.abyss.value,visible=group.visible,uniforms=near.material.uniforms
 assert.equal(depth,atlas.oceanDepth(x,z));assert.equal(visible,depth>.002)
 assert.equal(uniforms.clock,u.tideTime)
 if(!visible)return {seconds,tide:u.tideTime.value,depth,origin:[0,0,0],station:0,near:[],far:[],dust:0,visible:false,eco}
 assert.equal(uniforms.strength.value,depth)
 assert.equal(uniforms.farLimit.value,eco?139:186)
 assert.equal(uniforms.station.value,(175+840-atlas.wrap(z+840))%92)
 assert.deepEqual(group.position.toArray(),[x-atlas.wrap(x),0,z]);assert.equal(dust.visible,true)
 assert.equal(dust.geometry.drawRange.count,eco?87:178)
 const batch=m=>{
  assert.equal(m.visible,m.count>0)
  assert(m.count<=12&&m.count>=0)
  if(m.count){assert.equal(m.instanceMatrix.updateRanges.length,1);assert.deepEqual(m.instanceMatrix.updateRanges[0],{start:0,count:m.count*16})}
  return Array.from(m.instanceMatrix.array.slice(0,m.count*16))
 }
 const a=batch(near),b=batch(far);assert(a.length+b.length<=192)
 return {seconds,tide:u.tideTime.value,depth,origin:group.position.toArray(),station:uniforms.station.value,near:a,far:b,dust:dust.geometry.drawRange.count,visible:true,eco}
}
const counts={rows:0,visible:0,hidden:0,nearRows:0,farRows:0,dustDraws:0,nearDraws:0,farDraws:0,maxInstances:0,maxNear:0,maxFar:0}
const summaries=[]
for(const spec of specs){
 const [label,pin,n]=spec,tape=originalTape(...spec)
 // Each record: six raw Float64 (time,tide,depth,originX,originZ,station),
 // four little-endian UInt32 counts+group visibility, then only active Float32 matrix words.
 let time=0,local={visible:0,nearRows:0,farRows:0,changes:0},last=null,chunks=[]
 for(const [i,row]of [{state:{x:0,z:127}}].concat(tape.rows).entries()){
   if(i)time+=1/120
   const r=update(world,row.state.x,row.state.z,time,true),nc=r.near.length/16,fc=r.far.length/16
   const b=Buffer.alloc(64+(r.near.length+r.far.length)*4)
   for(const [j,v]of [r.seconds,r.tide,r.depth,r.origin[0],r.origin[2],r.station].entries())b.writeDoubleLE(v,8*j)
   for(const [j,v]of [nc,fc,r.dust,r.visible?1:0].entries())b.writeUInt32LE(v,48+4*j)
   for(const [j,v]of r.near.concat(r.far).entries())b.writeFloatLE(v,64+4*j)
   chunks.push(b);counts.rows++
   if(r.visible){counts.visible++;local.visible++}else counts.hidden++
   counts.nearRows+=nc;counts.farRows+=fc;local.nearRows+=nc;local.farRows+=fc
   counts.nearDraws+=nc>0;counts.farDraws+=fc>0;counts.dustDraws+=r.dust>0
   counts.maxInstances=Math.max(counts.maxInstances,nc+fc);counts.maxNear=Math.max(counts.maxNear,nc);counts.maxFar=Math.max(counts.maxFar,fc)
   const sig=nc+':'+fc+':'+r.dust;if(last!==null&&last!==sig)local.changes++;last=sig
 }
 const bytes=Buffer.concat(chunks);fs.writeFileSync(path.join(out,label+'.wraith.bin'),bytes)
 summaries.push({label,rows:n+1,visible:local.visible,nearRows:local.nearRows,farRows:local.farRows,batchCountChanges:local.changes,bytes:bytes.length,sha:hash(bytes)})
 console.log('ORIGINAL_THREE_WRAITH_ROUTE',JSON.stringify(summaries.at(-1)))
}
// Actual source wrap/hidden threshold, low/high original Eco modes, stateless
// clock/LOD repeat. This is separate from Stage admission.
const probe=[]
for(const [x,z]of [[0,-840],[320,-1080],[-320,1080],[357,-840],[356.5,-840],[356.3,-840],[356,-840]]){
 for(const seconds of [0,1.3,33.7,170.2])for(const eco of [true,false]){
  const baseline=update(world,x,z,seconds,eco)
  const repeat=update(world,x,z,seconds,eco);assert.deepEqual(repeat,baseline)
  for(const [dx,dz]of [[-2160,0],[2160,0],[0,-2160],[0,2160],[-4320,4320],[0,0]]){
   const q=update(world,x+dx,z+dz,seconds,eco)
   assert.equal(q.visible,baseline.visible);assert.equal(q.station,baseline.station);assert.deepEqual(q.near,baseline.near);assert.deepEqual(q.far,baseline.far);assert.equal(q.dust,baseline.dust)
   if(q.visible){assert.equal(q.origin[0],baseline.origin[0]+dx);assert.equal(q.origin[2],baseline.origin[2]+dz)}
   probe.push({x:x+dx,z:z+dz,...q})
  }
 }
}
// Independent fresh source: skip all earlier callbacks, source should be
// identical to already observed original at a chosen time/position.
const fresh=setup(),a=update(world,245,-285.3,45.475,true),b=update(fresh,245,-285.3,45.475,true);assert.deepEqual(a,b)
const probes=Buffer.from(JSON.stringify(probe)+'\n');fs.writeFileSync(path.join(out,'wraith-probes.json'),probes)
const meta={sourceRevision:sv,sourceTree:tree,source:{wraiths:hash(fs.readFileSync(file('src/wraiths.js'))),air:hash(airSource),atlas:hash(fs.readFileSync(file('src/city/atlas.js'))),drive:hash(driveSource),view:hash(viewSource)},geometry:{near:nearGeo,far:farGeo,dust:{vertices:178,bytes:dustBytes.length,sha:hash(dustBytes),renderOrder:-2}},shaders,counts,orderedTapes:summaries,probe:{rows:probe.length,sha:hash(probes),realPrefixClockTicks:120,repeats:56,skipFresh:true}}
fs.writeFileSync(path.join(out,'wraith-source.json'),JSON.stringify(meta,null,2)+'\n')
console.log('ORIGINAL_THREE_REEF_WRAITH_PASS',JSON.stringify(meta))
