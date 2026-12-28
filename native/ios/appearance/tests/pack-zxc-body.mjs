// Convert the already-qualified authoring GLBs into the same HWNMESH1 v1
// envelope used by Palm/Helios, with a ZXC-specific *candidate* layout ID.
// No shared registry, shader, or activation change.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
import {join,dirname,resolve} from 'node:path'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
const source=resolve(process.argv[2]),target=resolve(process.argv[3])
const receipt=JSON.parse(readFileSync(join(source,'receipt.json')))
assert.equal(receipt.rows.length,44)
const sha=b=>createHash('sha256').update(b).digest('hex')
const HEADER=128,STRIDE=40,INDEX=2,FLAGS=4,LAYOUT=0x5a584301
const out=[]
for(const version of ['a','b']){
  const input=join(source,version),folder=join(target,version)
  const catalog=JSON.parse(readFileSync(join(input,'catalog.json')))
  mkdirSync(folder,{recursive:true})
  for(const artifact of catalog.artifacts){
    const from=join(input,artifact.packagePath)
    assert.equal(sha(readFileSync(from)),artifact.sha256)
    if(!/^zxc\.(front|skirts|arches|rear|wing)\.part-/.test(artifact.id)){
      const to=join(folder,artifact.packagePath)
      mkdirSync(dirname(to),{recursive:true});copyFileSync(from,to);continue
    }
    const asset=catalog.assets.find(a=>a.id==='vehicle.zxc-mobile.'+artifact.id.slice(4))
    const row=receipt.rows.find(r=>r.version===version&&r.id===asset.id)
    assert.equal(row.sha256,artifact.sha256)
    const glb=readFileSync(from),decoded=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength),'')
    const m=asset.lods[0].meshes[0],g=decoded.scene.getObjectByName(m.selector).geometry
    const p=g.attributes.position,n=g.attributes.normal,f=g.attributes._finish,i=g.index
    assert.equal(p.count,m.vertexCount);assert.equal(n.count,p.count);assert.equal(f.count,p.count);assert.equal(i.count,m.indexCount)
    assert.equal(p.itemSize,3);assert.equal(n.itemSize,3);assert.equal(f.itemSize,4)
    assert(i.array instanceof Uint16Array&&i.array.every(k=>k<p.count))
    const bounds=m.restBounds
    const indexOffset=HEADER+p.count*STRIDE
    const pack=Buffer.alloc(indexOffset+i.count*INDEX)
    pack.write('HWNMESH1',0,'ascii');pack.writeUInt16LE(1,8);pack.writeUInt16LE(HEADER,10)
    pack.writeUInt32LE(FLAGS,12);pack.writeUInt32LE(p.count,16);pack.writeUInt32LE(i.count,20)
    pack.writeUInt16LE(STRIDE,24);pack.writeUInt16LE(INDEX,26);pack.writeUInt32LE(HEADER,28)
    pack.writeUInt32LE(indexOffset,32);pack.writeUInt32LE(pack.length,36)
    for(const [k,v] of [...bounds.min,...bounds.max].entries())pack.writeFloatLE(v,40+k*4)
    Buffer.from(artifact.sha256,'hex').copy(pack,64)
    // Root (0,0,0) and reserved tail are zero-filled. Payload ABI is
    // position float3, normal float3, signed finish float4, not GPU float4 lanes.
    pack.writeUInt32LE(LAYOUT,108)
    const expanded=Buffer.alloc(p.count*48)
    for(let v=0;v<p.count;v++){
      const values=[...Array.from({length:3},(_,k)=>p.getComponent(v,k)),...Array.from({length:3},(_,k)=>n.getComponent(v,k)),...Array.from({length:4},(_,k)=>f.getComponent(v,k))]
      assert(values.every(Number.isFinite))
      values.forEach((value,k)=>pack.writeFloatLE(value,HEADER+v*STRIDE+k*4))
      const gpu=[...values.slice(0,3),1,...values.slice(3,6),0,...values.slice(6)]
      gpu.forEach((value,k)=>expanded.writeFloatLE(value,v*48+k*4))
      for(let k=0;k<10;k++)assert(Object.is(pack.readFloatLE(HEADER+v*STRIDE+k*4),Math.fround(values[k])))
    }
    const indexedGPU=Buffer.alloc(i.count*48)
    i.array.forEach((v,k)=>{
      pack.writeUInt16LE(v,indexOffset+k*2)
      expanded.copy(indexedGPU,k*48,v*48,(v+1)*48)
    })
    const path=artifact.packagePath.replace(/\.glb$/,'.native.bin'),file=join(folder,path)
    mkdirSync(dirname(file),{recursive:true});writeFileSync(file,pack)
    const sourceGLBSHA256=artifact.sha256,sourceGLBBytes=artifact.bytes
    artifact.originPath=path;artifact.packagePath=path;artifact.format='native-mesh-v1';artifact.sha256=sha(pack);artifact.bytes=pack.length
    m.meshContract='native-mesh-v1';m.estimateBasis='native-packed'
    // Existing catalog records source GLB digest separately from payload.
    asset.source.receipts.push({path:path.replace(/\.native\.bin$/,'.glb'),sha256:sourceGLBSHA256,bytes:sourceGLBBytes})
    out.push({version,id:asset.id,artifactID:artifact.id,sourceGLBSHA256,packSHA256:artifact.sha256,vertexCount:p.count,indexCount:i.count,bytes:pack.length,gpuVertexSHA256:sha(expanded),indexSHA256:sha(pack.subarray(indexOffset)),indexedGPUStreamSHA256:sha(indexedGPU)})
    g.dispose()
  }
  writeFileSync(join(folder,'catalog.json'),JSON.stringify(catalog,null,2)+'\n')
}
assert.equal(out.length,44)
for(const a of out.filter(r=>r.version==='a')){
  const b=out.find(r=>r.version==='b'&&r.id===a.id)
  assert(b)
  assert.notEqual(a.packSHA256,b.packSHA256)
  assert.notEqual(a.gpuVertexSHA256,b.gpuVertexSHA256)
  assert.notEqual(a.indexSHA256,b.indexSHA256)
  assert.equal(a.indexedGPUStreamSHA256,b.indexedGPUStreamSHA256)
}
writeFileSync(join(target,'native-receipt.json'),JSON.stringify({schemaVersion:1,layoutID:LAYOUT,flags:FLAGS,headerBytes:HEADER,vertexStride:STRIDE,indexBytes:INDEX,rows:out},null,2)+'\n')
console.log('ZXC_NATIVE_PACK_SOURCE_PASS',JSON.stringify({meshes:out.length,bytes:out.reduce((s,r)=>s+r.bytes,0),vertices:out.reduce((s,r)=>s+r.vertexCount,0),indices:out.reduce((s,r)=>s+r.indexCount,0),layoutID:LAYOUT}))
