// Rebuild the static native model from the exact authored Three geometry.
// Requires the project's npm ci dependencies and Node 24 (module hooks).
// Default checks the committed golden; --write additionally verifies the
// historical Git blobs before publishing new bytes in this directory.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {registerHooks} from 'node:module'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {join,relative} from 'node:path'
import * as THREE from 'three'

const HERE=fileURLToPath(new URL('.',import.meta.url))
const ROOT=fileURLToPath(new URL('../../../../',import.meta.url))
const SOURCE='2bb35b1ea71b80acae63d5effbf8e616adc08274',ID=1
const write=process.argv[2]==='--write'
assert(process.argv.length===2||process.argv.length===3&&['--write','--check'].includes(process.argv[2]),'Use --write or --check')
const sha=value=>createHash('sha256').update(value).digest('hex')
const inputs=new Set(['package.json','package-lock.json'])
const sourcePrefix=pathToFileURL(join(ROOT,'src')+'/').href
const hooks=registerHooks({
  resolve(spec,context,next){
    const value=next(spec,context)
    if(value.url?.startsWith(sourcePrefix))inputs.add(relative(ROOT,fileURLToPath(value.url)).replaceAll('\\','/'))
    return value
  }
})
let makeCar,models,stockFinish,paints,rims
try{
  ;({makeCar}=await import(new URL('src/cars.js',pathToFileURL(ROOT)).href))
  ;({models,stockFinish,paints,rims}=await import(new URL('src/garage.js',pathToFileURL(ROOT)).href))
}finally{hooks.deregister()}
assert.equal(THREE.REVISION,'187')
assert.equal(models[ID][0],'Kaido')
const finish=stockFinish(ID),paint=paints[finish.paint][1],rim=rims[finish.rim][1]
assert.equal(finish.stripe,false)
const car=makeCar(paint,'hero',ID,{},true)
const vertices=[],indices=[],parts=[]
const vec=new THREE.Vector3(),instance=new THREE.Matrix4(),transform=new THREE.Matrix4()
const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
function exportMesh(mesh,part,instanceIndex){
  transform.copy(mesh.matrixWorld)
  if(instanceIndex!==undefined){
    mesh.getMatrixAt(instanceIndex,instance)
    transform.multiply(instance)
  }
  // The left wheels use a mirrored local X scale. Keep the same exterior
  // winding as their authored geometry after moving into car-local metres.
  const mirrored=transform.determinant()<0
  const g=mesh.geometry,p=g.attributes.position,f=g.attributes.finish,i=g.index
  assert(p&&f?.itemSize===4&&p.count===f.count&&i&&i.count%3===0)
  assert(p.count<=20_000&&i.count<=60_000)
  const map=new Map(),used=new Set(),faces=[]
  let skippedGlyphTriangles=0
  for(let n=0;n<i.count;n+=3){
    const tri=[i.getX(n),i.getX(n+1),i.getX(n+2)]
    assert(tri.every(index=>Number.isSafeInteger(index)&&index>=0&&index<p.count))
    const glyphs=tri.filter(index=>f.getW(index)===4)
    if(glyphs.length){
      assert.equal(glyphs.length,3,'Never drop part of an authored solid triangle')
      skippedGlyphTriangles++
      continue
    }
    for(const index of tri)used.add(index)
    faces.push(tri)
  }
  const firstVertex=vertices.length,firstIndex=indices.length
  const coat=mesh.material.uniforms.paintColor.value,metal=mesh.material.uniforms.rimColor.value
  for(const index of [...used].sort((a,b)=>a-b)){
    vec.fromBufferAttribute(p,index).applyMatrix4(transform)
    const xyz=vec.toArray().map(Math.fround)
    let tag=f.getW(index)
    const albedo=[f.getX(index),f.getY(index),f.getZ(index)]
    assert(Number.isFinite(tag)&&tag<=5&&tag!==4)
    // The source stores linear trim/glass RGB and multiplicative paint/rim
    // coefficients. Bake only the chosen stock materials, not view-dependent
    // reflection, gloss, directional lighting, braking or glass parallax.
    const tint=tag<0?coat:tag>2&&tag<=3?metal:null
    if(tint){albedo[0]*=tint.r;albedo[1]*=tint.g;albedo[2]*=tint.b}
    assert(albedo.every(Number.isFinite)&&xyz.every(v=>Number.isFinite(v)&&Math.abs(v)<20))
    for(let axis=0;axis<3;axis++){lo[axis]=Math.min(lo[axis],xyz[axis]);hi[axis]=Math.max(hi[axis],xyz[axis])}
    map.set(index,vertices.length)
    vertices.push([...xyz,...albedo.map(v=>Math.fround(Math.min(1,Math.max(0,v))))])
  }
  for(const [a,b,c] of faces){
    const row=mirrored?[a,c,b]:[a,b,c]
    for(const index of row)indices.push(map.get(index))
  }
  parts.push({name:part,sourceVertices:p.count,sourceTriangles:i.count/3,
    firstVertex,vertices:vertices.length-firstVertex,firstIndex,triangles:(indices.length-firstIndex)/3,
    skippedGlyphTriangles,mirrored})
}
try{
  car.userData.customize(paint,false,rim)
  car.userData.drive(0,0,0,0,0,0)
  car.updateMatrixWorld(true)
  const body=[],tyres=[]
  car.traverse(o=>{
    if(!o.geometry?.attributes.finish)return
    if(o.isInstancedMesh)tyres.push(o)
    else if(o.isMesh)body.push(o)
  })
  assert.equal(body.length,1);assert.equal(tyres.length,1);assert.equal(tyres[0].count,4)
  exportMesh(body[0],'body')
  for(let i=0;i<4;i++)exportMesh(tyres[0],'wheel-'+i,i)
}finally{car.userData.release()}
assert(vertices.length>0&&vertices.length<=200_000&&indices.length<=600_000)
const model={schemaVersion:1,sourceRevision:SOURCE,vehicleId:ID,vertices,indices}
const json=JSON.stringify(model)+'\n'
const hashes={}
for(const path of [...inputs].sort()){
  const bytes=await readFile(join(ROOT,path))
  if(write){
    const pinned=execFileSync('git',['show',SOURCE+':'+path],{cwd:ROOT,maxBuffer:16*1024*1024})
    assert(bytes.equals(pinned),'Source differs from pinned revision: '+path)
  }
  hashes[path]=sha(bytes)
}
const receipt={
  schemaVersion:1,sourceRevision:SOURCE,vehicleId:ID,vehicleName:models[ID][0],
  threeRevision:THREE.REVISION,units:'metres',axes:'X right, Y up, -Z forward',
  finish:{paint:paints[finish.paint][0],paintHex:paint.toString(16).padStart(6,'0').toUpperCase(),
    rims:rims[finish.rim][0],rimHex:rim.toString(16).padStart(6,'0').toUpperCase()},
  assetSha256:sha(json),assetBytes:Buffer.byteLength(json),
  vertices:vertices.length,triangles:indices.length/3,bounds:{min:lo,max:hi},parts,
  omitted:['plate glyph triangles (shader-positioned)','additive lamp halo mesh','contact shadow mesh',
    'shader lighting/reflection/glazing/print effects','texture coordinates, normals, animation, body kits'],
  sourceSha256:hashes
}
const files={'Kaido.json':json,'Kaido.provenance.json':JSON.stringify(receipt,null,2)+'\n'}
for(const [path,value] of Object.entries(files)){
  if(write)await writeFile(join(HERE,path),value)
  else assert((await readFile(join(HERE,path))).equals(Buffer.from(value)),path+' differs from the generated golden')
}
console.log(JSON.stringify({sourceRevision:SOURCE,vertices:receipt.vertices,triangles:receipt.triangles,
  bounds:receipt.bounds,assetSha256:receipt.assetSha256,assetBytes:receipt.assetBytes,inputs:inputs.size,parts}))
