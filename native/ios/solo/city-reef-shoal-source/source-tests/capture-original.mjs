import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const [source,observer,tapes,priorPath,orderPath,out]=process.argv.slice(2)
const sha=b=>createHash('sha256').update(b).digest('hex'),read=p=>fs.readFileSync(p)
const pins={'src/fauna.js':'ef9e1c699340b46c1ae13c8df87e5fbb9ea4d15f41416dd4e07194fadf8ade69','src/city/air.js':'40acf9c6a2b9cd34ff415e9428f16111c21d87f966b2014b853d906e2565b78e','src/city/atlas.js':'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2','src/city/grid.js':'7a09c6a3b356edd5f78479f5f57216dbbaa451d8e4ad659297410563ee13b576','node_modules/three/src/math/MathUtils.js':'dcb68bacb1d970686b1f19504fbebbe2388b36494380cf946e375705789c90f4','node_modules/three/src/renderers/WebGLRenderer.js':'d0cee0351c6dab0d57e6de2ca2560378c69605ce3a85e6fb0f3912639e3c4c11','node_modules/three/src/renderers/webgl/WebGLRenderLists.js':'3139dfcd01675333266c02d853a768913318f353e694de39545aa50747d2011a','node_modules/three/src/renderers/webgl/WebGLState.js':'3f03085454dc7f6cb4a9d5120b2c8f4e895153f0b37c0e1d5e443030b65d64df'}
for(const [n,p]of Object.entries(pins))assert.equal(sha(read(join(source,n))),p,n)
assert.equal(sha(read(priorPath)),'8b5af4bced180dc004a789ca0e2239bae2741f3e9df19cf1a380a118fcd87fc3')
assert.equal(sha(read(orderPath)),'83003cde3b4caa389e85994dcbb1243f9c98be0e736969c6aa269f071f06fe9c')
const text=read(join(source,'src/fauna.js')).toString(),oText=read(join(observer,'src/fauna.js')).toString()
const p1='if(!whales.visible){scatter=0;return}',p2='scatter=T.MathUtils.damp(scatter,action,action>scatter?6:1.75,dt)',p3='        place(shoals,d+spread*5.2*drift,fx,fy,1.57+side*'
assert.equal(oText,text.replace(p1,'if(!whales.visible){scatter=0;globalThis.__shoalScatter(scatter,lastTime,dt,false);return}').replace(p2,p2+'\n    globalThis.__shoalScatter(scatter,lastTime,dt,true)').replace(p3,'        globalThis.__shoalIdentity(n,i,shoals.count)\n'+p3))
const load=n=>import(pathToFileURL(resolve(source,n)).href)
const [T,F,atlas,R,O]=await Promise.all([load('node_modules/three/build/three.module.js'),load('src/fauna.js'),load('src/city/atlas.js'),load('node_modules/three/src/renderers/webgl/WebGLRenderLists.js'),import(pathToFileURL(resolve(observer,'src/fauna.js')).href)])
assert.equal(T.REVISION,'187');assert.equal(atlas.reefCenter,840)
const air=read(join(source,'src/city/air.js')).toString()
for(const x of ['const at=(d,x,to)=>to.set(x*1.52,5,-d)','shoal.visible=presence>.002','diver.s=175+reefCenter-wrap(p.z+reefCenter)','diver.x=wrap(p.x)','diver.nitro=p.nitro||0','diver.airY=p.airY||0','shoal.position.set(p.x-wrap(p.x),0,p.z)','flock(diver,presence*.88,eco,false)'])assert(air.includes(x),x)
const math=read(join(source,'node_modules/three/src/math/MathUtils.js')).toString()
assert(math.includes('return ( 1 - t ) * x + t * y;')&&math.includes('return lerp( x, y, 1 - Math.exp( - lambda * dt ) );'))
const state=read(join(source,'node_modules/three/src/renderers/webgl/WebGLState.js')).toString()
assert(state.includes('gl.blendFuncSeparate( gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA );'))
const renderer=read(join(source,'node_modules/three/src/renderers/WebGLRenderer.js')).toString(),a=renderer.indexOf('\t\tfunction projectObject('),b=renderer.indexOf('\t\tfunction renderScene(',a)
assert(a>=0&&b>a);const project=new Function('currentRenderList','_frustum','_frustumArray','_vector4','_projScreenMatrix','objects','currentRenderState',renderer.slice(a,b)+'\nreturn projectObject;')
function engine(observed=false){
 const scene=new T.Scene(),group=new T.Group();scene.add(group)
 const clock={value:0},flow={value:0},u={clock,flow},update=(observed?O:F).makeFauna(group,u,(d,x,to)=>to.set(x*1.52,5,-d),true)
 assert(group.children.length===2);const whale=group.children[0],mesh=group.children[1]
 assert(whale.instanceMatrix.count===9&&mesh.instanceMatrix.count===160&&mesh.material.transparent&&mesh.material.blending===T.NormalBlending&&!mesh.material.premultipliedAlpha&&mesh.material.depthWrite&&mesh.material.depthTest&&mesh.material.depthFunc===T.LessEqualDepth&&mesh.material.side===T.DoubleSide&&mesh.material.forceSinglePass&&mesh.renderOrder===-5&&mesh.frustumCulled===false&&Object.keys(mesh.material.defines).length===0)
 return {scene,group,clock,flow,update,mesh,whale,history:{scatter:0,lastTime:0,dt:0,inner:false},ids:[]}
}
const init=engine(),g=init.mesh.geometry;
const p=g.attributes.position.array,uv=g.attributes.uv.array,pig=g.attributes.pigment.array,idx=g.index.array
assert(p instanceof Float32Array&&uv instanceof Float32Array&&pig instanceof Float32Array&&idx instanceof Uint16Array&&p.length===126&&uv.length===84&&pig.length===126&&idx.length===126)
const vb=Buffer.alloc(42*32),ib=Buffer.alloc(126*2)
for(let i=0;i<42;i++){for(let j=0;j<3;j++)vb.writeFloatLE(p[i*3+j],i*32+j*4);for(let j=0;j<2;j++)vb.writeFloatLE(uv[i*2+j],i*32+12+j*4);for(let j=0;j<3;j++)vb.writeFloatLE(pig[i*3+j],i*32+20+j*4)}
for(let i=0;i<126;i++)ib.writeUInt16LE(idx[i],i*2)
const h=Buffer.alloc(64);h.write('HWSHOAL1',0,'binary');for(const [i,n]of [1,42,126,32,64,64+vb.length,64+vb.length+ib.length].entries())h.writeUInt32LE(n,8+i*4)
const asset=Buffer.concat([h,vb,ib]);assert.equal(asset.length,1660)
fs.writeFileSync(join(out,'ReefShoal.assets.bin'),asset)
for(const [stage,t]of [['vert',init.mesh.material.vertexShader],['frag',init.mesh.material.fragmentShader]])fs.writeFileSync(join(out,'shoal.'+stage+'.glsl'),t)
g.computeBoundingSphere();const geoSphere=[...g.boundingSphere.center.toArray(),g.boundingSphere.radius]
const actual=JSON.parse(read(priorPath)),old=JSON.parse(read(orderPath)),oldMap=new Map(old.frames.map(f=>[f.route+':'+f.tick,f]))
const actionBytes=read(join(out,'source-action-history.json')),actions=JSON.parse(actionBytes)
assert(actions.rows===63055&&actions.numeric===882714&&actions.nonzero===0&&actions.maxAction===0&&actions.flowSource===0)
const list=new R.WebGLRenderList(),camera=new T.PerspectiveCamera(53,986/455,.23,915),vec=new T.Vector4(),frustum=new T.Frustum()
const rows=[],counts={real:0,synthetic:0,active:0,fish:0,words:0,orderRows:0,realOrderMatches:0,realOrderRows:0,denseMatches:0,denseUpdates:0,activeEcoMax:0,activeHighMax:0,nonzeroScatter:0,zeroNoAction:0,hidden:0,fullReset:0,clockReverse:0,gapReset:0,repeat:0}
function sourceUpdate(e,f,ob=false){
 const outer=f.depth>.002;e.group.visible=outer
 e.clock.value=f.time;e.flow.value=f.flow
 if(outer){
  e.group.position.set(f.x-atlas.wrap(f.x),0,f.z)
  if(ob){
   e.ids=[]
   globalThis.__shoalScatter=(scatter,lastTime,dt,inner)=>{e.history={scatter,lastTime,dt,inner}}
   globalThis.__shoalIdentity=(n,i,slot)=>{assert.equal(slot,e.ids.length);e.ids.push([n,i,slot])}
  }
  e.update({s:175+atlas.reefCenter-atlas.wrap(f.z+atlas.reefCenter),x:atlas.wrap(f.x),nitro:f.nitro,airY:f.airY},f.depth*.88,f.eco,false)
  if(ob){delete globalThis.__shoalScatter;delete globalThis.__shoalIdentity}
 }
 const n=outer&&e.mesh.visible?e.mesh.count:0
 assert(n<=160&&n%(f.eco?13:24)===0&&n<=(f.eco?65:120))
 if(n)assert(e.mesh.instanceMatrix.updateRanges.length===1&&e.mesh.instanceMatrix.updateRanges[0].start===0&&e.mesh.instanceMatrix.updateRanges[0].count===n*16)
 const bytes=Buffer.from(e.mesh.instanceMatrix.array.buffer,e.mesh.instanceMatrix.array.byteOffset,n*64)
 return {outer,n,bytes,group:outer?e.group.position.toArray():[0,0,0],ranges:n?e.mesh.instanceMatrix.updateRanges.map(q=>({...q})):[]}
}
const mv=(a,g)=>new T.Matrix4().multiplyMatrices(new T.Matrix4().fromArray(a.flat()),new T.Matrix4().makeTranslation(...g)).toArray()
function sample(e,o,f,real){
 const prevHistory={...o.history},a=sourceUpdate(e,f),b=sourceUpdate(o,f,true)
 assert.equal(a.outer,b.outer);assert.equal(a.n,b.n);assert.deepEqual(a.group,b.group);assert(a.bytes.equals(b.bytes));assert.deepEqual(a.ranges,b.ranges)
 assert(a.n===0||o.ids.length===a.n);assert(o.history.scatter>=0&&o.history.scatter<=1)
 const ids=a.n?o.ids:[]
 const outer=a.outer,active=a.n>0
 camera.position.fromArray(f.eye);camera.matrixWorldInverse.fromArray(f.view.flat());camera.matrixWorld.copy(camera.matrixWorldInverse).invert();camera.projectionMatrix.fromArray(f.projection.flat())
 e.scene.updateMatrixWorld(true)
 const clip=new T.Matrix4().fromArray(f.clip.flat());frustum.setFromProjectionMatrix(clip)
 list.init();project(list,frustum,null,vec,clip,{update:o=>o.geometry},{pushLight(){throw Error('unexpected source light')}})(e.scene,camera,0,true);list.finish();list.sort(null,null)
 const order=list.transparent.filter(r=>r.object===e.mesh).map(r=>({name:'shoal',order:r.renderOrder,z:r.z,count:r.object.count,sphere:[...r.object.boundingSphere.center.toArray(),r.object.boundingSphere.radius],variant:r.materialVariant}))
 assert.equal(order.length,active?1:0)
 if(real){
  const prev=oldMap.get(f.route+':'+f.tick),q=prev.transparent.filter(r=>r.layer==='shoal')
  assert.equal(order.length,q.length);if(active){assert.equal(order[0].order,q[0].order);assert.equal(order[0].count,q[0].count);assert.equal(order[0].z,q[0].z);assert.deepEqual(order[0].sphere.slice(0,3),q[0].cachedSphereCenter);assert.equal(order[0].variant,q[0].materialVariant);counts.realOrderRows++}
  counts.real++;counts.realOrderMatches++;assert(o.history.scatter===0)
 }else counts.synthetic++
 const modelView=mv(f.view,a.group)
 const cameraRaw=Buffer.alloc(48*8);[...f.view.flat(),...f.projection.flat(),...f.clip.flat()].forEach((v,j)=>cameraRaw.writeDoubleLE(v,j*8))
 const uniform=active?Buffer.alloc(144):Buffer.alloc(0)
 if(active)[...modelView,...f.projection.flat(),f.time,f.depth*.88,0,0].forEach((v,j)=>uniform.writeFloatLE(v,j*4))
 const r={real,route:f.route??null,tick:f.tick??null,label:f.label??null,sequence:f.sequence??null,x:f.x,z:f.z,time:f.time,depth:f.depth,nitro:f.nitro,airY:f.airY,flow:f.flow,eco:f.eco,outer,group:a.group,count:a.n,ids,matrix:a.bytes.toString('base64'),ranges:a.ranges,history:{...o.history},order,eye:f.eye,view:f.view,projection:f.projection,clip:f.clip,modelView,cameraRaw:cameraRaw.toString('base64'),uniform:uniform.toString('base64')}
 rows.push(r)
 counts.active+=active;counts.fish+=a.n;counts.words+=a.n*16;counts.orderRows+=order.length
 if(f.eco)counts.activeEcoMax=Math.max(counts.activeEcoMax,a.n);else counts.activeHighMax=Math.max(counts.activeHighMax,a.n)
 counts.nonzeroScatter+=o.history.scatter>0;counts.zeroNoAction+=real&&o.history.scatter===0;counts.hidden+=!outer
 if(outer&&f.depth*.88<=.05)counts.fullReset++
 if(outer&&f.time<prevHistory.lastTime)counts.clockReverse++
 if(outer&&f.time-prevHistory.lastTime>.5)counts.gapReset++
 if(outer&&f.time===prevHistory.lastTime)counts.repeat++
 // Original update ranges consumed by source draw only, preserving active
 // prefix. Sphere first-active cached on the original sparse projectObject sequence.
 if(active){e.mesh.instanceMatrix.clearUpdateRanges();o.mesh.instanceMatrix.clearUpdateRanges()}
 return r
}
for(const spec of actions.routes){
 const tapeBytes=read(join(tapes,spec.label+'.json'));assert.equal(sha(tapeBytes),spec.sourceTapeSHA);const tape=JSON.parse(tapeBytes)
 const bytes=read(join(out,spec.label+'.action.f64le'));assert.equal(sha(bytes),spec.actionSHA)
 const fps=new Map(actual.filter(f=>f.route===spec.label).map(f=>[f.tick,f])),sparse=engine(),observerEngine=engine(true),dense=engine()
 let time=0
 for(let k=0;k<=tape.rows.length;k++){
  if(k)time+=1/120
  const p=k?tape.rows[k-1].state:{x:0,z:127},depth=atlas.oceanDepth(p.x,p.z),f=fps.get(k)
  const base={x:p.x,z:p.z,time:time*.31,depth,nitro:bytes.readDoubleLE(k*16),airY:bytes.readDoubleLE(k*16+8),flow:0,eco:true}
  const d=sourceUpdate(dense,base);counts.denseUpdates++
  if(f){
   assert(f.x===p.x&&f.z===p.z&&Math.fround(depth)===Math.fround(f.palette[13])&&Math.fround(base.time)===Math.fround(f.material[12][1]))
   const row=sample(sparse,observerEngine,{...f,...base},true)
   assert(row.count===d.n&&row.matrix===d.bytes.toString('base64'),'scatter-zero real dense vs exact sparse original poses')
   counts.denseMatches++
  }
 }
}
function synthetic(x,z,time,depth,nitro,airY,flow,eco,label,sequence){
 const c=new T.PerspectiveCamera(53,986/455,.23,915);c.position.set(x+4,3.8,z+8);c.lookAt(x,2,z-30);c.updateMatrixWorld(true)
 const mat=m=>Array.from({length:4},(_,j)=>m.elements.slice(j*4,j*4+4))
 return {x,z,time,depth,nitro,airY,flow,eco,label,sequence,eye:c.position.toArray(),view:mat(c.matrixWorldInverse),projection:mat(c.projectionMatrix),clip:mat(new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))}
}
const histories=[
 ['wake',[[0,0,0,0,0,true],[.01,.003,1,1,0,true],[.02,.05/.88,1,0,0,true],[.03,.05/.88+1e-12,1,0,0,true],[.13,1,1,0,.4,true],[.23,1,.25,1,.7,false],[.23,1,0,0,.7,false],[.33,1,0,0,0,true],[.43,.001,0,0,0,true],[.48,1,0,0,0,true],[.98,1,1,0,.5,true],[1.480000001,1,1,0,.5,true],[1.49,.051,1,0,.3,true],[1.5,1,0,0,0,true],[1.6,1,1,0,.3,true],[1.61,.001,0,0,0,true],[2.5,1,0,0,0,true],[.5,1,1,0,0,true],[.6,1,0,2,1,false]]],
 ['hidden-gaps',[[0,1,0,0,0,true],[.1,1,1,0,.1,true],[.15,0,1,0,.5,true],[.48,0,0,0,.9,true],[.57,1,0,0,0,false],[.6,1,1,0,1,false],[.8,0,0,0,0,false],[1.1000001,1,0,0,0,false],[1.19,1,0,.3,.2,false],[1.2,.003,1,0,.1,false],[1.21,.002,0,0,0,false],[1.3,1,1,1,1,true]]]
]
for(const [name,seq]of histories){
 const e=engine(),o=engine(true)
 for(const [j,[t,d,n,a,flow,eco]]of seq.entries())sample(e,o,synthetic(0,-840,t,d,n,a,flow,eco,name+'/'+j,name),false)
}
for(const [x,z]of [[0,-840],[-60,-780],[60,-1020],[220,-610],[-220,-610],[3240,-840],[-1080,-840],[1080,-840],[0,-840+2160],[0,-840-2160],[0,1080],[0,-1080]]){
 for(const eco of [true,false]){
  const e=engine(),o=engine(true),seq='seam/'+[x,z,eco].join(',')
  sample(e,o,synthetic(x,z,0,1,0,0,0,eco,seq+'/0',seq),false)
  sample(e,o,synthetic(x,z,0.12,1,1,0,.7,eco,seq+'/1',seq),false)
 }
}
// Original group selection near exact station boundaries (d=-19,166 and
// n modulo sign), high/eco capacity, and negative periodic image.
for(const station of [175,196,215,258,301,344,387,430,473,1032])for(const offset of [-1e-10,0,1e-10]){
 const z=175-station+offset,e=engine(),o=engine(true),seq='station/'+station+'/'+offset
 sample(e,o,synthetic(0,z,12.34,1,0,0,.25,false,seq,seq),false)
}
assert(counts.real===62&&counts.denseMatches===62&&counts.denseUpdates===63055&&counts.nonzeroScatter>0&&counts.activeEcoMax>0&&counts.activeHighMax>0)
const fixture=Buffer.from(JSON.stringify(rows))
fs.writeFileSync(join(out,'shoal-source-frames.json'),fixture)
const meta={sourceRevision:'9c9b6057e748332cb172de3b7a96a4158debb9c6',sourceTree:'b6ee798ba74c022ec92094864d083bbe56fb7cd1',pins,observerSHA:sha(Buffer.from(oText)),actionSHA:sha(actionBytes),priorSHA:sha(read(priorPath)),independentOrderSHA:sha(read(orderPath)),asset:{bytes:asset.length,sha:sha(asset),vertices:42,stride:32,vbytes:vb.length,vsha:sha(vb),indices:126,ibytes:ib.length,isha:sha(ib),geoSphere},counts,fixtureSHA:sha(fixture)}
fs.writeFileSync(join(out,'shoal-source.json'),JSON.stringify(meta,null,2))
console.log('SHOAL_ORIGINAL_SOURCE_PASS',JSON.stringify(meta))
