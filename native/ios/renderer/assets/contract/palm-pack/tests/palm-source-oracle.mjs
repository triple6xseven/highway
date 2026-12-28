// Independent byte/ordinal and actual source-instancing witness.
// Original makePalms is run as a host fixture, not a game/device/GPU run.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {islandGeometry} from '../../../../../../../src/island-assets.js'
import {supportsPalmBlades} from '../../../../../../../src/city/leaf-light.js'
import {makePalms} from '../../../../../../../src/city/nightlife.js'
import {forest} from '../../../../../../../src/city/street-plan.js'
import {wrap,size,half} from '../../../../../../../src/city/grid.js'
import {regrow} from '../../../../../../../src/city/street.js'

const root=fileURLToPath(new URL('../../../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args])
const pin='2bb35b1ea71b80acae63d5effbf8e616adc08274',sha=b=>createHash('sha256').update(b).digest('hex')
assert.equal(git('rev-parse','HEAD:src').toString().trim(),'bdbde5d7dbbece7035d350a02891de8e59e17daf')
assert.equal(T.REVISION,'187');assert.equal(size,2160);assert.equal(half,1080);assert.equal(regrow,16)
assert.equal(forest.palm.length,76)
const glb=await readFile(new URL('../../../../../../../public/islands.glb',import.meta.url))
assert(glb.equals(git('show',pin+':public/islands.glb')))
const gltf=await new GLTFLoader().parseAsync(Uint8Array.from(glb).buffer,'')
const {palm}=islandGeometry(gltf),pack=await readFile(new URL('../Palm.native.bin',import.meta.url))
const manifest=JSON.parse(await readFile(new URL('../palm-catalog.v1.json',import.meta.url),'utf8'))
assert.equal(manifest.artifacts[0].sha256,sha(pack));assert.equal(manifest.assets[0].source.revision,pin)
assert.equal(pack.subarray(0,8).toString('ascii'),'HWNMESH1')
const orig=palm.getAttribute('position'),color=palm.getAttribute('color'),index=palm.index
assert.equal(pack.readUInt32LE(16),orig.count);assert.equal(pack.readUInt32LE(20),index.count)
assert.equal(pack.readUInt32LE(28),128);assert.equal(pack.readUInt32LE(32),67248);assert.equal(pack.readUInt32LE(36),pack.length)
assert.equal(pack.subarray(64,96).toString('hex'),sha(glb))
const positions=new Float32Array(orig.count*3),colors=new Uint16Array(color.count*4),indices=new Uint16Array(index.count)
const bits=new DataView(new ArrayBuffer(4)),word=x=>{bits.setFloat32(0,x,true);return bits.getUint32(0,true)}
for(let n=0;n<orig.count;n++){
  for(let k=0;k<3;k++){
    const at=128+n*20+k*4,expected=word(orig.array[n*3+k])
    assert.equal(pack.readUInt32LE(at),expected,'exact authored position bits')
    positions[n*3+k]=pack.readFloatLE(at)
  }
  for(let k=0;k<4;k++){
    const raw=pack.readUInt16LE(128+n*20+12+2*k)
    assert.equal(raw,color.array[n*4+k],'exact normalized UInt16 stored color')
    colors[n*4+k]=raw
    assert.equal(raw/65535,color[['getX','getY','getZ','getW'][k]](n),'exact normalized shader color')
  }
}
for(let n=0;n<index.count;n++){
  const raw=pack.readUInt16LE(67248+n*2)
  assert.equal(raw,index.array[n],'exact triangle winding/vertex ordinal')
  indices[n]=raw
}
const decoded=new T.BufferGeometry()
decoded.setAttribute('position',new T.BufferAttribute(positions,3))
decoded.setAttribute('color',new T.BufferAttribute(colors,4,true))
decoded.setIndex(new T.BufferAttribute(indices,1))
assert(supportsPalmBlades(palm));assert(supportsPalmBlades(decoded))
const reordered=decoded.clone()
reordered.index.setX(0,1);assert(!supportsPalmBlades(reordered))
decoded.computeBoundingBox();palm.computeBoundingBox()
assert.deepEqual(decoded.boundingBox.min.toArray(),palm.boundingBox.min.toArray())
assert.deepEqual(decoded.boundingBox.max.toArray(),palm.boundingBox.max.toArray())
assert.equal(Object.keys(decoded.attributes).sort().join(','),'color,position')
const build=geometry=>{
  const u={reach:{value:5000},pcEffects:{value:0}},scene=new T.Scene(),iterator=makePalms(scene,u,geometry,()=>{})
  let step;do{step=iterator.next()}while(!step.done)
  return {u,update:step.value,mesh:scene.children.find(m=>m.geometry===geometry)}
}
const original=build(palm),packed=build(decoded),rows=[]
const frustum=new T.Frustum(...Array.from({length:6},()=>new T.Plane(new T.Vector3(1,0,0),1e6)))
function sourceSite(site){
  return {id:site.id,x:site.x,y:site.y,z:site.z,angle:site.angle,scale:site.scale}
}
function receipt(test,player,time,hit=null,reduced=false,pc=false){
  const active=new Map()
  if(hit)active.set(hit.id,{at:hit.at,vx:hit.vx,vz:hit.vz})
  const g={player,time,streets:{active}}
  original.u.pcEffects.value=packed.u.pcEffects.value=pc?1:0
  original.update(g,frustum,false,reduced);packed.update(g,frustum,false,reduced)
  assert.equal(original.mesh.count,packed.mesh.count);assert.equal(original.mesh.visible,packed.mesh.visible)
  assert.equal(original.mesh.material.vertexShader,packed.mesh.material.vertexShader)
  assert.equal(original.mesh.material.fragmentShader,packed.mesh.material.fragmentShader)
  assert.equal(original.mesh.material.side,T.DoubleSide);assert(original.mesh.material.vertexColors)
  if(pc){
    assert(original.mesh.material.vertexShader.includes('gl_VertexID'))
    assert(original.mesh.material.fragmentShader.includes('leafTransmission'))
  }else{
    assert(original.mesh.material.vertexShader.includes('hue=color.rgb'))
    assert(original.mesh.material.fragmentShader.includes('dissolve(d,.37*reach,.61*reach)'))
  }
  const visible=new Set(),m=new T.Matrix4(),p=new T.Matrix4()
  for(let n=0;n<original.mesh.count;n++){
    original.mesh.getMatrixAt(n,m);packed.mesh.getMatrixAt(n,p)
    assert.deepEqual(m.elements,p.elements,'source renderer identical per-instance matrices')
    // Recover the genuine source tree identity via the actual distinct
    // Float32 nearest-periodic-image translation, never via row guessing.
    const sites=forest.palm.filter(t=>Math.fround(player.x+wrap(t.x-player.x))===m.elements[12]&&Math.fround(player.z+wrap(t.z-player.z))===m.elements[14])
    assert.equal(sites.length,1);const site=sites[0];visible.add(site.id)
    if(!hit||site.id===hit.id){
      rows.push({test,player,time,hit:hit&&site.id===hit.id?hit:null,reduced,pc,site:sourceSite(site),matrix:m.elements.slice()})
    }
  }
  if(hit&&!visible.has(hit.id)){
    const site=forest.palm.find(t=>t.id===hit.id)
    rows.push({test,player,time,hit,reduced,pc,site:sourceSite(site),matrix:null})
  }
}
for(const [x,z] of [[0,0],[-480,-180],[1079.75,200],[-1079.75,200],[0,1079.75],[0,-1079.75],[-16,264]]){
  receipt('stock-placement',{x,z},0)
}
receipt('pc-placement',{x:0,z:0},0,null,false,true)
const site=forest.palm[0],player={x:site.x,z:site.z}
const hit={id:site.id,at:0,vx:32,vz:-11}
for(const t of [0,.45,.95,1,1.4,1.8,1.8001,3,15.9,16,16.25,16.5,16.7]){
  receipt('hit-fall-hide-regrow',player,t,hit)
}
receipt('reduced-fall-hidden',player,.5,hit,true)
receipt('reduced-regrow',player,16.25,hit,true)
receipt('future-hit-not-active',player,0,{...hit,at:1})
receipt('zero-axis-source-control',player,.7,{...hit,vx:0,vz:0})
receipt('pc-regrow',player,16.25,hit,false,true)
original.update.releasePc();packed.update.releasePc()
assert(rows.some(r=>r.matrix===null))
assert(rows.some(r=>r.test==='hit-fall-hide-regrow'&&r.time===1.8&&r.matrix!==null))
assert(rows.some(r=>r.test==='pc-placement'&&r.pc))
assert(rows.some(r=>r.matrix&&Math.abs(r.matrix[12]-r.site.x)>2000||r.matrix&&Math.abs(r.matrix[14]-r.site.z)>2000),'actual toroidal image witness')
assert(rows.some(r=>r.test==='stock-placement'&&r.matrix&&r.matrix[13]===Math.fround(r.site.y-.12*r.site.scale)))
await writeFile(process.argv[2],JSON.stringify({pin,sourceGLBSha256:sha(glb),packSha256:sha(pack),positionWords:Array.from(orig.array,word),
  colorWords:Array.from(color.array),indices:Array.from(index.array),rows}))
console.log('NATIVE_PALM_SOURCE_PASS',JSON.stringify({positions:orig.count*3,normalizedColorComponents:color.count*4,indices:index.count,
  sourceTriangleOrdinals:index.count/3,actualRendererPoseRows:rows.length,hiddenDamageRows:rows.filter(r=>r.matrix===null).length,sourcePlants:forest.palm.length}))
