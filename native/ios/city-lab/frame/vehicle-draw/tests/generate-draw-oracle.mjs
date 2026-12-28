// Independent actual original pose oracle + actual pinned Three reference
// camera matrices and existing immutable ZXC source asset ranges. No game
// execution beyond the separately qualified original City.step fixture.
import assert from 'node:assert/strict'
import {readFile,writeFile,realpath} from 'node:fs/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url)),[input,output]=process.argv.slice(2)
assert(input&&output&&process.argv.length===4)
const modules=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'))
const T=await import(pathToFileURL(join(modules,'three/build/three.module.js')).href);assert.equal(T.REVISION,'187')
const sha=a=>createHash('sha256').update(a).digest('hex')
const pose=JSON.parse(await readFile(input)),assets=join(root,'native/ios/renderer/assets')
const base=await readFile(join(assets,'ZxcMobile.json')),side=await readFile(join(assets,'materials/ZxcMobile.materials.json'))
const b=JSON.parse(base),s=JSON.parse(side)
assert.equal(b.sourceRevision,pose.artPin);assert.equal(s.sourceRevision,pose.artPin);assert.equal(b.vehicleId,31);assert.equal(s.vehicleId,31)
const baseSHA='3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca',sideSHA='26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd'
function sourcePair(b,s){assert.equal(b.length,3034087);assert.equal(s.length,2891837);assert.equal(sha(b),baseSHA);assert.equal(sha(s),sideSHA)}
sourcePair(base,side)
// Independent receipt negatives, not a Linux execution of the Apple
// production decoder. --metal exercises that unchanged real decoder.
const changedBase=Buffer.from(base),changedSide=Buffer.from(side);changedBase[24]^=1;changedSide[128]^=1
for(const [a,b] of [[changedBase,side],[base,changedSide],[base.subarray(0,-1),side],[base,side.subarray(0,-1)],[side,base]])assert.throws(()=>sourcePair(a,b))
assert.equal(pose.coverage.neutralCorners,61188);assert.equal(s.baseAsset.sha256,sha(base));assert.equal(s.baseAsset.opaqueIndexCount,56796)
const parts=s.opaque.parts.map(p=>[p.firstVertex,p.vertexCount,p.firstIndex,p.indexCount]),optics=s.optical.groups.map(p=>[p.kind,p.firstVertex,p.vertexCount,p.firstIndex,p.indexCount])
for(const [vs,vc,is,ic] of parts)for(const id of b.indices.slice(is,is+ic))assert(id>=vs&&id<vs+vc)
for(const [kind,vs,vc,is,ic] of optics)for(const id of s.optical.indices.slice(is,is+ic)){assert(id>=vs&&id<vs+vc);assert.equal(s.optical.attributes[id][9],kind)}
assert.deepEqual(parts.map(p=>p.slice(2)),pose.parts);assert.deepEqual(optics.map(p=>[p[0],p[4]]),[[1,2736],[2,1656]])
// Shader held unchanged by this lane, actual existing source material
// shader entry points/ABI and premultiplied optics witnessed in the repo.
const shader=await readFile(join(root,'native/ios/renderer/materials/ZxcMaterialShaders.metal'),'utf8')
assert.equal(sha(shader),'067de9093b9f774a296d8b3549dd804fe7b3bfc6dcb8e19a1a3c143b85aeb659')
for(const name of ['zxcMaterialOpaqueVertex','zxcMaterialOpaqueFragment','zxcMaterialOpticalVertex','zxcMaterialOpticalFragment'])assert(shader.includes(name))
const wrap=x=>x-2160*Math.floor((x+1080)/2160)
const glToMetal=new T.Matrix4().set(1,0,0,0,0,1,0,0,0,0,.5,.5,0,0,0,1)
let views=0
for(const trace of pose.traces)for(const row of trace.samples){
  const [x,y,z]=row.matrices[0].slice(12,15),cx=Math.fround(x+wrap(-x)),cz=Math.fround(z+wrap(120-z))
  const sector={eye:[cx,52,cz],projection:[1/120,0,0,0,0,0,-.01,0,0,-1/120,0,0,-cx/120,cz/120,.5,1].map(Math.fround)}
  const camera=new T.OrthographicCamera(-4,4,4,-4,.23,40);camera.position.set(x+6,y+3.5,z+7);camera.lookAt(x,y+.65,z);camera.updateMatrixWorld(true)
  const detail={eye:camera.position.toArray().map(Math.fround),projection:glToMetal.clone().multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse).elements.map(Math.fround)}
  row.views=[sector,detail];views+=2
}
const bytes=(s.opaque.attributes.length+s.optical.attributes.length)*48+(s.baseAsset.opaqueIndexCount+s.optical.indices.length)*4
assert.equal(bytes,1415328)
const resource={sourceRevision:pose.artPin,baseSHA256:sha(base),sidecarSHA256:sha(side),vehicleID:31,opaqueVertices:s.opaque.attributes.length,opaqueIndices:s.baseAsset.opaqueIndexCount,opticVertices:s.optical.attributes.length,opticIndices:s.optical.indices.length}
await writeFile(output,JSON.stringify({...pose,resource,shaderSHA256:sha(shader),optics,views,bufferBytes:bytes}))
console.log('CITY_VEHICLE_DRAW_ORACLE',JSON.stringify({samples:pose.coverage.total,views,neutralSourceCorners:61188,sourceReceiptNegatives:5,opaqueRanges:pose.parts,opticalGroups:optics,bufferBytes:bytes,shaderSHA256:sha(shader)}))
