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
import {fitPart,partAt} from '../../../../src/body-kit.js'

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
const inputs=['src/cars.js','src/body-kit.js','src/body-front.js','src/body-kit-code.js','src/tidal-aero.js','package-lock.json'].map(path=>{
  const bytes=readFileSync(join(root,path))
  return {path,sha256:sha(bytes),bytes:bytes.length}
})
// GLTFExporter uses the browser FileReader for Blob assembly. Node's Blob
// provides the identical bytes; no image, external request or new dependency.
globalThis.FileReader=class {
  readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.()})}
}
const arr=(attr,i)=>Array.from({length:attr.itemSize},(_,c)=>Math.fround(attr.getComponent(i,c)))
const body=car=>car.children[0].children[0].geometry
const car=makeCar(0xc2cbd8,'hero',31,{},true)
const stock=body(car), baseV=stock.attributes.position.count,baseI=stock.index.count
const rows=[]
try {
  for(let part=1;part<=5;part++){
    const code=fitPart(0,0,part)
    assert.equal(partAt(code,0),part)
    car.userData.customize(0xc2cbd8,false,0xffffff,'',code)
    const actual=body(car)
    // Original front application only appends; prove the complete stock
    // vertex/index prefix did not change. Never derive geometry from a box.
    for(const attr of ['position','normal','finish']){
      const a=actual.attributes[attr].array,b=stock.attributes[attr].array
      assert.deepEqual(a.subarray(0,b.length),b)
    }
    assert.deepEqual(actual.index.array.subarray(0,baseI),stock.index.array)
    const count=actual.attributes.position.count-baseV
    const ix=Array.from(actual.index.array.subarray(baseI),v=>v-baseV)
    assert(count>0&&count<3000&&ix.length>0&&ix.length%3===0&&ix.every(v=>v>=0&&v<count))
    const tuples=Array.from({length:count},(_,i)=>[
      ...arr(actual.attributes.position,baseV+i),...arr(actual.attributes.normal,baseV+i),...arr(actual.attributes.finish,baseV+i)
    ])
    assert(tuples.flat().every(Number.isFinite))
    const bounds={min:[0,1,2].map(k=>Math.min(...tuples.map(t=>t[k]))),max:[0,1,2].map(k=>Math.max(...tuples.map(t=>t[k])))}
    assert.deepEqual(bounds.min[2]<-1.8,true)
    rows.push({part,code,tuples,ix,bounds})
  }
  car.userData.customize(0xc2cbd8,false,0xffffff,'',0)
  assert.equal(body(car),stock)
} finally {car.userData.release()}
assert.equal(new Set(rows.map(r=>sha(JSON.stringify([r.tuples,r.ix])))).size,5)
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
    const id='vehicle.zxc-mobile.front.part-'+r.part,selector='front-part-'+r.part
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
    const path='vehicles/zxc-mobile/front/part-'+r.part+'.glb',out=join(dir,path)
    mkdirSync(dirname(out),{recursive:true});writeFileSync(out,Buffer.from(glb))
    const artifact={id:'zxc.front.part-'+r.part,originPath:path,packagePath:path,format:'blender-glb-v2',sha256:sha(Buffer.from(glb)),bytes:glb.byteLength}
    catalog.artifacts.push(artifact)
    const m={id:'front',selector,materialId:'legacy-finish',meshContract:'gltf-node-import-v2',artifactIds:[artifact.id],vertexCount:tuples.length,indexCount:indices.length,vertexStrideBytes:40,indexBytes:2,estimateBasis:'source-decoded',attributes:['position-f32x3','normal-f32x3','finish-f32x4'],restBounds:r.bounds}
    catalog.assets.push({id,assetClass:'vehicle',source:{kind:'game-bake',revision:pin,inputs,receipts:[]},deformation:'child-transforms',restBounds:r.bounds,pivots:[{id:'root',position:[0,0,0]}],collision:{mode:'none'},materials:[{id:'legacy-finish',model:'legacy-analytic',alphaMode:'opaque',doubleSided:true,shaderContract:'zxc.dry.opaque',textureBindings:[]}],textures:[],lods:[{id:'authored',minProjectedPixels:0,restBounds:r.bounds,meshes:[m],textureIds:[],budget:{geometryBytes:m.vertexCount*40+m.indexCount*2,textureBytes:0}}]})
    summary.push({version,part:r.part,code:r.code,id,vertices:m.vertexCount,triangles:m.indexCount/3,sha256:artifact.sha256,bytes:artifact.bytes})
    g.dispose();material.dispose();decoded.dispose()
  }
  writeFileSync(join(dir,'catalog.json'),JSON.stringify(catalog,null,2)+'\n')
}
for(let i=0;i<5;i++)assert.notEqual(summary[i].sha256,summary[i+5].sha256)
writeFileSync(join(output,'receipt.json'),JSON.stringify({sourceRevision:pin,sourceTree:tree,sourceInputs:inputs,rows:summary},null,2)+'\n')
console.log('ZXC_FRONT_SOURCE_PASS',JSON.stringify(summary))
