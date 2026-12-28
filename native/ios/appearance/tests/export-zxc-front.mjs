// Source-only GLB authoring export. The native mesh decoder is deliberately
// not claimed; current catalog admits this only as a glTF import resource.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {makeCar} from '../../../../src/cars.js'
import {fitPart,partAt,kitValue} from '../../../../src/body-kit.js'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../../..')
const output=resolve(process.argv[2]), seed=JSON.parse(readFileSync(process.argv[3]))
const pin='2bb35b1ea71b80acae63d5effbf8e616adc08274'
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const tree=execFileSync('git',['rev-parse','HEAD:src'],{cwd:root}).toString().trim()
assert.equal(tree,'bdbde5d7dbbece7035d350a02891de8e59e17daf','original source tree changed')
assert.equal(sha(readFileSync(join(root,'package-lock.json'))),'d56ae584a1dfb1f743fa39e8b6eb91e8e43081081ae04bcea1bfbcc517a22f2b')
assert.equal(T.REVISION,'187')
assert.equal(seed.assets.find(a=>a.id==='vehicle.zxc-mobile').legacyRegistryID,31)
assert.equal(seed.assets.find(a=>a.id==='vehicle.zxc-mobile').source.revision,pin)
const inputs=['src/cars.js','src/body-kit.js','src/body-front.js','src/body-kit-code.js','src/tidal-aero.js','src/coachwork-sills.js','src/body-arches.js','src/body-rear.js','src/coachwork-wing.js','package-lock.json'].map(path=>{
  const bytes=readFileSync(join(root,path))
  return {path,sha256:sha(bytes),bytes:bytes.length}
})
// GLTFExporter uses the browser FileReader for Blob assembly. Node's Blob
// provides the identical bytes; no image, external request or new dependency.
globalThis.FileReader=class {
  readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.()})}
}
// Float16BufferAttribute.getComponent exposes raw half words on Three r187.
// The shader-facing getX/Y/Z/W methods decode them, as the original material
// exporter does. Never upload half bit patterns as numeric float finish.
const getters=['getX','getY','getZ','getW']
const arr=(attr,i)=>Array.from({length:attr.itemSize},(_,c)=>Math.fround(attr[getters[c]](i)))
const body=car=>car.children[0].children[0].geometry
const car=makeCar(0xc2cbd8,'hero',31,{},true)
const stock=body(car), baseV=stock.attributes.position.count,baseI=stock.index.count
const slots=['front','skirts','arches','rear','wing'],max=[5,4,4,5,5]
const rows=[],choices=[]
const expectedCuts=[12312,12486,26184,26358]
assert.deepEqual(stock.userData.wingCuts,expectedCuts)
const keptStock=Array.from(stock.index.array).filter((_,i)=>!expectedCuts.some((a,j)=>j%2===0&&i>=a&&i<expectedCuts[j+1]))
const stockWithoutWing=new stock.index.array.constructor(keptStock)
const goldenBytes=readFileSync(join(root,'native/ios/renderer/assets/ZxcMobile.json'))
const golden=JSON.parse(goldenBytes)
const baseArtifact=seed.artifacts.find(a=>a.id==='zxc.base')
assert.equal(sha(goldenBytes),baseArtifact.sha256)
car.userData.drive(0,0,0,0,0,0);car.updateMatrixWorld(true)
const mesh=car.children[0].children[0]
const packedCuts=[], sourcePosition=stock.attributes.position,finish=stock.attributes.finish
let packedIndex=0,omitted=0
for(let i=0;i<baseI;i+=3){
  const tri=[0,1,2].map(j=>stock.index.getX(i+j))
  const tags=tri.map(k=>finish.getW(k)),points=tri.map(k=>new T.Vector3().fromBufferAttribute(sourcePosition,k).applyMatrix4(mesh.matrixWorld))
  const degenerate=points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).lengthSq()===0
  if(tags.every(t=>t===4)||degenerate){omitted++;continue}
  assert(!tags.includes(4))
  for(let j=0;j<3;j++)assert.deepEqual(golden.vertices[golden.indices[packedIndex+j]].slice(0,3),points[j].toArray().map(Math.fround),'native stock body map')
  if(expectedCuts.some((a,j)=>j%2===0&&i>=a&&i<expectedCuts[j+1])){
    if(packedCuts.length&&packedCuts.at(-1)===packedIndex)packedCuts[packedCuts.length-1]+=3
    else packedCuts.push(packedIndex,packedIndex+3)
  }
  packedIndex+=3
}
assert.equal(packedIndex,45948);assert.equal(omitted,96)
assert.deepEqual(packedCuts,[12198,12372,25956,26130])
const wheels=[]
car.traverse(o=>{if(o.isInstancedMesh&&o.geometry.attributes.finish)wheels.push(o)})
assert.equal(wheels.length,1);assert.equal(wheels[0].count,4)
const matrix=new T.Matrix4()
const wheelMatrices=()=>Array.from({length:4},(_,i)=>{wheels[0].getMatrixAt(i,matrix);return matrix.toArray()})
const wheelStock=wheelMatrices()
const stance=[0,.028,.067,.073,.067]
const localTuple=(g,i,verifyHalf)=>{
  const finish=g.attributes.finish,channels=arr(finish,i)
  if(verifyHalf){
    assert(finish.isFloat16BufferAttribute)
    assert.deepEqual(channels,Array.from({length:4},(_,k)=>Math.fround(T.DataUtils.fromHalfFloat(finish.array[i*4+k]))))
    assert(channels.slice(0,3).every(v=>v>=0&&v<=2)&&((channels[3]>=-2&&channels[3]<=3)||channels[3]===6),'invalid shader finish')
  }
  return [...arr(g.attributes.position,i),...arr(g.attributes.normal,i),...channels]
}
function snapshot(code,verifyHalf=false){
  car.userData.customize(0xc2cbd8,false,0xffffff,'',code)
  const actual=body(car),wing=partAt(code,4),arch=partAt(code,2)
  for(const attr of ['position','normal','finish']){
    const a=actual.attributes[attr].array,b=stock.attributes[attr].array
    assert.deepEqual(a.subarray(0,b.length),b)
  }
  const prefix=wing===0?stock.index.array:stockWithoutWing
  assert.deepEqual(actual.index.array.subarray(0,prefix.length),prefix)
  const count=actual.attributes.position.count-baseV
  const ix=Array.from(actual.index.array.subarray(prefix.length),v=>v-baseV)
  assert(count>=0&&count<10000&&ix.length%3===0&&ix.every(v=>v>=0&&v<count))
  const tuples=Array.from({length:count},(_,i)=>localTuple(actual,baseV+i,verifyHalf))
  // Wheels shift visually only. Original steer/spin zero transforms remain
  // otherwise identical; the runtime steering solver remains integrator-owned.
  const observed=wheelMatrices(),offset=stance[arch]
  const expected=wheelStock.map((m,i)=>m.map((v,k)=>k===12?Math.fround((i<2?.849:.87)+offset)*(i%2===0?-1:1):v))
  assert.deepEqual(observed,expected,'wheel visual stance '+code)
  return {tuples,ix,observed}
}
const tupleIDs=new Map()
function ids(tuples,allowNew){
  return tuples.map(t=>{const key=t.join(',');let id=tupleIDs.get(key);if(id===undefined){
    assert(allowNew,'unexpected source tuple');id=tupleIDs.size;tupleIDs.set(key,id)
  }return id})
}
const faces=(tuples,ix,allowNew)=>{const a=ids(tuples,allowNew),f=[];for(let i=0;i<ix.length;i+=3)f.push(a[ix[i]]+','+a[ix[i+1]]+','+a[ix[i+2]]);return f}
const faceByChoice=new Map()
let compositions=0,triangles=0
try {
  assert.deepEqual(snapshot(0).observed,wheelStock)
  for(let slot=0;slot<5;slot++)for(let part=0;part<=max[slot];part++){
    const code=fitPart(0,slot,part)
    assert.equal(partAt(code,slot),part)
    const {tuples,ix,observed}=snapshot(code,true)
    const slotName=slots[slot],id=tuples.length?'vehicle.zxc-mobile.'+slotName+'.part-'+part:null
    choices.push({slot,part,code,assetID:id,removeFactoryWing:slot===4&&part!==0,wheelXMetres:observed.map(m=>m[12])})
    faceByChoice.set(slot+':'+part,faces(tuples,ix,true))
    if(!id){assert.equal(ix.length,0);assert(part===0||slot===4&&part===1);continue}
    assert(tuples.flat().every(Number.isFinite)&&ix.length>0&&tuples.length<3000)
    const bounds={min:[0,1,2].map(k=>Math.min(...tuples.map(t=>t[k]))),max:[0,1,2].map(k=>Math.max(...tuples.map(t=>t[k])))}
    rows.push({slot,slotName,part,code,tuples,ix,bounds})
  }
  // Exhaustive original composition, not a synthetic product assumption:
  // every authored source kit must equal the multiset of independently
  // exported triangles (preserve winding and duplicate counts), with the
  // correct untouched/removed stock prefix and real visual wheel placement.
  for(let raw=0;raw<0x100000;raw++)if(kitValue(raw)===raw){
    const {tuples,ix}=snapshot(raw)
    const expected=slots.flatMap((_,slot)=>faceByChoice.get(slot+':'+partAt(raw,slot))).sort()
    const actual=faces(tuples,ix,false).sort()
    assert.deepEqual(actual,expected,'composed body '+raw)
    compositions++;triangles+=actual.length
  }
  car.userData.customize(0xc2cbd8,false,0xffffff,'',0)
  assert.equal(body(car),stock)
} finally {car.userData.release()}
assert.equal(compositions,5400)
assert.equal(choices.length,28);assert.equal(rows.length,22)
assert.equal(new Set(rows.map(r=>sha(JSON.stringify([r.tuples,r.ix])))).size,22)
const summary=[]
for(const version of ['a','b']){
  const catalog=structuredClone(seed),dir=join(output,version)
  mkdirSync(dir,{recursive:true})
  for(const artifact of seed.artifacts){
    const from=join(root,artifact.originPath),to=join(dir,artifact.packagePath)
    assert.equal(sha(readFileSync(from)),artifact.sha256)
    mkdirSync(dirname(to),{recursive:true});copyFileSync(from,to)
  }
  for(const r of rows){
    const id='vehicle.zxc-mobile.'+r.slotName+'.part-'+r.part,selector=r.slotName+'-part-'+r.part
    const order=r.tuples.map((_,i)=>version==='a'?i:r.tuples.length-1-i)
    const remap=new Map(order.map((i,j)=>[i,j]))
    const tuples=order.map(i=>r.tuples[i]),indices=r.ix.map(i=>remap.get(i))
    const g=new T.BufferGeometry()
    const attr=(name,start,end)=>g.setAttribute(name,new T.Float32BufferAttribute(tuples.flatMap(t=>t.slice(start,end)),end-start))
    attr('position',0,3);attr('normal',3,6);attr('_finish',6,10)
    // The real finish tag remains a custom attribute, NOT invented PBR.
    // Generic glTF viewers have no game finish shader; material is a carrier.
    g.setIndex(new T.Uint16BufferAttribute(indices,1))
    const material=new T.MeshStandardMaterial({name:'legacy-finish-import',side:T.DoubleSide})
    const mesh=new T.Mesh(g,material);mesh.name=selector
    const scene=new T.Scene();scene.add(mesh)
    const glb=await new GLTFExporter().parseAsync(scene,{binary:true})
    const parsed=await new GLTFLoader().parseAsync(glb,'')
    const decoded=parsed.scene.getObjectByName(selector).geometry
    assert.deepEqual(Array.from(decoded.index.array),indices)
    const recovered=Array.from({length:tuples.length},(_,i)=>[...arr(decoded.attributes.position,i),...arr(decoded.attributes.normal,i),...arr(decoded.attributes._finish,i)])
    // Exact geometry, source linear finish coefficients and normals on the
    // same original triangles, even when vertex order changes completely.
    assert.deepEqual(recovered,tuples)
    assert.deepEqual(indices.map(i=>recovered[i]),r.ix.map(i=>r.tuples[i]))
    const path='vehicles/zxc-mobile/'+r.slotName+'/part-'+r.part+'.glb',out=join(dir,path)
    mkdirSync(dirname(out),{recursive:true});writeFileSync(out,Buffer.from(glb))
    const artifact={id:'zxc.'+r.slotName+'.part-'+r.part,originPath:path,packagePath:path,format:'blender-glb-v2',sha256:sha(Buffer.from(glb)),bytes:glb.byteLength}
    catalog.artifacts.push(artifact)
    const m={id:r.slotName,selector,materialId:'legacy-finish',meshContract:'gltf-node-import-v2',artifactIds:[artifact.id],vertexCount:tuples.length,indexCount:indices.length,vertexStrideBytes:40,indexBytes:2,estimateBasis:'source-decoded',attributes:['position-f32x3','normal-f32x3','finish-f32x4'],restBounds:r.bounds}
    catalog.assets.push({id,assetClass:'vehicle',source:{kind:'game-bake',revision:pin,inputs,receipts:[]},deformation:'child-transforms',restBounds:r.bounds,pivots:[{id:'root',position:[0,0,0]}],collision:{mode:'none'},materials:[{id:'legacy-finish',model:'legacy-analytic',alphaMode:'opaque',doubleSided:true,shaderContract:'zxc.dry.opaque',textureBindings:[]}],textures:[],lods:[{id:'authored',minProjectedPixels:0,restBounds:r.bounds,meshes:[m],textureIds:[],budget:{geometryBytes:m.vertexCount*40+m.indexCount*2,textureBytes:0}}]})
    summary.push({version,slot:r.slot,part:r.part,code:r.code,id,vertices:m.vertexCount,triangles:m.indexCount/3,sha256:artifact.sha256,bytes:artifact.bytes})
    g.dispose();material.dispose();decoded.dispose()
  }
  writeFileSync(join(dir,'catalog.json'),JSON.stringify(catalog,null,2)+'\n')
}
for(let i=0;i<rows.length;i++)assert.notEqual(summary[i].sha256,summary[i+rows.length].sha256)
writeFileSync(join(output,'receipt.json'),JSON.stringify({sourceRevision:pin,sourceTree:tree,sourceInputs:inputs,baseSHA256:baseArtifact.sha256,sourceWingCuts:expectedCuts,packedWingCuts:packedCuts,packedBodyIndexCount:packedIndex,choices,compositions,triangles,rows:summary},null,2)+'\n')
console.log('ZXC_BODY_SOURCE_PASS',JSON.stringify({choices:choices.length,meshes:rows.length,versions:2,compositions,triangles,packedWingCuts:packedCuts,bytes:summary.reduce((n,r)=>n+r.bytes,0)}))
