// Sidecar only. No modification of the immutable static base mesh.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import * as T from 'three'
import {makeCar} from '../../../../../src/cars.js'
import {models,stockFinish,rims} from '../../../../../src/garage.js'
import {dryConstants} from './dry-material-reference.mjs'

const dir=new URL('.',import.meta.url),root=fileURLToPath(new URL('../../../../../',dir))
const write=process.argv[2]==='--write'
assert(process.argv.length===2||process.argv.length===3&&['--write','--check'].includes(process.argv[2]),'Use --write or --check')
const revision='2bb35b1ea71b80acae63d5effbf8e616adc08274',ID=31
const baseSha='3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca'
const sha=value=>createHash('sha256').update(value).digest('hex')
const baseBytes=await readFile(new URL('../ZxcMobile.json',dir)),base=JSON.parse(baseBytes)
const proven=JSON.parse(await readFile(new URL('../ZxcMobile.provenance.json',dir)))
assert.equal(sha(baseBytes),baseSha)
assert.equal(proven.assetSha256,baseSha)
assert.equal(base.schemaVersion,1);assert.equal(base.sourceRevision,revision);assert.equal(base.vehicleId,ID)
assert.equal(proven.sourceRevision,revision);assert.equal(T.REVISION,'187')
assert.equal(Object.keys(proven.sourceSha256).length,97)
for(const [path,digest] of Object.entries(proven.sourceSha256)){
  const bytes=await readFile(join(root,path))
  assert.equal(sha(bytes),digest,'source input changed: '+path)
  if(write)assert(bytes.equals(execFileSync('git',['show',revision+':'+path],{cwd:root,maxBuffer:16*1024*1024})),path+' differs from pinned source')
}
assert.equal(models[ID][0],'ZXC mobile')
const stock=stockFinish(ID),paint=stock.coat,rim=rims[stock.rim][1]
assert.equal(paint,0xc2cbd8);assert.equal(rim,0xffffff)
const car=makeCar(paint,'hero',ID,{},true)
const opaque={attributes:[],parts:[],materialGroups:[]},optical={attributes:[],indices:[],groups:[]}
const groups=new Map()
const mat4=new T.Matrix4(),instance=new T.Matrix4(),mat3=new T.Matrix3(),point=new T.Vector3(),normal=new T.Vector3()
const f32=a=>a.map(Math.fround)
const position=(g,i,m)=>f32(point.fromBufferAttribute(g.attributes.position,i).applyMatrix4(m).toArray())
const axis=(g,i,m)=>f32(normal.fromBufferAttribute(g.attributes.normal,i).applyMatrix3(m).toArray())
const areaSquared=(a,b,c)=>new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a))
  .cross(new T.Vector3().fromArray(c).sub(new T.Vector3().fromArray(a))).lengthSq()
function kindOf(w){
  if(w<0)return 'paint'
  if(w>=0&&w<=1)return 'trim'
  if(w>1&&w<=2)return 'brake'
  if(w>2&&w<=3)return 'rim'
  if(w===6)return 'factory'
  throw Error('Unexpected solid source tag '+w)
}
function group(kind,start){
  let g=groups.get(kind)
  if(!g){g={kind,triangles:0,indexRuns:[]};groups.set(kind,g)}
  const last=g.indexRuns.at(-1)
  if(last&&last[0]+last[1]===start)last[1]+=3
  else g.indexRuns.push([start,3])
  g.triangles++
}

