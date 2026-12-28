// Descriptor-only import receipt. No new geometry, Blender invocation,
// GLB parser, source modification or native runtime activation.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {REVISION} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {islandGeometry} from '../../../../../src/island-assets.js'

const here=fileURLToPath(new URL('.',import.meta.url)),root=fileURLToPath(new URL('../../../../../',import.meta.url))
const pin='2bb35b1ea71b80acae63d5effbf8e616adc08274',tree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const git=(...args)=>execFileSync('git',['-C',root,...args],{maxBuffer:24*1024*1024})
const sha=b=>createHash('sha256').update(b).digest('hex')
const read=path=>readFile(join(root,path))
assert.equal(git('rev-parse','HEAD:src').toString().trim(),tree)
assert.equal(git('rev-parse',pin+':src').toString().trim(),tree)
assert.equal(REVISION,'187')
const input=async(path,pinned=true)=>{
  const raw=await read(path)
  if(pinned)assert(raw.equals(git('show',pin+':'+path)),`authored source differs from pin: ${path}`)
  return {path,sha256:sha(raw),bytes:raw.length}
}
const artifact=async(id,path,packagePath,format,expectedHash)=>{
  const {sha256,bytes}=await input(path,format==='blender-glb-v2')
  if(expectedHash)assert.equal(sha256,expectedHash)
  return {id,originPath:path,packagePath,format,sha256,bytes}
}
function bounds(points){
  assert(points.length>0)
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
  for(const p of points)for(let k=0;k<3;k++){
    const x=Math.fround(p[k]);assert(Number.isFinite(x));min[k]=Math.min(min[k],x);max[k]=Math.max(max[k],x)
  }
  return {min,max}
}
const combine=bb=>bounds(bb.flatMap(b=>[b.min,b.max]))
const estimate=(meshes,textures=[])=>({geometryBytes:meshes.reduce((n,m)=>n+m.vertexCount*m.vertexStrideBytes+m.indexCount*m.indexBytes,0),
  textureBytes:textures.reduce((n,t)=>n+t.estimatedBytes,0)})
function lod(id,meshes,textureIds=[]){return {id,minProjectedPixels:0,restBounds:combine(meshes.map(m=>m.restBounds)),meshes,textureIds,budget:estimate(meshes)}}
const rootPivot={id:'root',position:[0,0,0]}
const artifacts=[]
const basePath='native/ios/renderer/assets/ZxcMobile.json',sidePath='native/ios/renderer/assets/materials/ZxcMobile.materials.json'
const baseReceipt='native/ios/renderer/assets/ZxcMobile.provenance.json',sideReceipt='native/ios/renderer/assets/materials/ZxcMobile.materials.provenance.json'
const [base,side,br,sr]=await Promise.all([basePath,sidePath,baseReceipt,sideReceipt].map(async p=>JSON.parse(await read(p))))
assert.equal(base.vehicleId,31);assert.equal(side.vehicleId,31)
assert.equal(base.sourceRevision,pin);assert.equal(side.sourceRevision,pin)
assert.equal(br.assetSha256,'3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca')
assert.equal(sr.assetSHA256,'26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd')
assert.equal(side.baseAsset.sha256,br.assetSha256);assert.equal(sr.baseAssetSHA256,br.assetSha256)
assert.equal(base.vertices.length,24051);assert.equal(base.indices.length,59532)
assert.equal(side.baseAsset.opaqueVertexCount,23484);assert.equal(side.baseAsset.opaqueIndexCount,56796)
assert.equal(side.opaque.attributes.length,23484);assert.equal(side.optical.attributes.length,903)
assert.equal(side.optical.indices.length,4392)
artifacts.push(await artifact('zxc.base',basePath,'vehicles/zxc-mobile/geometry.json','zxc-base-json-v1',br.assetSha256))
artifacts.push(await artifact('zxc.materials',sidePath,'vehicles/zxc-mobile/materials.json','zxc-materials-json-v1',sr.assetSHA256))
function range(indices,first,count,firstVertex,vertexCount){
  assert.equal(first%3,0);assert.equal(count%3,0)
  const rows=indices.slice(first,first+count);assert.equal(rows.length,count)
  assert(rows.every(i=>Number.isSafeInteger(i)&&i>=firstVertex&&i<firstVertex+vertexCount))
}
function nativeMesh(id,selector,points,indices,firstIndex,indexCount,firstVertex,artifactIds,materialId,attributes){
  range(indices,firstIndex,indexCount,firstVertex,points.length)
  return {id,selector,meshContract:id==='opaque'?'zxc-opaque-v1':'zxc-optics-v1',artifactIds,materialId,vertexCount:points.length,indexCount,vertexStrideBytes:48,indexBytes:4,
    estimateBasis:'native-packed',attributes,restBounds:bounds(points)}
}
const zxcMeshes=[nativeMesh('opaque','opaque-prefix',base.vertices.slice(0,23484),base.indices,0,56796,0,
  ['zxc.base','zxc.materials'],'dry-opaque',['position-f32x4','normal-f32x4','finish-f32x4'])]
