// Compact actual Stage source packet subset, no replay or rendering authority.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const [source,frames,witness,asset,out]=process.argv.slice(2)
assert(process.version==='v24.24.0'&&process.argv.length===7)
const sha=b=>createHash('sha256').update(b).digest('hex')
const pinned=(p,h)=>{const b=readFileSync(p);assert.equal(sha(b),h,p);return b}
const pins={'src/fauna.js':'ef9e1c699340b46c1ae13c8df87e5fbb9ea4d15f41416dd4e07194fadf8ade69','src/city/reef-wildlife.js':'5e9d96fc070a36c160befd6bddc5a0b4105e04680fcaaceb82870e438869fd52','src/city/atlas.js':'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2','src/lens.js':'cf2f5699ef65651abd224e373487305b1bf2b1dc4f871c43c0daa1e30f5c755d','node_modules/three/build/three.module.js':'104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341','node_modules/three/build/three.core.js':'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578','node_modules/three/src/renderers/shaders/ShaderChunk/colorspace_pars_fragment.glsl.js':'609ef2ba45f73b95a8980cb91b62b61d65581d75067e7c1e45b976aaa397052a'}
for(const [p,h] of Object.entries(pins))pinned(join(source,p),h)
const actual=JSON.parse(pinned(frames,'d8b524c9788a8a687212f88040977a1916a7eacde11131224106bf3acda0e332'))
const expected=JSON.parse(pinned(witness,'352fe274449afa34211c050f57e71b7b6eceb4662c98936749dbe1d22efd7909'))
const authored=JSON.parse(pinned(asset,'2293bdae0bedc9ac33d2927adf2b2c5a453c08ee29720c097f390df8d312e110'))
const pairs=expected.samples.filter(s=>s.actualStagePacket)
assert.equal(actual.length,46);assert.equal(pairs.length,46)
const indexed=new Map(pairs.map(s=>[s.label+':'+s.tick,s]))
assert.equal(indexed.size,46)
const word=x=>new Uint32Array(new Float32Array([x]).buffer)[0]
for(const f of actual){
 const s=indexed.get(f.route+':'+f.tick);assert(s&&f.sourceOnly)
 assert.equal(s.x,f.x);assert.equal(s.z,f.z);assert.equal(word(s.depth),word(f.palette[13]));assert.equal(word(s.time),word(f.material[12][1]))
}
const load=p=>import(pathToFileURL(resolve(source,p)).href)
const T=await load('node_modules/three/build/three.module.js'),{makeFauna}=await load('src/fauna.js')
assert.equal(T.REVISION,'187')
const g=new T.Group(),clock={value:0},u={clock,flow:{value:0}}
makeFauna(g,u,(d,x,to)=>to.set(x*1.52,5,-d),true)
const whale=g.children[0],mat=whale.material
assert(mat.defines.WHALE===1&&mat.side===T.DoubleSide&&mat.forceSinglePass&&mat.transparent&&mat.depthWrite&&mat.depthTest&&whale.renderOrder===-5&&mat.blending===T.NormalBlending&&!mat.premultipliedAlpha)
assert(!whale.frustumCulled)
for(const name of ['position','uv','pigment']){
 const a=whale.geometry.attributes[name],row=authored.mesh[name],b=Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength)
 assert.equal(a.count,row.count);assert.equal(a.itemSize,row.size);assert.equal(sha(b),row.sha256);assert.equal(b.toString('base64'),row.b64)
}
const idx=whale.geometry.index.array,b=Buffer.from(idx.buffer,idx.byteOffset,idx.byteLength)
assert.equal(sha(b),authored.mesh.index.sha256);assert.equal(b.toString('base64'),authored.mesh.index.b64)
const sourceVertex=mat.vertexShader,sourceFragment=mat.fragmentShader,transfer=T.ShaderChunk.colorspace_pars_fragment
// Standard Three ShaderMaterial GLSL3 aliases/prefix. Body unchanged.
const vertex='#version 300 es\nprecision highp float;\n#define WHALE 1\n#define attribute in\n#define varying out\nuniform mat4 modelViewMatrix,projectionMatrix;\nin vec3 position;in vec2 uv;in mat4 instanceMatrix;\n'+sourceVertex
const fragment='#version 300 es\nprecision highp float;\n#define WHALE 1\n#define varying in\nout vec4 outColor;\n#define gl_FragColor outColor\n'+transfer+'\n'+sourceFragment
const targets=[
 ['north-spine',0,'dormantOuter'],['north-spine',5488,'dormantFaunaThreshold'],['west-bridge',12869,'dormantOutOfRange'],
 ['north-spine',5533,'activeWeakFade'],['north-spine',5574,'activeMediumFade'],['north-spine',5691,'activeFullReefTopClip'],
 ['west-lateral',12783,'activeOtherCamera'],['east-glassline',10000,'activeBehindCamera'],['north-spine',12582,'activeBeyondFade']
]
const samples=[]
for(const [label,tick,control] of targets){
 const f=actual.find(x=>x.route===label&&x.tick===tick),s=indexed.get(label+':'+tick);assert(f&&s)
 const view=new T.Matrix4().fromArray(f.view.flat()),projection=new T.Matrix4().fromArray(f.projection.flat())
 const modelView=view.clone().multiply(new T.Matrix4().makeTranslation(...s.group))
 const glVM=Array.from(new Float32Array(modelView.elements)),glP=Array.from(new Float32Array(projection.elements))
 const metalP=projection.elements.map((n,i)=>i%4===2?(n+projection.elements[i+1])*.5:n)
 const metalProjection=Array.from(new Float32Array(metalP))
 const sourceWords=Array.from(s.words);assert.equal(sourceWords.length,s.count*16)
 const floats=new Float32Array(new Uint32Array(sourceWords).buffer)
 // Camera position/projection genuinely captured, not synthesized. The
 // pre-marker is a synthetic occlusion/order test, not a game object.
 let center=493
 if(s.count>0 && control.startsWith('active') && !['activeBehindCamera','activeBeyondFade'].includes(control)){
  const m=new T.Matrix4().fromArray(floats,0),p=new T.Vector3(0,0,0).applyMatrix4(m).applyMatrix4(modelView).applyMatrix4(projection)
  center=Math.max(16,Math.min(f.width-17,Math.round((p.x+1)*.5*f.width)))
 }
 const marker={left:center-8,width:16,nearDepth:.5,farDepth:.99995}
 samples.push({label,tick,control,owner:f.owner,width:f.width,height:f.height,x:s.x,z:s.z,time:s.time,depth:s.depth,
  group:s.group,sceneVisible:s.sceneVisible,count:s.count,originalInstanceWords:sourceWords,
  view:f.view.flat(),projection:f.projection.flat(),originalModelView:glVM,originalGLProjection:glP,metalProjection,clockDepth:[Math.fround(s.time),Math.fround(s.depth*.88),0,0],marker,sourceOnly:true})
}
assert.equal(samples.filter(s=>s.count===0).length,3);assert.equal(samples.filter(s=>s.count>0).length,6)
mkdirSync(out,{recursive:false})
const compact={assetSHA:'2293bdae0bedc9ac33d2927adf2b2c5a453c08ee29720c097f390df8d312e110',stageSHA:'d8b524c9788a8a687212f88040977a1916a7eacde11131224106bf3acda0e332',witnessSHA:'352fe274449afa34211c050f57e71b7b6eceb4662c98936749dbe1d22efd7909',sourcePins:pins,sourceMaterial:{side:mat.side,forceSinglePass:mat.forceSinglePass,transparent:mat.transparent,depthWrite:mat.depthWrite,depthTest:mat.depthTest,blend:mat.blending,premultipliedAlpha:mat.premultipliedAlpha,renderOrder:whale.renderOrder,frustumCulled:whale.frustumCulled},actualStagePackets:46,sourceVertexSHA:sha(Buffer.from(sourceVertex)),sourceFragmentSHA:sha(Buffer.from(sourceFragment)),originalTransferSHA:sha(Buffer.from(transfer)),vertexSHA:sha(Buffer.from(vertex)),fragmentSHA:sha(Buffer.from(fragment)),samples}
const compactBytes=Buffer.from(JSON.stringify(compact)+'\n')
for(const [name,value] of [['compact.json',compactBytes],['Vertex.glsl',vertex],['Fragment.glsl',fragment],['original-vertex.glsl',sourceVertex],['original-fragment.glsl',sourceFragment]])writeFileSync(join(out,name),value,{flag:'wx'})
console.log('REEF_WHALE_COMPACT_SOURCE_PASS',JSON.stringify({actualStagePackets:46,compactPackets:samples.length,actualVisibleIntent:4,selectedButDormant:2,gatedDormant:3,compactSHA:sha(compactBytes),vertexSHA:compact.vertexSHA,fragmentSHA:compact.fragmentSHA,originVertexSHA:compact.sourceVertexSHA,originFragmentSHA:compact.sourceFragmentSHA,renderOrder:whale.renderOrder,physicalDevice:false,noGPU:true}))
