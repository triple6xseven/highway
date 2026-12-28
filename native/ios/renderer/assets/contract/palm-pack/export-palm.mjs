// Original authored Blender Palm, not a model generator or decimator.
// Use the game's pinned Three GLB loader and preserve every authored lane.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {REVISION} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {islandGeometry} from '../../../../../../src/island-assets.js'
import {supportsPalmBlades} from '../../../../../../src/city/leaf-light.js'

const here=fileURLToPath(new URL('.',import.meta.url)),root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const pin='2bb35b1ea71b80acae63d5effbf8e616adc08274',tree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const git=(...args)=>execFileSync('git',['-C',root,...args],{maxBuffer:24*1024*1024})
const sha=b=>createHash('sha256').update(b).digest('hex')
const glbPath='public/islands.glb',glb=await readFile(join(root,glbPath))
assert.equal(git('rev-parse','HEAD:src').toString().trim(),tree)
assert.equal(git('rev-parse',pin+':src').toString().trim(),tree)
assert(glb.equals(git('show',pin+':'+glbPath)))
assert.equal(REVISION,'187')
const glbSha=sha(glb)
assert.equal(glbSha,'76fd5761deea3b84b820663d5f41f97208d60b6f6c7ffe627020df8f56e68e51')
const gltf=await new GLTFLoader().parseAsync(Uint8Array.from(glb).buffer,'')
const {palm}=islandGeometry(gltf),node=gltf.scene.getObjectByName('Palm')
assert.equal(node.geometry,palm)
assert.deepEqual(node.position.toArray(),[0,0,0]);assert.deepEqual(node.quaternion.toArray(),[0,0,0,1]);assert.deepEqual(node.scale.toArray(),[1,1,1])
const p=palm.getAttribute('position'),c=palm.getAttribute('color'),i=palm.index
assert.equal(Object.keys(palm.attributes).sort().join(','),'color,position')
assert.equal(p.count,3356);assert.equal(p.itemSize,3);assert.equal(p.array.constructor.name,'Float32Array')
assert.equal(c.count,p.count);assert.equal(c.itemSize,4);assert.equal(c.array.constructor.name,'Uint16Array');assert(c.normalized)
assert.equal(i.count,5034);assert.equal(i.array.constructor.name,'Uint16Array')
assert(supportsPalmBlades(palm)) // vertex ordinals are a real PC shader contract
palm.computeBoundingBox()
const bounds={min:palm.boundingBox.min.toArray(),max:palm.boundingBox.max.toArray()}
const HEADER=128,STRIDE=20,INDEX_BYTES=2,vertexOffset=HEADER,indexOffset=vertexOffset+p.count*STRIDE
const pack=Buffer.alloc(indexOffset+i.count*INDEX_BYTES)
pack.write('HWNMESH1',0,'ascii')
pack.writeUInt16LE(1,8);pack.writeUInt16LE(HEADER,10)
pack.writeUInt32LE(1,12) // layout flags: UInt16 color is normalized
pack.writeUInt32LE(p.count,16);pack.writeUInt32LE(i.count,20)
pack.writeUInt16LE(STRIDE,24);pack.writeUInt16LE(INDEX_BYTES,26)
pack.writeUInt32LE(vertexOffset,28);pack.writeUInt32LE(indexOffset,32);pack.writeUInt32LE(pack.length,36)
for(const [j,value] of [...bounds.min,...bounds.max].entries())pack.writeFloatLE(value,40+4*j)
Buffer.from(glbSha,'hex').copy(pack,64)
for(let j=0;j<3;j++)pack.writeFloatLE(node.position.getComponent(j),96+4*j)
pack.writeUInt32LE(1,108) // layout ID: f32x3 / unorm16x4 / u16 triangle indices
for(let n=0;n<p.count;n++){
  const at=vertexOffset+n*STRIDE
  for(let k=0;k<3;k++)pack.writeFloatLE(p.array[3*n+k],at+4*k)
  for(let k=0;k<4;k++)pack.writeUInt16LE(c.array[4*n+k],at+12+2*k)
}
for(let n=0;n<i.count;n++)pack.writeUInt16LE(i.array[n],indexOffset+n*INDEX_BYTES)
assert.equal(pack.length,77316)

// Separate one-asset extension, NOT a change to the original import catalog.
const original=JSON.parse(await readFile(join(here,'../catalog.v1.json'),'utf8'))
const asset=structuredClone(original.assets.find(a=>a.id==='city.foliage.palm'))
assert.equal(asset.source.revision,pin);assert.equal(asset.lods.length,1)
assert.deepEqual(asset.restBounds,bounds);assert.deepEqual(asset.pivots,[{id:'root',position:[0,0,0]}])
const mesh=asset.lods[0].meshes[0]
assert.equal(mesh.meshContract,'gltf-node-import-v2');assert.equal(mesh.estimateBasis,'source-decoded')
assert.equal(mesh.vertexCount,p.count);assert.equal(mesh.indexCount,i.count)
assert.equal(mesh.vertexStrideBytes,STRIDE);assert.equal(mesh.indexBytes,INDEX_BYTES)
assert.equal(asset.lods[0].budget.geometryBytes,pack.length-HEADER)
asset.source.inputs.push({path:glbPath,sha256:glbSha,bytes:glb.length})
mesh.artifactIds=['city.palm.native'];mesh.meshContract='native-mesh-v1';mesh.estimateBasis='native-packed'
const artifact={id:'city.palm.native',originPath:'native/ios/renderer/assets/contract/palm-pack/Palm.native.bin',
  packagePath:'city/foliage/palm.native.bin',format:'native-mesh-v1',sha256:sha(pack),bytes:pack.length}
const manifest=JSON.stringify({schemaVersion:1,coordinates:original.coordinates,artifacts:[artifact],assets:[asset]},null,2)+'\n'
const binaryPath=join(here,'Palm.native.bin'),manifestPath=join(here,'palm-catalog.v1.json')
if(process.argv[2]==='--write'){
  await writeFile(binaryPath,pack);await writeFile(manifestPath,manifest)
}else if(process.argv[2]==='--check'){
  assert((await readFile(binaryPath)).equals(pack),'Palm pack differs from exact source')
  assert.equal(await readFile(manifestPath,'utf8'),manifest,'Palm manifest differs from exact source')
}else throw new Error('Use --check or --write')
console.log('NATIVE_PALM_PACK_EXPORT',JSON.stringify({sourceGLBSha256:glbSha,packSha256:artifact.sha256,bytes:pack.length,vertexBytes:p.count*STRIDE,indexBytes:i.count*INDEX_BYTES,triangleCount:i.count/3,bounds}))
