// Independent authentic base/layout/stance witness for the already shipped
// Kaido static golden, without re-running the accessory or ZXC suites.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import * as T from 'three'
import {makeCar} from '../../../../../src/cars.js'
import {fitPart} from '../../../../../src/body-kit-code.js'
import {digest} from '../pack-vehicle-lod.mjs'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../../../..')
assert.equal(process.argv.length,3,'node verify-kaido-base.mjs <empty-output-dir>')
const out=resolve(process.argv[2])
assert(!existsSync(out)||readdirSync(out).length===0,'new/empty output required')
const pin='2bb35b1ea71b80acae63d5effbf8e616adc08274', tree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
assert.equal(git('rev-parse','HEAD:src'),tree)
assert.equal(git('status','--porcelain','--','src','package.json','package-lock.json','native/ios/renderer/assets/Kaido.json','native/ios/renderer/assets/Kaido.provenance.json'),'')
const basePath='native/ios/renderer/assets/Kaido.json', bytes=readFileSync(join(root,basePath))
const baseSHA=digest(bytes), base=JSON.parse(bytes), proof=JSON.parse(readFileSync(join(root,basePath.replace('.json','.provenance.json'))))
assert.equal(baseSHA,'ca53b234a52c78634b066b80653694552f524f0f34f1300954436f298a01bff0')
assert.equal(baseSHA,proof.assetSha256);assert.equal(base.vehicleId,1);assert.equal(base.sourceRevision,pin)
assert.equal(T.REVISION,'187');assert.equal(proof.sourceRevision,pin);assert.equal(proof.vehicleName,'Kaido')
for(const [path,h] of Object.entries(proof.sourceSha256))assert.equal(digest(readFileSync(join(root,path))),h,path)
const paint=Number.parseInt(proof.finish.paintHex,16), rim=Number.parseInt(proof.finish.rimHex,16)
assert.equal(paint,0x1af9ec);assert.equal(rim,0xffbe5c)
const car=makeCar(paint,'hero',1,{},true), body=[], wheels=[], glazing=[]
const getMatrix=(m,i)=>{const a=new T.Matrix4();m.getMatrixAt(i,a);return a}
const f32=a=>a.map(Math.fround)
const fNames=['getX','getY','getZ','getW']
function row(g,i,transform=new T.Matrix4()){
  const p=new T.Vector3().fromBufferAttribute(g.attributes.position,i).applyMatrix4(transform)
  const n=new T.Vector3().fromBufferAttribute(g.attributes.normal,i).applyMatrix3(new T.Matrix3().setFromMatrix4(transform))
  const f=g.attributes.finish
  assert(f.isFloat16BufferAttribute)
  const finish=fNames.map((name,k)=>{const value=f[name](i);assert.equal(value,T.DataUtils.fromHalfFloat(f.array[i*4+k]));return value})
  return f32([...p.toArray(),...n.toArray(),...finish])
}
const category=w=>w<0?'paint':w<=1?'trim':w<=2?'brake':w<=3?'rim':w===5?'opaque-window':w===6?'factory':assert.fail('unsupported tag '+w)
function runsFor(rows,indices){
  const kinds=new Map()
  for(let offset=0;offset<indices.length;offset+=3){
    const tri=indices.slice(offset,offset+3),kind=category(rows[tri[0]][9])
    assert(tri.every(i=>category(rows[i][9])===kind))
    if(!kinds.has(kind))kinds.set(kind,{triangles:0,indexRuns:[]})
    const g=kinds.get(kind), prior=g.indexRuns.at(-1)
    g.triangles++
    if(prior&&prior[0]+prior[1]===offset)prior[1]+=3
    else g.indexRuns.push([offset,3])
  }
  return Object.fromEntries(kinds)
}
let maxLocalNormalError=0
function exportMesh(mesh,part,transform,local=false){
  const g=mesh.geometry, pos=g.attributes.position
  const used=new Set(), sourceTriangles=[]
  let glyphs=0,degenerate=0
  for(let i=0;i<g.index.count;i+=3){
    const tri=Array.from(g.index.array.subarray(i,i+3)), tags=tri.map(t=>g.attributes.finish.getW(t))
    if(tags.every(w=>w===4)){glyphs++;continue}
    assert(!tags.includes(4))
    const [a,b,c]=tri.map(v=>new T.Vector3(...f32(new T.Vector3().fromBufferAttribute(pos,v).applyMatrix4(transform).toArray())))
    if(b.sub(a).cross(c.sub(a)).lengthSq()===0){degenerate++;continue}
    for(const v of tri)used.add(v)
    sourceTriangles.push({offset:i,tri})
  }
  const sourceVertices=[...used].sort((a,b)=>a-b), remap=new Map(sourceVertices.map((v,i)=>[v,i]))
  const outRows=sourceVertices.map(v=>row(g,v,local?new T.Matrix4():transform))
  const outIndices=sourceTriangles.flatMap(({tri})=>tri.map(v=>remap.get(v)))
  assert.equal(outRows.length,part.vertices);assert.equal(sourceTriangles.length,part.triangles)
  assert.equal(glyphs,part.skippedGlyphTriangles);assert.equal(degenerate,part.skippedDegenerateTriangles??0)
  const reverse=transform.determinant()<0
  assert.equal(reverse,part.mirrored)
  const coat=mesh.material.uniforms.paintColor.value, metal=mesh.material.uniforms.rimColor.value
  for(const [i,v] of sourceVertices.entries()){
    const r=row(g,v,transform),tag=r[9], tint=tag<0?coat:tag>2&&tag<=3?metal:null
    const rgb=r.slice(6,9).map((x,j)=>Math.fround(Math.min(1,Math.max(0,x*(tint?tint.toArray()[j]:1)))))
    assert.deepEqual([...r.slice(0,3),...rgb],base.vertices[part.firstVertex+i],'native base position/colour')
    // Wheel geometry before its instance transform is reusable across all four.
    if(local){
      const transformed=f32(new T.Vector3(...outRows[i].slice(0,3)).applyMatrix4(transform).toArray())
      const normals=f32(new T.Vector3(...outRows[i].slice(3,6)).applyMatrix3(new T.Matrix3().setFromMatrix4(transform)).toArray())
      assert.deepEqual(transformed,r.slice(0,3))
      maxLocalNormalError=Math.max(maxLocalNormalError,...normals.map((v,j)=>Math.abs(v-r[j+3])))
      assert(maxLocalNormalError<=1.2e-7,'local f32-normal rounding')
    }
  }
  for(const [i,{tri}] of sourceTriangles.entries()){
    const order=reverse?[tri[0],tri[2],tri[1]]:tri
    assert.deepEqual(order.map(v=>part.firstVertex+remap.get(v)),base.indices.slice(part.firstIndex+i*3,part.firstIndex+i*3+3),'native base index/winding')
  }
  return {rows:outRows,indices:outIndices,sourceTriangles}
}
// Existing HWNMESH1 geometry envelope with a NEW provisional layout. Source
// digest is the exact native Kaido stock JSON, not an authoring GLB hash.
// Keep it out of the ZXC pack reader until the owner admits these semantics.
function pack(rows,indices){
  const header=128, stride=40, n=rows.length, ix=header+stride*n,b=Buffer.alloc(ix+2*indices.length)
  b.write('HWNMESH1');b.writeUInt16LE(1,8);b.writeUInt16LE(header,10);b.writeUInt32LE(4,12)
  b.writeUInt32LE(n,16);b.writeUInt32LE(indices.length,20);b.writeUInt16LE(stride,24);b.writeUInt16LE(2,26)
  b.writeUInt32LE(header,28);b.writeUInt32LE(ix,32);b.writeUInt32LE(b.length,36)
  const lo=[0,1,2].map(j=>Math.min(...rows.map(r=>r[j]))),hi=[0,1,2].map(j=>Math.max(...rows.map(r=>r[j])))
  ;[...lo,...hi].forEach((value,i)=>b.writeFloatLE(value||0,40+i*4))
  Buffer.from(baseSHA,'hex').copy(b,64);b.writeUInt32LE(0x4b414901,108)
  for(const [v,r] of rows.entries()){
    assert(r.every(Number.isFinite)&&r.slice(0,3).every(x=>Math.abs(x)<20)&&r.slice(6,9).every(x=>x>=0&&x<=2))
    r.forEach((value,j)=>{b.writeFloatLE(value,header+v*stride+j*4);assert(Object.is(b.readFloatLE(header+v*stride+j*4),value))})
  }
  indices.forEach((i,j)=>{assert(i>=0&&i<n);b.writeUInt16LE(i,ix+j*2);assert.equal(b.readUInt16LE(ix+j*2),i)})
  return {raw:b,sha256:digest(b),bytes:b.length,vertexCount:n,indexCount:indices.length,logicalGPUBytes:n*48+indices.length*2,bounds:{min:lo,max:hi},groups:runsFor(rows,indices)}
}
let stock,tyre,basePack,wheelPack,cuts,packedCuts,restMatrices,shader,stockLinear,poseRows=[],winglessIndices
try{
  car.userData.customize(paint,false,rim)
  car.userData.drive();car.updateMatrixWorld(true)
  car.traverse(o=>{if(o.geometry?.attributes.glazing)glazing.push(o);if(o.geometry?.attributes.finish)(o.isInstancedMesh?wheels:body).push(o)})
  assert.equal(body.length,1);assert.equal(wheels.length,1);assert.equal(wheels[0].count,4);assert.equal(glazing.length,0,'distinct optics require their own profile')
  stock=body[0];tyre=wheels[0]
  assert.deepEqual(stock.material.defines,{SOLID_COAT:1})
  assert.equal(stock.material.side,T.DoubleSide);assert.equal(stock.material.transparent,false);assert.equal(stock.material.depthWrite,true)
  const vertex=stock.material.vertexShader,fragment=stock.material.fragmentShader
  for(const s of ['vec3(.038,.002,.023)','vec3(.052,.031,.003)','if(finish.w == 5.)','coat=vec4(finish.rgb,-2.)','vec3 local=normalize(eye)*mat3(modelMatrix)'])assert(vertex.includes(s),s)
  for(const s of ['if(coat.a< -1.5)','vec3(.073,.037,.13)','gloss=.38+.49*fresnel'])assert(fragment.includes(s),s)
  shader={vertex:digest(vertex),fragment:digest(fragment),profile:'legacy.dry.opaque-cabin',periodCoat:false,requiresBodyCabinParallax:true,depthWrite:true,transparent:false}
  stockLinear={paint:stock.material.uniforms.paintColor.value.toArray(),rims:stock.material.uniforms.rimColor.value.toArray()}
  const bodyRef=exportMesh(stock,proof.parts[0],stock.matrixWorld)
  assert.equal(stock.matrixWorld.determinant(),1);assert.deepEqual(bodyRef.indices,base.indices.slice(0,proof.parts[0].triangles*3))
  cuts=stock.geometry.userData.wingCuts
  packedCuts=[]
  for(const [i,t] of bodyRef.sourceTriangles.entries()){
    if(!cuts.some((a,j)=>j%2===0&&t.offset>=a&&t.offset<cuts[j+1]))continue
    const offset=i*3, prior=packedCuts.at(-1)
    if(prior&&prior[1]===offset)prior[1]+=3
    else packedCuts.push([offset,offset+3])
  }
  assert(packedCuts.length>0&&packedCuts.every(([a,b])=>b>a&&a%3===0&&b%3===0))
  const kept=bodyRef.sourceTriangles.filter(t=>!cuts.some((a,j)=>j%2===0&&t.offset>=a&&t.offset<cuts[j+1])).flatMap(t=>t.tri)
  const g=stock.geometry
  car.userData.customize(paint,false,rim,'',fitPart(0,4,1))
  assert.equal(stock.geometry.attributes.position.count,g.attributes.position.count)
  const originalKept=Array.from(g.index.array).filter((_,i)=>!cuts.some((a,j)=>j%2===0&&i>=a&&i<cuts[j+1]))
  assert.deepEqual(Array.from(stock.geometry.index.array),originalKept,'actual Wing None prefix')
  const keptSet=new Set(kept)
  assert(keptSet.size>0)
  car.userData.customize(paint,false,rim,'',0)
  winglessIndices=bodyRef.indices.filter((_,i)=>!packedCuts.some(([a,b])=>i>=a&&i<b))
  const wheelRefs=[]
  for(let i=0;i<4;i++)wheelRefs.push(exportMesh(tyre,proof.parts[i+1],tyre.matrixWorld.clone().multiply(getMatrix(tyre,i)),true))
  for(const ref of wheelRefs.slice(1))assert.deepEqual(ref,wheelRefs[0],'exact canonical wheel geometry and winding')
  basePack=pack(bodyRef.rows,bodyRef.indices);wheelPack=pack(wheelRefs[0].rows,wheelRefs[0].indices)
  restMatrices=Array.from({length:4},(_,i)=>getMatrix(tyre,i).toArray())
  assert.equal(basePack.vertexCount+4*wheelPack.vertexCount,base.vertices.length)
  assert.equal(basePack.indexCount+4*wheelPack.indexCount,base.indices.length)
  const angles=[-.8552113334772214,-.79,-.67,-.41,-.2,-.01,-.00001,0,.00001,.01,.2,.41,.67,.79,.8552113334772214]
  const phases=[[0,0],[.31,-.27],[-1.2,2.4],[2.9,-2.8],[-5.9,6.1],[Math.PI,-Math.PI]]
  for(let arch=0;arch<5;arch++){
    car.userData.customize(paint,false,rim,'',fitPart(0,2,arch))
    for(const angle of angles)for(const [frontSpin,rearSpin] of phases){
      car.userData.drive(angle,frontSpin,0,0,0,rearSpin)
      poseRows.push({arch,rack:angle,frontSpin,rearSpin,matrices:Array.from({length:4},(_,i)=>getMatrix(tyre,i).toArray())})
    }
  }
}finally{car.userData.release()}
const encodeIndices=ix=>{const b=Buffer.alloc(ix.length*2);ix.forEach((v,i)=>b.writeUInt16LE(v,i*2));return b}
const without=encodeIndices(winglessIndices)
const {raw:bodyRaw,...bodyDescriptor}=basePack,{raw:wheelRaw,...wheelDescriptor}=wheelPack
const packedBytes=bodyRaw.length+wheelRaw.length, mirrorBytes=wheelDescriptor.indexCount*2
const reusedGPU=bodyDescriptor.logicalGPUBytes+wheelDescriptor.logicalGPUBytes+without.length+mirrorBytes
const legacyFourCopiesGPU=base.vertices.length*48+base.indices.length*2+without.length
const manifest={schemaVersion:1,sourceRevision:pin,sourceTree:tree,sourceInputs:Object.keys(proof.sourceSha256).length,legacyVehicleID:1,
  baseAsset:{id:'vehicle.kaido',sha256:baseSHA,bytes:bytes.length,vertices:base.vertices.length,indices:base.indices.length},layoutID:0x4b414901,
  material:shader,stock:stockLinear,body:{id:'vehicle.kaido.stock-body',...bodyDescriptor},wheel:{id:'vehicle.kaido.stock-wheel',...wheelDescriptor},
  optics:{mode:'opaque-cabin-in-body',transparentMeshCount:0,triangles:bodyDescriptor.groups['opaque-window'].triangles},
  sourceWingCuts:cuts,packedWingCuts:packedCuts,winglessBody:{indexCount:winglessIndices.length,sha256:digest(without)},
  restMatrices,stanceMetres:[0,.028,.067,.073,.067],poseCases:poseRows.length,maxLocalNormalError,
  budget:{packBytes:packedBytes,gpuPayloadOneWheelWithWingless:reusedGPU,gpuPayloadFourWheelsWithWingless:legacyFourCopiesGPU,
    sharedMirroredIndexBytes:mirrorBytes,logicalSavingsBytes:legacyFourCopiesGPU-reusedGPU,physicalDeviceMeasured:false},appleGPUExecuted:false}
