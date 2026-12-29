// A second real vehicle, independent of the ZXC pack golden. Run only on a
// clean pinned src tree; no network access, user game saves or Apple device.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {makeCar} from '../../../../src/cars.js'
import {fitPart,partAt,signaturePart} from '../../../../src/body-kit-code.js'
import {compileVehicleAssets,bakeVehicleLOD,digest} from './pack-vehicle-lod.mjs'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../../..')
assert.equal(process.argv.length,3,'node verify-kaido.mjs <empty-output-directory>')
const out=resolve(process.argv[2])
assert(!existsSync(out) || readdirSync(out).length===0,'output must be new or empty')
const shaRev='2bb35b1ea71b80acae63d5effbf8e616adc08274',srcTree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
assert.equal(git('rev-parse','HEAD:src'),srcTree)
assert.equal(git('status','--porcelain','--','src','package.json','package-lock.json'),'','source inputs modified')
const prov=JSON.parse(readFileSync(join(root,'native/ios/renderer/assets/Kaido.provenance.json')))
assert.equal(prov.vehicleId,1);assert.equal(prov.vehicleName,'Kaido');assert.equal(prov.sourceRevision,shaRev);assert.equal(T.REVISION,prov.threeRevision)
assert.equal(digest(readFileSync(join(root,'native/ios/renderer/assets/Kaido.json'))),prov.assetSha256)
for(const [p,h] of Object.entries(prov.sourceSha256)) assert.equal(digest(readFileSync(join(root,p))),h,'source drift: '+p)
const coat=Number.parseInt(prov.finish.paintHex,16), rim=Number.parseInt(prov.finish.rimHex,16)
const car=makeCar(coat,'hero',1,{},true), body=()=>car.children[0].children[0].geometry
const stock=body(), stockN=stock.attributes.position.count, cuts=stock.userData.wingCuts??[]
assert.equal(stockN,prov.parts[0].sourceVertices)
const stockIndices=Array.from(stock.index.array), kept=stockIndices.filter((_,k)=>!cuts.some((a,j)=>j%2===0&&k>=a&&k<cuts[j+1]))
const slots=['front','skirts','arches','rear','wing'], maxima=[5,4,4,5,5], ids=[], references=[], sourceGLBs=new Map()
const reads=['getX','getY','getZ','getW']
function actualKit(code) {
  car.userData.customize(coat,false,rim,'',code)
  const g=body(), prefix=partAt(code,4) ? kept : stockIndices
  for(const name of ['position','normal','finish']) assert.deepEqual(g.attributes[name].array.subarray(0,stock.attributes[name].array.length),stock.attributes[name].array)
  assert.deepEqual(Array.from(g.index.array.subarray(0,prefix.length)),prefix)
  const rows=[]
  for(let k=stockN;k<g.attributes.position.count;k++){
    const values=[]
    for(const name of ['position','normal','finish']){
      const a=g.attributes[name]
      for(let d=0;d<a.itemSize;d++){
        const x=Math.fround(a[reads[d]](k))
        if(name==='finish'){assert(a.isFloat16BufferAttribute);assert.equal(x,T.DataUtils.fromHalfFloat(a.array[k*4+d]))}
        values.push(x)
      }
    }
    rows.push(values)
  }
  const indices=Array.from(g.index.array.subarray(prefix.length),i=>i-stockN)
  assert(indices.every(i=>i>=0 && i<rows.length))
  return {rows,indices}
}
function faces({rows,indices}) {
  const keys=rows.map(r=>r.join(',')), faces=[]
  for(let k=0;k<indices.length;k+=3)faces.push(indices.slice(k,k+3).map(i=>keys[i]).join('|'))
  return faces
}
globalThis.FileReader=class {readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.()})}}
async function makeGLB({rows,indices},selector){
  const g=new T.BufferGeometry(), material=new T.MeshStandardMaterial({name:'legacy-finish-import',side:T.DoubleSide})
  try{
    for(const [name,start,width] of [['position',0,3],['normal',3,3],['_finish',6,4]])
      g.setAttribute(name,new T.Float32BufferAttribute(rows.flatMap(r=>r.slice(start,start+width)),width))
    g.setIndex(new T.Uint16BufferAttribute(indices,1))
    const mesh=new T.Mesh(g,material);mesh.name=selector
    const scene=new T.Scene();scene.add(mesh)
    return Buffer.from(await new GLTFExporter().parseAsync(scene,{binary:true}))
  }finally{g.dispose();material.dispose()}
}
const faceByCode=new Map(), oracleByCode=new Map()
try{
  for(const [s,slot] of slots.entries())for(let p=0;p<=maxima[s];p++){
    const code=fitPart(0,s,p), oracle=actualKit(code), selector=slot+'-part-'+p
    assert.equal(partAt(code,s),p)
    faceByCode.set(code,faces(oracle))
    if(p===0 || slot==='wing'&&p===1){assert.equal(oracle.rows.length,0); assert.equal(oracle.indices.length,0);continue}
    const id='vehicle.kaido.'+slot+'.part-'+p, glb=await makeGLB(oracle,selector), hash=digest(glb)
    assert(!sourceGLBs.has(hash));sourceGLBs.set(hash,glb)
    ids.push({id,legacyVehicleID:1,originalKitCode:code,lods:[{id:'authored',minProjectedPixels:0,selector,sha256:hash}]})
    oracleByCode.set(code,oracle)
  }
  assert.equal(ids.length,22)
  // 41 new mixed original-game meshes, not independent-slot arithmetic:
  // all five signature pieces together + pairwise combinations and wing cuts.
  const mixed=new Set([slots.reduce((c,_,s)=>fitPart(c,s,signaturePart(s)),0)])
  for(let a=0;a<5;a++)for(let b=a+1;b<5;b++)for(let n=0;n<4;n++){
    mixed.add(fitPart(fitPart(0,a,1+n%maxima[a]),b,1+(n+b)%maxima[b]))
  }
  for(const code of mixed){const expected=slots.flatMap((_,s)=>faceByCode.get(fitPart(0,s,partAt(code,s)))).sort()
    assert.deepEqual(faces(actualKit(code)).sort(),expected)}
  references.push(...mixed)
}finally{car.userData.release()}
const read=h=>{const b=sourceGLBs.get(h);assert(b);return b}, built=compileVehicleAssets(ids,read)
let vertices=0,indices=0, packedBytes=0,gpuBytes=0,indexedFaces=0
for(const asset of built.manifest.assets) {
  const descriptor=asset.lods[0], b=built.blobs.get(descriptor.sha256), source=oracleByCode.get(asset.originalKitCode), v=b.readUInt32LE(16)
  assert.equal(v,source.rows.length);assert.equal(b.readUInt32LE(20),source.indices.length)
  for(const [k,row] of source.rows.entries())for(let j=0;j<10;j++)
    assert(Object.is(b.readFloatLE(128+k*40+j*4),row[j]),'source component bit pattern changed')
  for(const [k,index] of source.indices.entries())assert.equal(b.readUInt16LE(128+v*40+k*2),index,'winding or order changed')
  vertices+=v;indices+=source.indices.length;packedBytes+=b.length;gpuBytes+=descriptor.gpuBytes;indexedFaces+=source.indices.length/3
}
let combos=0,splitEquivalentBytes=0,maxActiveGPUBytes=0
const costByCode=new Map(built.manifest.assets.map(a=>[a.originalKitCode,a.lods[0].gpuBytes]))
function cost(slot,bytes) {
  if(slot===5){combos++;splitEquivalentBytes+=bytes;maxActiveGPUBytes=Math.max(maxActiveGPUBytes,bytes);return}
  for(let p=0;p<=maxima[slot];p++) cost(slot+1,bytes+(costByCode.get(fitPart(0,slot,p))??0))
}
cost(0,0);assert.equal(combos,5400);assert(built.blobs.size===22)
const [a]=ids, [l]=a.lods, original=read(l.sha256)
let readsCount=0
const shared=compileVehicleAssets([{...a,lods:[{...l,id:'near',minProjectedPixels:128},l]}],h=>{readsCount++;return read(h)})
assert.equal(readsCount,1);assert.equal(shared.blobs.size,1)
assert.equal(shared.manifest.assets[0].lods.length,2)
// Synthetic negative / dedup cases are not claimed as real reduced LOD assets.
const negatives=[]
function refuse(label,fn){assert.throws(fn);negatives.push(label)}
refuse('stale GLB digest',()=>bakeVehicleLOD(original,{...l,sha256:'0'.repeat(64)}))
refuse('wrong node',()=>bakeVehicleLOD(original,{...l,selector:'wrong'}))
refuse('wrong vehicle',()=>compileVehicleAssets([{...a,legacyVehicleID:31}],read))
refuse('wrong kit',()=>compileVehicleAssets([{...a,originalKitCode:fitPart(0,0,3)}],read))
refuse('duplicate stable ID',()=>compileVehicleAssets([a,a],read))
refuse('missing terminal LOD',()=>compileVehicleAssets([{...a,lods:[{...l,minProjectedPixels:5}]}],read))
refuse('unordered LOD',()=>compileVehicleAssets([{...a,lods:[l,{...l,id:'near',minProjectedPixels:128}]}],read))
function mutateJSON(change){
  const n=original.readUInt32LE(12),doc=JSON.parse(original.subarray(20,20+n)), bin=original.subarray(20+n)
  change(doc);const json=Buffer.from(JSON.stringify(doc)), padded=Buffer.alloc(Math.ceil(json.length/4)*4,32);json.copy(padded)
  const header=Buffer.from(original.subarray(0,20));header.writeUInt32LE(20+padded.length+bin.length,8);header.writeUInt32LE(padded.length,12)
  const b=Buffer.concat([header,padded,bin]);return ()=>bakeVehicleLOD(b,{...l,sha256:digest(b)})
}
refuse('unbaked transform',mutateJSON(d=>d.nodes[0].scale=[2,2,2]))
refuse('different material',mutateJSON(d=>d.materials[0].alphaMode='BLEND'))
refuse('external source',mutateJSON(d=>d.buffers[0].uri='wrong.bin'))
refuse('out-of-view access',mutateJSON(d=>d.accessors[0].byteOffset=2**30))
refuse('untrusted bounds',mutateJSON(d=>d.accessors[0].min=[-1,-1,-1]))
const badIndex=Buffer.from(original),j=badIndex.readUInt32LE(12),g=JSON.parse(badIndex.subarray(20,20+j)),ia=g.accessors[g.meshes[0].primitives[0].indices]
badIndex.writeUInt16LE(65535,28+j+(g.bufferViews[ia.bufferView].byteOffset??0)+(ia.byteOffset??0))
refuse('index out of range',()=>bakeVehicleLOD(badIndex,{...l,sha256:digest(badIndex)}))
const receipt={sourceRevision:shaRev,sourceTree:srcTree,vehicle:'Kaido',vehicleID:1,stockAssetSHA256:prov.assetSha256,
  verifiedInputs:Object.keys(prov.sourceSha256).length,choices:28,meshes:ids.length,vertices,indices,originalTriangles:indexedFaces,
  mixedOriginalKits:references.length,configurationCostPlans:combos,glbBytes:[...sourceGLBs.values()].reduce((s,b)=>s+b.length,0),
  packBytes:packedBytes,gpuPayloadBytesForAllParts:gpuBytes,maxSingleKitGPUBytes:maxActiveGPUBytes,allKitsIndependentGPUPayloadBytes:splitEquivalentBytes,
  sharedLODReads:readsCount,duplicateLODNativePacks:shared.blobs.size-1,negativeChecks:negatives,actualAppleGPU:false}
for(const [name,data] of [['glbs',sourceGLBs],['packs',built.blobs]]) {
  const dir=join(out,name);mkdirSync(dir,{recursive:true})
  for(const [h,b] of data)writeFileSync(join(dir,h+(name==='glbs'?'.glb':'.native.bin')),b)
}
for(const [name,data] of [['authoring',{schema:1,assets:ids}],['manifest',built.manifest],['receipt',receipt]]) writeFileSync(join(out,name+'.json'),JSON.stringify(data,null,2)+'\n')
console.log('KAIDO_PIPELINE_PASS', JSON.stringify(receipt))
