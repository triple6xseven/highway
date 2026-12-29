// Feed the original source GLSL and exact moving sedan/truck mesh buffers
// to the GLES differential. Camera & weather sweeps below are test inputs.
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeCityTraffic} from '../../../../../src/city/traffic-view.js'
const root=fileURLToPath(new URL('../../../../../',import.meta.url)), out=resolve(process.argv[2])
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
for(const src of ['city/traffic-view','city/prop-geometry','city/paving','city/ocean','visibility','city/traffic','city/atlas','traffic-road-pose']){
 assert.equal(git('show',pin+':src/'+src+'.js'),fs.readFileSync(join(root,'src/'+src+'.js'),'utf8').trim())
}
const hash=x=>createHash('sha256').update(x).digest('hex')
const u={reach:{value:300},pcFullEffects:{value:true}},scene=new T.Scene(),update=makeCityTraffic(scene,u)
assert.equal(T.REVISION,'187')
const [sedan,truck]=scene.children,m=sedan.material
assert(m===truck.material&&m.side===T.DoubleSide&&m.depthWrite&&m.depthTest&&!m.transparent&&m.depthFunc===T.LessEqualDepth)
assert.equal(hash(m.vertexShader),'db8ccf1f7cea9c95b8ced3602dac91da9dd936aef747b551d39bb6375415081a')
assert.equal(hash(m.fragmentShader),'9dcf3a77bb49d171e5a6547b9954ae08a15544ffdfb1771232410fd6cb617485')
fs.mkdirSync(out,{recursive:true})
const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
const put=(f,b)=>fs.writeFileSync(join(out,f),b)
put('source.vert',m.vertexShader);put('source.frag',m.fragmentShader);put('three-colors.glsl',T.ShaderChunk.colorspace_pars_fragment)
const mats=new Map(),frustum=new T.Frustum(...Array.from({length:6},()=>new T.Plane(new T.Vector3(1,0,0),1e7)))
for(const z of [-900,0,900])for(const x of [-900,0,900])for(const time of [0,2,7,17,60]){
 update({time,player:{x,z}},frustum,false,false)
 for(const mesh of [sedan,truck])for(let i=0;i<mesh.count;i++){
   const words=Array.from(mesh.instanceMatrix.array.subarray(i*16,i*16+16))
   const key=words[3]+'/'+words[7];if(!mats.has(key))mats.set(key,words)
 }
}
assert.equal(mats.size,12,'source update must sample all six paints and both true brake values')
const models=[]
for(const [kind,mesh] of [sedan,truck].entries()){
 const {position:p,tint:t}=mesh.geometry.attributes, ix=mesh.geometry.index.array
 assert.deepEqual([p.count,ix.length],[kind?700:372,kind?1050:558])
 const vb=Buffer.alloc(p.count*16)
 for(let i=0;i<p.count;i++){raw(p.array).copy(vb,i*16,i*12,i*12+12);raw(t.array).copy(vb,i*16+12,i*4,i*4+4)}
 put('model'+kind+'.vb',vb);put('model'+kind+'.ib',raw(ix));models.push({vertices:p.count,indices:ix.length,vertexSHA:hash(vb),indexSHA:hash(raw(ix))})
}
const samples=[]
for(const model of mats.values())for(const [idx,delta] of [[0,[5,3,7]],[1,[-5,1.4,-7]],[2,[2,6,-3]]]){
 let kind=+(model[3]>3),middle=new T.Vector3(model[12],model[13]+1,model[14]),camera=new T.OrthographicCamera(-6,6,6,-6,.05,60)
 camera.position.copy(middle).add(new T.Vector3(...delta));camera.lookAt(middle);camera.updateMatrixWorld(true)
 const eye=camera.position.toArray(),projection=camera.projectionMatrix.toArray(),view=camera.matrixWorldInverse.toArray()
 for(const [weather,reach,storm,abyss] of [['clear',320,0,0],['fog',18,0.8,0],['water',35,.4,.7],['deep',48,1,1]]){
 samples.push({kind,idx,weather,model,eye,projection,view,vp:new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).toArray(),reach,storm,abyss})
 }
}
const palette=m.uniforms.trafficPaint.value.map(v=>v.toArray())
put('fixture.json',JSON.stringify({models,samples,palette}))
console.log(JSON.stringify({sourceMatrices:mats.size,draws:samples.length,models}))