mkdirSync(out,{recursive:true})
for(const [path,b] of [['Kaido.body.native.bin',bodyRaw],['Kaido.wheel.native.bin',wheelRaw],['Kaido.base.manifest.json',Buffer.from(JSON.stringify(manifest,null,2)+'\n')],['Kaido.wheel-oracle.json',Buffer.from(JSON.stringify(poseRows)+'\n')]])writeFileSync(join(out,path),b)
console.log('KAIDO_BASE_SOURCE_PASS',JSON.stringify({manifestDigest:digest(readFileSync(join(out,'Kaido.base.manifest.json'))),bodySHA256:basePack.sha256,wheelSHA256:wheelPack.sha256,bodyBytes:basePack.bytes,wheelBytes:wheelPack.bytes,bodyVertexCount:basePack.vertexCount,bodyIndexCount:basePack.indexCount,wheelVertexCount:wheelPack.vertexCount,wheelIndexCount:wheelPack.indexCount,packedCuts,winglessIndexCount:winglessIndices.length,winglessHash:digest(without),bodyGroups:Object.fromEntries(Object.entries(basePack.groups).map(([k,v])=>[k,v.triangles])),wheelGroups:Object.fromEntries(Object.entries(wheelPack.groups).map(([k,v])=>[k,v.triangles])),poseCases:poseRows.length,budget:manifest.budget,stockLinear}))