function solid(mesh,p,index){
  const g=mesh.geometry,f=g.attributes.finish,n=g.attributes.normal
  assert(n.normalized&&n.array instanceof Int16Array&&f.itemSize===4)
  mat4.copy(mesh.matrixWorld)
  if(index!==undefined){mesh.getMatrixAt(index,instance);mat4.multiply(instance)}
  mat3.setFromMatrix4(mat4)
  const used=new Set(),triangles=[]
  for(let offset=0;offset<g.index.count;offset+=3){
    const tri=[g.index.getX(offset),g.index.getX(offset+1),g.index.getX(offset+2)]
    const tags=tri.map(i=>f.getW(i))
    if(tags.every(w=>w===4))continue
    assert(!tags.includes(4))
    if(areaSquared(...tri.map(i=>position(g,i,mat4)))===0)continue
    for(const i of tri)used.add(i)
    triangles.push(tri)
  }
  assert.equal(opaque.attributes.length,p.firstVertex)
  const mapped=new Map()
  for(const i of [...used].sort((a,b)=>a-b)){
    const at=opaque.attributes.length
    const xyz=position(g,i,mat4),normal=axis(g,i,mat3)
    const raw=[f.getX(i),f.getY(i),f.getZ(i),f.getW(i)]
    assert.deepEqual(xyz,base.vertices[at].slice(0,3),'golden base position')
    assert(normal.every(v=>Number.isFinite(v)&&Math.abs(v)<=2)&&raw.every(v=>Number.isFinite(v)&&Math.abs(v)<=16))
    mapped.set(i,at)
    opaque.attributes.push([...normal,...raw])
  }
  assert.equal(mapped.size,p.vertices);assert.equal(triangles.length,p.triangles)
  let cursor=p.firstIndex
  for(const [a,b,c] of triangles){
    const kind=kindOf(f.getW(a))
    assert.equal(kindOf(f.getW(b)),kind);assert.equal(kindOf(f.getW(c)),kind)
    const order=mat4.determinant()<0?[a,c,b]:[a,b,c]
    group(kind,cursor)
    for(const i of order)assert.equal(mapped.get(i),base.indices[cursor++],'golden base index order')
  }
  opaque.parts.push({name:p.name,firstVertex:p.firstVertex,vertexCount:p.vertices,firstIndex:p.firstIndex,indexCount:p.triangles*3})
}
function glazing(mesh,kind){
  const g=mesh.geometry,tag=g.attributes.glazing,uv=g.attributes.color,n=g.attributes.normal
  assert(n.normalized&&n.array instanceof Int16Array&&tag.array instanceof Uint8Array&&uv.itemSize===3)
  mat4.copy(mesh.matrixWorld);mat3.setFromMatrix4(mat4)
  const used=new Set(),triangles=[]
  for(let offset=0;offset<g.index.count;offset+=3){
    const tri=[g.index.getX(offset),g.index.getX(offset+1),g.index.getX(offset+2)]
    const t=tag.getX(tri[0]);assert([0,1,2].includes(t)&&tri.every(i=>tag.getX(i)===t))
    if(t!==kind)continue
    assert(areaSquared(...tri.map(i=>position(g,i,mat4)))>0)
    for(const i of tri)used.add(i)
    triangles.push(tri)
  }
  const firstVertex=optical.attributes.length,firstIndex=optical.indices.length,map=new Map()
  for(const i of [...used].sort((a,b)=>a-b)){
    const xyz=position(g,i,mat4),normal=axis(g,i,mat3)
    const sample=[uv.getX(i),uv.getY(i),uv.getZ(i)]
    assert(xyz.every(v=>Number.isFinite(v)&&Math.abs(v)<20)&&normal.every(v=>Number.isFinite(v)&&Math.abs(v)<=2))
    assert(sample.every((v,n)=>Number.isFinite(v)&&(n<2?v>=0&&v<=1:Math.abs(v)<=1)))
    map.set(i,optical.attributes.length)
    optical.attributes.push([...xyz,...normal,...sample,kind])
  }
  for(const tri of triangles)for(const i of tri)optical.indices.push(map.get(i))
  optical.groups.push({kind,firstVertex,vertexCount:used.size,firstIndex,indexCount:triangles.length*3})
}
let shaderSHA256,paintLinear,rimLinear
try{
  car.userData.customize(paint,false,rim)
  car.updateMatrixWorld(true)
  const meshes=[],panes=[]
  car.traverse(o=>{if(o.geometry?.attributes.finish)meshes.push(o);if(o.geometry?.attributes.glazing)panes.push(o)})
  assert.equal(meshes.length,2);assert.equal(meshes[1].count,4);assert.equal(panes.length,1)
  const m=meshes[0].material,glass=panes[0].material
  paintLinear=m.uniforms.paintColor.value.toArray();rimLinear=m.uniforms.rimColor.value.toArray()
  assert(m.side===T.DoubleSide&&glass.side===T.FrontSide&&glass.transparent&&!glass.depthWrite)
  assert(glass.blendSrc===T.OneFactor&&glass.blendDst===T.OneMinusSrcAlphaFactor)
  // Pin exact original shader strings alongside the committed source hashes.
  // Reference smoke assertions identify the dry subset; no GLSL executes.
  for(const formula of ['(.56+.5*facing) * smoothstep(-.075,.75,position.y)','paintColor * .089',
    'vec3(.020,.022,.025)','vec3(.042,.044,.047)','finish.rgb*(.78+.22*abs(n.y)),.38',
    'finish.w-2.','braking * vec3(.6,.21,.095)'])assert(m.vertexShader.includes(formula),formula)
  for(const formula of ['smoothstep(.015,.39,R.y)','vec3(.061,.007,.076)','vec3(.24,.062,.27)',
    'vec3(.81,.29,.07)','vec3(.022,.028,.039)','vec3(.47,.52,.59)','env=mix(env,studio,.61*(1.-submerged))','gloss * env * (.31+rim*rim)'])assert(m.fragmentShader.includes(formula),formula)
  for(const formula of ['smoothstep(-.32,.68,R.y)','vec3(.026,.050,.073)','vec3(.18,.29,.39)',
    'reflectance=.32+.34*f+.13*frit+.04*sky','reflectance=.058+.24*f+.08*ribbon',
    'sampleAt.a>1.5?.012:.14','gain=reflectance*mix(.94,1.,f)*visible'])assert(glass.fragmentShader.includes(formula),formula)
  shaderSHA256={bodyVertex:sha(m.vertexShader),bodyFragment:sha(m.fragmentShader),
    opticalVertex:sha(glass.vertexShader),opticalFragment:sha(glass.fragmentShader)}
  solid(meshes[0],proven.parts[0])
  for(let i=0;i<4;i++)solid(meshes[1],proven.parts[i+1],i)
  glazing(panes[0],1);glazing(panes[0],2)
}finally{car.userData.release()}
opaque.materialGroups=[...groups.values()]
const fallback=proven.parts[5]
assert.equal(opaque.attributes.length,fallback.firstVertex)
assert.equal(opaque.parts.at(-1).firstIndex+opaque.parts.at(-1).indexCount,fallback.firstIndex)
assert.equal(opaque.attributes.length,23484);assert.equal(fallback.firstIndex,56796)
assert.equal(optical.attributes.length,903);assert.equal(optical.indices.length,4392)
assert.deepEqual(optical.groups.map(g=>[g.kind,g.vertexCount,g.indexCount]),[[1,567,2736],[2,336,1656]])
assert.deepEqual(optical.attributes.slice(0,567).map(v=>v.slice(0,3)),base.vertices.slice(fallback.firstVertex).map(v=>v.slice(0,3)))
assert.deepEqual(optical.indices.slice(0,2736).map(i=>i+fallback.firstVertex),base.indices.slice(fallback.firstIndex))
const material={schemaVersion:1,sourceRevision:revision,vehicleId:ID,
  baseAsset:{sha256:baseSha,vertexCount:base.vertices.length,indexCount:base.indices.length,
    opaqueVertexCount:opaque.attributes.length,opaqueIndexCount:fallback.firstIndex},
  stock:{paintHex:'C2CBD8',rimHex:'FFFFFF',paintLinear,rimLinear},opaque,optical,dryShader:dryConstants}