for(const [i,group] of side.optical.groups.entries()){
  assert.equal(group.kind,i+1)
  const id=i===0?'windows':'headlight-covers'
  zxcMeshes.push(nativeMesh(id,id,side.optical.attributes.slice(group.firstVertex,group.firstVertex+group.vertexCount),
    side.optical.indices,group.firstIndex,group.indexCount,group.firstVertex,['zxc.materials'],id,
    ['position-f32x4','normal-f32x4','optical-f32x4']))
}
const zxcLod=lod('authored',zxcMeshes);assert.equal(zxcLod.budget.geometryBytes,1415328)
const legacy=(id,model,alphaMode,doubleSided,shaderContract)=>({id,model,alphaMode,doubleSided,shaderContract,textureBindings:[]})
const assets=[{
  id:'vehicle.zxc-mobile',assetClass:'vehicle',legacyRegistryID:31,
  source:{kind:'game-bake',revision:pin,inputs:await Promise.all(['src/cars.js','package-lock.json'].map(p=>input(p))),
    receipts:await Promise.all([baseReceipt,sideReceipt].map(p=>input(p,false)))},
  deformation:'child-transforms',restBounds:zxcLod.restBounds,pivots:[rootPivot,{id:'sprung-body',position:[0,.347,0]},
    {id:'front-left-wheel',position:[-.849,.339,-1.38]},{id:'front-right-wheel',position:[.849,.339,-1.38]},
    {id:'rear-left-wheel',position:[-.87,.339,1.38]},{id:'rear-right-wheel',position:[.87,.339,1.38]}],
  collision:{mode:'external',reference:'physics.vehicle-registry.31'},
  materials:[legacy('dry-opaque','legacy-analytic','opaque',true,'zxc.dry.opaque'),
    legacy('windows','legacy-analytic','blend',false,'zxc.dry.windows'),
    legacy('headlight-covers','legacy-analytic','blend',false,'zxc.dry.headlight-covers')],
  textures:[],lods:[zxcLod]
}]

// This really is the existing Blender-produced City foliage and fauna
// shared by Highway and City. Use the already-installed original loader and
// source semantic resolver. A GLB is an import boundary, not a Metal mesh.
const glbPath='public/islands.glb',glb=await read(glbPath)
artifacts.push(await artifact('islands.blender-glb',glbPath,'imports/islands.glb','blender-glb-v2'))
const gltf=await new GLTFLoader().parseAsync(Uint8Array.from(glb).buffer,'')
const island=islandGeometry(gltf)
for(const [name,nodeName,assetClass,expectedVertices,expectedIndices,sourceUse,collision] of [
  ['palm','Palm','foliage',3356,5034,'src/city/nightlife.js',{mode:'external',reference:'city.street-plan.palm'}],
  ['manta','Manta','fauna',4552,6828,'src/city/tide.js',{mode:'none'}]
]){
  const geo=island[name],node=gltf.scene.getObjectByName(nodeName)
  assert.equal(geo,node.geometry)
  // Source runtime reuses geometry, not authored scene-node transforms.
  assert.deepEqual(node.position.toArray(),[0,0,0]);assert.deepEqual(node.quaternion.toArray(),[0,0,0,1]);assert.deepEqual(node.scale.toArray(),[1,1,1])
  const p=geo.getAttribute('position'),c=geo.getAttribute('color'),i=geo.index
  assert.equal(p.count,expectedVertices);assert.equal(i.count,expectedIndices)
  assert.equal(p.itemSize,3);assert.equal(p.array.constructor.name,'Float32Array')
  assert.equal(c.count,p.count);assert.equal(c.itemSize,4);assert.equal(c.array.constructor.name,'Uint16Array');assert(c.normalized)
  assert.equal(i.array.constructor.name,'Uint16Array');assert.equal(Object.keys(geo.attributes).sort().join(','),'color,position')
  assert([...i.array].every(n=>n>=0&&n<p.count))
  const points=Array.from({length:p.count},(_,n)=>[p.getX(n),p.getY(n),p.getZ(n)])
  const mesh={id:'body',selector:nodeName,meshContract:'gltf-node-import-v2',artifactIds:['islands.blender-glb'],materialId:'vertex-color',
    vertexCount:p.count,indexCount:i.count,vertexStrideBytes:p.array.byteLength/p.count+c.array.byteLength/c.count,
    indexBytes:i.array.BYTES_PER_ELEMENT,estimateBasis:'source-decoded',attributes:['position-f32x3','color-unorm16x4'],restBounds:bounds(points)}
  const level=lod('authored',[mesh])
  assert.equal(level.budget.geometryBytes,p.array.byteLength+c.array.byteLength+i.array.byteLength)
  assets.push({id:`city.${assetClass}.${name}`,assetClass,
    source:{kind:'blender',revision:pin,inputs:await Promise.all(['scripts/islands.py','src/island-assets.js',sourceUse,...(name==='palm'?['src/city/street-plan.js','src/city/leaf-light.js']:['src/city/reef-wildlife.js']),'package-lock.json'].map(p=>input(p))),receipts:[]},
    deformation:name==='palm'?'rigid':'shader-deformed',restBounds:level.restBounds,pivots:[rootPivot],collision,
    materials:[legacy('vertex-color','legacy-vertex-color','opaque',true,`city.${name}.vertex-color`)],
    textures:[],lods:[level]})
}
const catalog={schemaVersion:1,coordinates:{units:'metres',handedness:'right',positiveX:'right',positiveY:'up',forward:'-z'},
  artifacts,assets}
const text=JSON.stringify(catalog,null,2)+'\n',out=join(here,'catalog.v1.json')
if(process.argv[2]==='--write')await writeFile(out,text)
else if(process.argv[2]==='--check')assert.equal(await readFile(out,'utf8'),text,'catalog must be regenerated from exact source')
else throw new Error('Use --check or --write')
console.log('Native asset descriptor source witness:',assets.map(a=>[a.id,a.lods[0].budget.geometryBytes,a.lods[0].meshes.map(m=>[m.vertexCount,m.indexCount])]))
