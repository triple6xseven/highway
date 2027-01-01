// Original fixed reef fauna geometry and actual route source selection.
// No GPU/display authority, no pose injection, no product changes.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const [source,tapes,frames,out]=process.argv.slice(2);assert(process.version==='v24.24.0'&&process.argv.length===6)
const sha=b=>createHash('sha256').update(b).digest('hex')
const pins={'src/fauna.js':'ef9e1c699340b46c1ae13c8df87e5fbb9ea4d15f41416dd4e07194fadf8ade69','src/city/reef-wildlife.js':'5e9d96fc070a36c160befd6bddc5a0b4105e04680fcaaceb82870e438869fd52','src/city/grid.js':'7a09c6a3b356edd5f78479f5f57216dbbaa451d8e4ad659297410563ee13b576','src/city/atlas.js':'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2'}
for(const [f,h] of Object.entries(pins))assert.equal(sha(readFileSync(join(source,f))),h)
const load=p=>import(pathToFileURL(resolve(source,p)).href)
const T=await load('node_modules/three/build/three.module.js'),{makeFauna}=await load('src/fauna.js'),{reefCenter,wrap,oceanDepth}=await load('src/city/atlas.js'),{whalePockets}=await load('src/city/reef-wildlife.js');assert.equal(T.REVISION,'187')
const rawframes=readFileSync(frames);assert.equal(sha(rawframes),'d8b524c9788a8a687212f88040977a1916a7eacde11131224106bf3acda0e332')
const selected=JSON.parse(rawframes),samples=[],meshes=[],routeIDs=['north-spine','east-glassline','west-lateral','west-bridge'];let tested=0,active=0,routeMatched=0
function engine(){
 const scene=new T.Group(),clock={value:0},u={clock,flow:{value:0}},update=makeFauna(scene,u,(d,x,to)=>to.set(x*1.52,5,-d),true)
 assert.equal(scene.children.length,2);const whale=scene.children[0];assert.equal(whale.instanceMatrix.count,9)
 if(!meshes.length){const g=whale.geometry,rows={};for(const k of ['position','uv','pigment']){const a=g.attributes[k];assert(a.array instanceof Float32Array);const b=Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength);rows[k]={size:a.itemSize,count:a.count,sha256:sha(b),b64:b.toString('base64')}}
 const idx=g.index.array,b=Buffer.from(idx.buffer,idx.byteOffset,idx.byteLength);rows.index={count:idx.length,type:idx.constructor.name,sha256:sha(b),b64:b.toString('base64')};meshes.push(rows)}
 return {scene,clock,whale,update}
}
function word(x){const q=new Float32Array([x]);return new Uint32Array(q.buffer)[0]}
function sample(e,label,tick,x,z,time,depth,actual){
 const visible=depth>.002;e.scene.visible=visible
 if(visible){e.scene.position.set(x-wrap(x),0,z);e.clock.value=time;e.update({s:175+reefCenter-wrap(z+reefCenter),x:wrap(x),nitro:0,airY:0},depth*.88,true,false)}
 const n=visible&&e.whale.visible?e.whale.count:0
 const arr=e.whale.instanceMatrix.array,words=Array.from(new Uint32Array(arr.buffer,arr.byteOffset,n*16))
 assert(n<=6&&words.length===16*n)
 const row={label,tick,x,z,time,depth,sceneVisible:visible,group:visible?e.scene.position.toArray():[0,0,0],count:n,words,actualStagePacket:!!actual}
 samples.push(row);tested++;active+=n>0?1:0
}
for(const label of routeIDs){
 const tape=JSON.parse(readFileSync(join(tapes,label+'.json'))),e=engine(),fps=new Map(selected.filter(s=>s.route===label).map(s=>[s.tick,s]));let t=0
 for(let k=0;k<=tape.rows.length;k++){
  if(k)t+=1/120
  const p=k?tape.rows[k-1].state:{x:0,z:127},depth=oceanDepth(p.x,p.z),f=fps.get(k)
  if(f){assert.equal(f.x,p.x);assert.equal(f.z,p.z);assert.equal(word(f.palette[13]),word(depth));assert.equal(word(f.material[12][1]),word(t*.31));routeMatched++}
  if(f||k%60===0||k===tape.rows.length)sample(e,label,k,p.x,p.z,t*.31,depth,f)
 }
}
assert.equal(routeMatched,46)
// Separate synthetic source seam / closed shoal / wake controls. They do
// not represent original route ticks or native permission.
for(const x of [-3240,-1080.001,-1080,-352,-80,0,351,352,1079.999,1080,3240])for(const z of [-3000,-1390,-840,-290,0,1079.999,1080,1320]){const e=engine();sample(e,'seam-math-only',-1,x,z,19.5,oceanDepth(x,z),false)}
mkdirSync(out,{recursive:false})
const asset={mesh:meshes[0],pockets:whalePockets};
const a=JSON.stringify(asset)+'\n',b=JSON.stringify({routeMatched,tested,active,samples})+'\n'
writeFileSync(join(out,'whale-asset.generated.json'),a,{flag:'wx'})
writeFileSync(join(out,'whale-source-witness.json'),b,{flag:'wx'})
console.log(JSON.stringify({routeMatched,tested,active,assetSHA:sha(a),witnessSHA:sha(b),geometry:meshes[0].position.count,index:meshes[0].index.count,physicalDevice:false,noGPU:true}))