const json=JSON.stringify(material)+'\n'
assert(Buffer.byteLength(json)<8*1024*1024)
const receipt={schemaVersion:1,sourceRevision:revision,vehicleId:ID,baseAssetSHA256:baseSha,
  assetSHA256:sha(json),assetBytes:Buffer.byteLength(json),sourceShaderSHA256:shaderSHA256,
  sourceSha256:proven.sourceSha256,opaqueVertices:opaque.attributes.length,opaqueIndices:fallback.firstIndex,
  materialGroups:opaque.materialGroups.map(({kind,triangles,indexRuns})=>({kind,triangles,runs:indexRuns.length})),
  opticalVertices:optical.attributes.length,opticalIndices:optical.indices.length,opticalGroups:optical.groups,
  omitted:['additive halo kind 0 and contact shadow','shader-positioned plate glyphs and exact zero-area body faces (as in original static mesh)',
    'dynamic rain, submerged/abyss, pass-road, fog and coverage/echo','PC lacquer/local lights, vinyl, paint-depth and dynamic detail strips',
    'browser tone mapping, color-space conversion and blending parity']}
for(const [name,value] of [['ZxcMobile.materials.json',json],['ZxcMobile.materials.provenance.json',JSON.stringify(receipt,null,2)+'\n']]){
  if(write)await writeFile(new URL(name,dir),value)
  else assert((await readFile(new URL(name,dir))).equals(Buffer.from(value)),name+' differs from golden')
}
console.log(JSON.stringify({sourceRevision:revision,baseSha,assetSha:receipt.assetSHA256,assetBytes:receipt.assetBytes,
  opaqueVertices:receipt.opaqueVertices,opaqueIndices:receipt.opaqueIndices,materialGroups:receipt.materialGroups,
  opticalVertices:receipt.opticalVertices,opticalIndices:receipt.opticalIndices,opticalGroups:receipt.opticalGroups}))
