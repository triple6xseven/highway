import assert from 'node:assert/strict'
import fs from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
const [root,priorPath,orderPath,glbPath,out]=process.argv.slice(2)
const sha=b=>createHash('sha256').update(b).digest('hex'),read=n=>fs.readFileSync(n)
const pins={'src/city/tide.js':'bebb1aad79f1aea4f6b4dbc32fbf60afedeb3de725acca163c8302bf471e3e5f','src/city/atlas.js':'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2','node_modules/three/src/renderers/WebGLRenderer.js':'d0cee0351c6dab0d57e6de2ca2560378c69605ce3a85e6fb0f3912639e3c4c11','node_modules/three/src/renderers/webgl/WebGLState.js':'3f03085454dc7f6cb4a9d5120b2c8f4e895153f0b37c0e1d5e443030b65d64df','node_modules/three/src/renderers/webgl/WebGLRenderLists.js':'3139dfcd01675333266c02d853a768913318f353e694de39545aa50747d2011a'}
for(const [n,p]of Object.entries(pins))assert.equal(sha(read(join(root,n))),p,n)
assert.equal(sha(read(priorPath)),'8b5af4bced180dc004a789ca0e2239bae2741f3e9df19cf1a380a118fcd87fc3')
assert.equal(sha(read(orderPath)),'f6a51aff4704670cd43c90db76471d461b535abbb0f00db5d11b3776093bc8ce')
assert.equal(sha(read(glbPath)),'76fd5761deea3b84b820663d5f41f97208d60b6f6c7ffe627020df8f56e68e51')
const load=n=>import(pathToFileURL(resolve(root,n)).href)
const [T,L,art,tide,atlas,R]=await Promise.all(['node_modules/three/build/three.module.js','node_modules/three/examples/jsm/loaders/GLTFLoader.js','src/island-assets.js','src/city/tide.js','src/city/atlas.js','node_modules/three/src/renderers/webgl/WebGLRenderLists.js'].map(load))
assert.equal(T.REVISION,'187');assert.equal(atlas.size,2160)
const glb=read(glbPath),islands=art.islandGeometry(await new L.GLTFLoader().parseAsync(Uint8Array.from(glb).buffer,''))
const rr=read(join(root,'node_modules/three/src/renderers/WebGLRenderer.js')).toString()
const p0=rr.indexOf('\t\tfunction projectObject('),p1=rr.indexOf('\t\tfunction renderScene(',p0)
assert(p0>=0&&p1>p0)
const project=new Function('currentRenderList','_frustum','_frustumArray','_vector4','_projScreenMatrix','objects','currentRenderState',rr.slice(p0,p1)+'\nreturn projectObject;')
const state=read(join(root,'node_modules/three/src/renderers/webgl/WebGLState.js')).toString()
assert(state.includes('gl.blendFuncSeparate( gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE );'))
function world(){
 const u={abyss:{value:0},tideTime:{value:0},resolution:{value:new T.Vector2(986,455)},reach:{value:305.76},horizonRange:{value:660.04}}
 const scene=new T.Scene(),update=tide.makeTide(scene,u,islands,()=>{})
 const group=scene.children[0],points=group.children[7],beam=group.children[8]
 assert(group.isGroup&&group.children.length===9&&points.isPoints&&beam.isMesh)
 for(const o of [points,beam])assert(o.material.transparent&&o.material.blending===T.AdditiveBlending&&!o.material.premultipliedAlpha&&o.material.depthTest&&o.material.depthFunc===T.LessEqualDepth&&!o.material.depthWrite&&o.material.forceSinglePass&&o.frustumCulled===false)
 assert(points.renderOrder===12&&points.material.side===T.FrontSide&&beam.renderOrder===0&&beam.material.side===T.DoubleSide)
 return {scene,update,u,group,points,beam}
}
const w=world(),p=w.points.geometry.attributes.position.array,s=w.beam.geometry.attributes.position.array,uv=w.beam.geometry.attributes.uv.array,ix=w.beam.geometry.index.array
assert(p instanceof Float32Array&&p.length===4200&&s instanceof Float32Array&&s.length===816&&uv instanceof Float32Array&&uv.length===544&&ix instanceof Uint16Array&&ix.length===408)
const points=Buffer.alloc(p.length*4),shafts=Buffer.alloc(272*20),indices=Buffer.alloc(ix.length*2)
for(let i=0;i<p.length;i++){assert.equal(p[i],Math.fround(atlas.hash(1403+i*37)));points.writeFloatLE(p[i],i*4)}
for(let i=0;i<272;i++){for(let j=0;j<3;j++)shafts.writeFloatLE(s[i*3+j],i*20+j*4);for(let j=0;j<2;j++)shafts.writeFloatLE(uv[2*i+j],i*20+12+j*4)}
for(let i=0;i<ix.length;i++)indices.writeUInt16LE(ix[i],i*2)
const header=Buffer.alloc(64);header.write('HWTIDE1\0',0,'binary')
for(const [i,n]of [1,1400,272,408,64,64+points.length,64+points.length+shafts.length,64+points.length+shafts.length+indices.length].entries())header.writeUInt32LE(n,8+i*4)
const asset=Buffer.concat([header,points,shafts,indices]);assert.equal(asset.length,23120)
fs.writeFileSync(join(out,'ReefParticulate.assets.bin'),asset)
for(const [name,o]of [['plankton',w.points],['shafts',w.beam]])for(const [stage,text]of [['vert',o.material.vertexShader],['frag',o.material.fragmentShader]])fs.writeFileSync(join(out,name+'.'+stage+'.glsl'),text)
w.points.geometry.computeBoundingSphere();w.beam.geometry.computeBoundingSphere();w.beam.geometry.computeBoundingBox()
const sph=o=>[...o.geometry.boundingSphere.center.toArray(),o.geometry.boundingSphere.radius]
const pointSphere=sph(w.points),beamSphere=sph(w.beam),bounds=[...w.beam.geometry.boundingBox.min.toArray(),...w.beam.geometry.boundingBox.max.toArray()]
const minMax=[]
for(let i=0;i<68;i++){const b=2.3+6*atlas.hash(i+673);for(const [a,t]of [[-1,0],[1,0],[1,1],[-1,1]])minMax.push(a*b*(1-.42*t)*.3-t*8)}
const offsets=[Math.min(0,...minMax),Math.max(0,...minMax)]
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)},clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),fract=x=>x-Math.floor(x)
const mix=(a,b,t)=>a+(b-a)*t
function model(m,r){const v=new T.Vector4(...r).applyMatrix4(new T.Matrix4().fromArray(m.flat()));return v.toArray()}
function pointProbe(k,f){
 const [x,id,z]=[p[3*k],p[3*k+1],p[3*k+2]],t=f.tide,bubble=z>=.73?1:0,speed=.018+.043*id+.059*bubble,age=fract(id+t*speed)
 const world=[48*x+.75*Math.cos(t*.72+id*325),21*age-.3,48*z+Math.sin(id*137+t*.83)]
 world[0]+=48*Math.floor((f.eye[0]-world[0])/48+.5);world[2]+=48*Math.floor((f.eye[2]-world[2])/48+.5)
 const mv=model(f.view,[...world,1]),clip=model(f.projection,mv),d=Math.hypot(...mv.slice(0,3))
 const weight=smooth(.71,2.4,d)*(1-smooth(12,23,d))*smooth(0,.13,age)*(1-smooth(.77,1,age)),r=.01+.018*x+bubble*(.018+.046*id),ring=f.sonar[3]*Math.max(0,1-Math.abs(Math.hypot(world[0]-f.sonar[0],world[2]-f.sonar[1])-f.sonar[2])*.1)
 const size=clamp(r*f.height*f.projection[1][1]/Math.max(1,-mv[2]),1,41)
 const hue=(id>=.95?[.87,.41,1]:[.29,.82,1]).map(a=>a*f.depth*weight*(.4+.22*Math.sin(t*2.6+id*599)+.46*ring+.18*f.choir))
 return {id:k,values:[...world,...mv,...clip,d,age,bubble,weight,ring,size,...hue]}
}
function beamProbe(k,f){
 const ID=Math.floor(k/4),v=[s[k*3],s[k*3+1],s[k*3+2]],tile=[uv[k*2],uv[k*2+1]],phase=ID*51.35+f.tide*.68
 v[2]+=2160*Math.floor((f.eye[2]-v[2])/2160+.5)
 v[0]+=Math.sin(phase)*(1.43-tile[1])
 const d=Math.hypot(...v.map((q,j)=>q-f.eye[j])),strength=(.61+.28*Math.cos(phase*.86))*(1-smooth(58,147,d))*smooth(3,16,d),clip=model(f.projection,model(f.view,[...v,1]))
 return {id:k,values:[...v,...clip,d,strength,...tile]}
}
function fragmentProbe(x,y,bubble){
 const u=x*2-1,v=y*2-1,r=Math.hypot(u,v),glow=1-smooth(.01,.87,r),rim=(1-smooth(.04,.2,Math.abs(r-.73)))*.61,sparkle=1-smooth(0,.4,Math.hypot(u+.34,v+.46))
 return {x,y,bubble,alpha:mix(glow,.08*glow+rim+sparkle,bubble)}
}
const original=JSON.parse(read(priorPath)),old=JSON.parse(read(orderPath)),oldMap=new Map(old.frames.map(f=>[f.route+':'+f.tick,f]))
const list=new R.WebGLRenderList(),camera=new T.PerspectiveCamera(53,986/455,.23,915),frustum=new T.Frustum(),vec=new T.Vector4()
const records=[],counts={real:0,synthetic:0,visible:0,pointDraws:0,pointRows:0,beamDraws:0,beamIndices:0,actualOrderMatches:0,pointProbes:0,beamProbes:0,culledQuads:0,events:0}
function sample(f,eco,reduced,depth,time,events,real){
 camera.position.fromArray(f.eye);camera.matrixWorldInverse.fromArray(f.view.flat());camera.matrixWorld.copy(camera.matrixWorldInverse).invert();camera.projectionMatrix.fromArray(f.projection.flat())
 const clip=new T.Matrix4().fromArray(f.clip.flat());frustum.setFromProjectionMatrix(clip)
 const {u,update,scene,group,points,beam}=w
 u.abyss.value=depth;u.tideTime.value=time*(reduced?.31:1);u.resolution.value.set(f.width,f.height)
 update({player:{x:f.x,z:f.z},time,events},camera.position,frustum,eco,reduced)
 const visible=group.visible;assert.equal(visible,depth>.003)
 const pointCount=visible?points.geometry.drawRange.count:0
 assert.equal(pointCount,visible?(reduced?118:eco?304:1400):0)
 const beamDraw=visible&&beam.visible,first=beamDraw?beam.geometry.drawRange.start:0,num=beamDraw?beam.geometry.drawRange.count:0
 assert(!eco||!beamDraw);assert(first%6===0&&num%6===0&&first>=0&&first+num<=408)
 scene.updateMatrixWorld(true)
 list.init();project(list,frustum,null,vec,clip,{update:o=>o.geometry},{pushLight(){throw Error('unexpected source light')}})(scene,camera,0,true);list.finish();list.sort(null,null)
 const order=list.transparent.filter(row=>row.object===points||row.object===beam).map(row=>({name:row.object===points?'plankton':'shafts',order:row.renderOrder,z:row.z,count:row.geometry.drawRange.count,sphere:sph(row.object)}))
 assert.deepEqual(order.map(z=>z.name),[...(beamDraw?['shafts']:[]),...(pointCount?['plankton']:[])])
 if(real){
  const prev=oldMap.get(f.route+':'+f.tick);assert(prev&&prev.tide===visible)
  const prior=prev.transparent.filter(o=>['plankton','shafts'].includes(o.layer))
  assert.equal(prior.length,order.length)
  for(const [i,row]of order.entries()){assert.equal(row.name,prior[i].layer);assert.equal(row.order,prior[i].order);assert.equal(row.count,prior[i].count);assert.equal(row.z,prior[i].z);assert.deepEqual(row.sphere.slice(0,3),prior[i].cachedSphereCenter)}
  counts.real++;counts.actualOrderMatches++
 }else counts.synthetic++
 const r={real,route:f.route??null,tick:f.tick??null,label:f.label??null,x:f.x,z:f.z,eye:f.eye,view:f.view,projection:f.projection,clip:f.clip,width:f.width,height:f.height,depth,time,tide:u.tideTime.value,eco,reduced,visible,pointCount,beamDraw,first,num,sonar:u.sonar.value.toArray(),choir:u.choirChord.value,order}
 r.pointProbes=pointCount?[0,1,7,37,117,118,303,304,1399,pointCount-1].filter((k,i,a)=>k<pointCount&&a.indexOf(k)===i).map(k=>pointProbe(k,r)):[]
 r.beamProbes=[]
 if(beamDraw)for(const k of [first/6*4,first/6*4+1,first/6*4+2,first/6*4+3,(first+num)/6*4-1])if(!r.beamProbes.some(q=>q.id===k))r.beamProbes.push(beamProbe(k,r))
 // Source-safe cull evidence: every omitted quad in non-Eco visible
 // source has all four actual animated shader vertices beyond reach.
 if(visible&&!eco){for(let q=0;q<68;q++)if(!beamDraw||q*6<first||q*6>=first+num){
  for(let j=0;j<4;j++)assert(beamProbe(q*4+j,r).values[7]>=147,'omitted animated quad contributes')
  counts.culledQuads++
 }}
 counts.visible+=visible;counts.pointDraws+=pointCount>0;counts.pointRows+=pointCount;counts.beamDraws+=beamDraw;counts.beamIndices+=num;counts.pointProbes+=r.pointProbes.length;counts.beamProbes+=r.beamProbes.length;counts.events+=r.sonar[3]>0
 records.push(r)
}
const gardenPath='/tmp/hwy-city-reef-garden91/captures/garden-manta-source-frames.json',gardenBytes=read(gardenPath);assert.equal(sha(gardenBytes),'5f78816aee4f8cd9016ef3e972a0f432a06ce15fd8b2c2c468a274c30bc98906');const gardenFrames=JSON.parse(gardenBytes)
let route='',time=0,last=0
for(const f of original){
 if(route!==f.route){route=f.route;time=0;last=0}
 for(let i=last;i<f.tick;i++)time+=1/120
 last=f.tick
 // Exact raw prior source depth is regenerated from the original reef
 // field via actual source garden frame capture; source palette p13 Float32
 // only is insufficient near branch boundaries.
 const g=gardenFrames.find(g=>g.real&&g.route===f.route&&g.tick===f.tick)
 assert(g&&g.time===time&&Math.fround(g.depth)===Math.fround(f.palette[13]))
 sample(f,true,true,g.depth,time,undefined,true)
}
function synthetic(x,y,z,lookX,lookZ,width,height,label){
 const c=new T.PerspectiveCamera(53,width/height,.23,915);c.position.set(x,y,z);c.lookAt(lookX,y-1,lookZ);c.updateMatrixWorld(true)
 const v=c.matrixWorldInverse.toArray(),p=c.projectionMatrix.toArray(),c0=new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse).toArray()
 const mat=a=>Array.from({length:4},(_,j)=>a.slice(j*4,j*4+4))
 return {x,z,eye:[x,y,z],width,height,label,view:mat(v),projection:mat(p),clip:mat(c0)}
}
for(const [x,y,z]of [[0,2.32,-244],[0,20,-385],[0,2.32,-713],[36,25,-470],[110,32,-400],[-130,0,-610],[205,3,-470],[0,180,-470],[0,4,-244-2160],[0,4,-713+2160],[2160,4,-470],[0,4,-470+1080],[0,4,-470-1080],[0,4,-470+1080+.0001]]){
 for(const [eco,reduced]of [[true,true],[true,false],[false,true],[false,false]]){
  const f=synthetic(x,y,z,x,z-90,986,455,'quality/mode/'+[x,y,z,eco,reduced].join(','))
  sample(f,eco,reduced,1,27.345,undefined,false)
 }
}
for(const depth of [0,.003,.00300000000001,.004,.05,.5,1]){
 const f=synthetic(0,4,-470,0,-560,455,986,'threshold/'+depth)
 sample(f,false,false,depth,0.081,undefined,false)
}
for(const [x,z]of [[23.999999,23.999999],[24,24],[24.000001,24.000001],[2160.2,-2184],[-2160.2,2184],[0,-470]]){
 const f=synthetic(x,2.5,z,x,z-30,1024,512,'wrap/'+x+','+z)
 sample(f,true,false,1,130.23,undefined,false)
}
// Genuine original source choir/sonar event update (not live Stage scope).
const notes=atlas.eventById.choir.gates
for(const age of [0,.19,.4,.67,1.35,2.27,3.4,3.400001]){
 const time=100,n=notes[4],pulses=[];for(const note of notes)pulses[note.index]=-Infinity;pulses[n.index]=time-age
 const f=synthetic(n.x,4,n.z,n.x,n.z-30,986,455,'choir/'+age)
 sample(f,false,false,1,time,{enabled:true,pulses},false)
}
const fragments=[]
for(const x of [0,.13,.33,.5,.67,.87,1])for(const y of [0,.27,.5,.73,1])for(const bubble of [0,1])fragments.push(fragmentProbe(x,y,bubble))
const fixture=Buffer.from(JSON.stringify({records,fragments}))
fs.writeFileSync(join(out,'particulate-source-frames.json'),fixture)
const assets={bytes:asset.length,sha:sha(asset),points:{count:1400,stride:12,bytes:points.length,sha:sha(points),sphere:pointSphere},shafts:{vertices:272,indices:408,stride:20,vertexBytes:shafts.length,indexBytes:indices.length,vsha:sha(shafts),isha:sha(indices),bounds,offsets,sphere:beamSphere}}
const meta={sourceRevision:'9c9b6057e748332cb172de3b7a96a4158debb9c6',sourceTree:'b6ee798ba74c022ec92094864d083bbe56fb7cd1',pins,sourceCameraSHA:sha(read(priorPath)),independentOrderSHA:sha(read(orderPath)),gardenSourceSHA:sha(read('/tmp/hwy-city-reef-garden91/captures/garden-manta-source-frames.json')),assets,counts,fragmentProbes:fragments.length,fixtureSHA:sha(fixture)}
fs.writeFileSync(join(out,'particulate-source.json'),JSON.stringify(meta,null,2))
console.log('REEF_PARTICULATE_SOURCE_PASS',JSON.stringify(meta))
