// Extract one original authored structure from actual City writer output.
// The only geometry computation is the pinned game's own painter and writer.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {lockedSource,SOURCE,SRC_TREE,TILE_ID,ASSET_ID,PLACEMENT_ID,COLLISION,ARTIFACT_ID,SHADER,PRIMARY,sha} from './source-fixture.mjs'

const here=fileURLToPath(new URL('.',import.meta.url))
const args=process.argv.slice(2),mode=args[0],source=args[1]
assert(['--write','--check'].includes(mode)&&source&&args.length===2,'Use --write|--check <exact pinned source root>')
const src=await lockedSource(source)
const {tile,pool,TileWriter,sidewalk,stations,streetscape,districtArt}=src

// Run the actual ordered makeBlocks prefix for tile 170. Keep the true
// TileWriter lanes and triangle indices, not a standalone proxy geometry.
// Differentially remove only tile.heliosPool to identify the original
// contiguous insertion. A top-level recorder calls through to real methods.
function run(include){
  const t=include?tile:{...tile,heliosPool:undefined}
  const writer=new TileWriter();writer.templeFinish=false // stock touch City
  let capture=false,depth=0
  const ops=[]
  function record(name,args,start,end){ops.push({name,args:structuredClone(args),start,end})}
  for(const name of ['quad','box']){
    const original=writer[name].bind(writer)
    writer[name]=(...args)=>{
      const top=capture&&depth===0,start=writer.elements
      depth++
      try{return original(...args)}finally{depth--;if(top)record(name,args,start,writer.elements)}
    }
  }
  for(const name of ['glow','brush'])writer[name]=(...args)=>{if(capture)record(name,args,writer.elements,writer.elements)}
  sidewalk(writer,t,undefined);stations(writer,t);streetscape(writer,t)
  capture=true;districtArt(writer,t);capture=false
  return {ops,geometry:writer.finish()}
}
const authored=run(true),without=run(false)
const same=(a,b)=>a&&b&&a.name===b.name&&JSON.stringify(a.args)===JSON.stringify(b.args)
let prefix=0,suffix=0
while(prefix<without.ops.length&&same(authored.ops[prefix],without.ops[prefix]))prefix++
while(suffix<without.ops.length-prefix&&same(authored.ops.at(-1-suffix),without.ops.at(-1-suffix)))suffix++
assert.equal(prefix+suffix,without.ops.length,'Unexpected change outside authored pool insertion')
const only=authored.ops.slice(prefix,authored.ops.length-suffix)
const draws=only.filter(o=>o.name==='quad'||o.name==='box')
assert.equal(draws.filter(o=>o.name==='quad').length,90)
assert.equal(draws.filter(o=>o.name==='box').length,9)
assert.equal(only.filter(o=>o.name==='glow').length,5)
assert.equal(only.filter(o=>o.name==='brush').length,1)
const start=draws[0].start,end=draws.at(-1).end
assert.equal(end-start,864)
for(let i=0;i<draws.length-1;i++)assert.equal(draws[i].end,draws[i+1].start)
const g=authored.geometry,pos=g.getAttribute('position'),tint=g.getAttribute('tint'),idx=g.index
assert.deepEqual(Object.keys(g.attributes).sort(),['position','tint'])
assert.equal(pos.array.constructor.name,'Float32Array');assert.equal(pos.itemSize,3)
assert.equal(tint.array.constructor.name,'Uint8Array');assert.equal(tint.itemSize,4);assert(!tint.normalized)
assert.equal(idx.array.constructor.name,'Uint16Array')
const sourceIndices=Array.from(idx.array.subarray(start,end))
// Unique source ordinals preserve exact welding and triangle order. Store
// explicit corner UVs derived from the *original* WebGL vertex ID, so dense
// local reindexing does not change the material's corner convention.
const sourceVertexOrdinals=[],lookup=new Map()
const indices=sourceIndices.map(id=>{
  if(!lookup.has(id)){lookup.set(id,sourceVertexOrdinals.length);sourceVertexOrdinals.push(id)}
  return lookup.get(id)
})
const vertices=sourceVertexOrdinals.map(id=>{
  const lane=id%4
  return {p:Array.from(pos.array.subarray(id*3,id*3+3)),tint:Array.from(tint.array.subarray(id*4,id*4+4)),
    uv:[lane===1||lane===2?1:0,lane>1?1:0]}
})
assert(vertices.every(v=>v.p.every(Number.isFinite)&&[0,2,4,7].includes(v.tint[3])))
const restBounds={min:[0,1,2].map(k=>Math.min(...vertices.map(v=>v.p[k]))),max:[0,1,2].map(k=>Math.max(...vertices.map(v=>v.p[k])))}
const pivot=[pool.x,pool.y,pool.z]
const HEADER=128,STRIDE=24,INDEX_BYTES=2,vo=HEADER,io=vo+vertices.length*STRIDE
const pack=Buffer.alloc(io+indices.length*INDEX_BYTES)
const primary=src.inputs.find(x=>x.path===PRIMARY)
pack.write('HWNMESH1',0,'ascii');pack.writeUInt16LE(1,8);pack.writeUInt16LE(HEADER,10)
pack.writeUInt32LE(2,12);pack.writeUInt32LE(vertices.length,16);pack.writeUInt32LE(indices.length,20)
pack.writeUInt16LE(STRIDE,24);pack.writeUInt16LE(INDEX_BYTES,26)
pack.writeUInt32LE(vo,28);pack.writeUInt32LE(io,32);pack.writeUInt32LE(pack.length,36)
for(const [k,v] of [...restBounds.min,...restBounds.max].entries())pack.writeFloatLE(v,40+k*4)
Buffer.from(primary.sha256,'hex').copy(pack,64)
for(const [k,v] of pivot.entries())pack.writeFloatLE(v,96+k*4)
pack.writeUInt32LE(2,108)
for(const [n,v] of vertices.entries()){
  const at=vo+n*STRIDE
  v.p.forEach((value,k)=>pack.writeFloatLE(value,at+k*4))
  v.tint.forEach((value,k)=>pack.writeUInt8(value,at+12+k))
  v.uv.forEach((value,k)=>pack.writeFloatLE(value,at+16+k*4))
}
indices.forEach((value,k)=>pack.writeUInt16LE(value,io+k*2))
function indexDigest(values){const b=Buffer.alloc(4*values.length);values.forEach((v,k)=>b.writeUInt32LE(v,k*4));return sha(b)}
const artifact={id:ARTIFACT_ID,originPath:'native/ios/renderer/assets/contract/city-structure-pack/HeliosWestPool.native.bin',packagePath:'city/structures/helios-west-pool.native.bin',format:'native-mesh-v1',sha256:sha(pack),bytes:pack.length}
// Raw tint bytes are carried as packed uchar4Normalized storage; the shader
// reads RGB/255 and reconstructs the *integer material kind* by round(a*255).
// It is not opacity. Explicit float2 UV exactly preserves source corner lanes.
const material={id:'facade',model:'legacy-analytic',alphaMode:'opaque',doubleSided:true,shaderContract:SHADER,textureBindings:[]}
const asset={id:ASSET_ID,assetClass:'prop',source:{kind:'game-bake',revision:SOURCE,inputs:src.inputs,receipts:[]},deformation:'rigid',
  restBounds,pivots:[{id:'root',position:pivot}],collision:{mode:'external',reference:COLLISION},materials:[material],textures:[],
  lods:[{id:'authored',minProjectedPixels:0,restBounds,meshes:[{id:'pool-static',selector:'tile-170-pool-0',materialId:material.id,
    meshContract:'native-mesh-v1',artifactIds:[ARTIFACT_ID],vertexCount:vertices.length,indexCount:indices.length,vertexStrideBytes:STRIDE,indexBytes:INDEX_BYTES,
    estimateBasis:'native-packed',attributes:['position-f32x3','color-unorm8x4','uv-f32x2'],restBounds}],textureIds:[],budget:{geometryBytes:pack.length-HEADER,textureBytes:0}}]}
const catalog={schemaVersion:1,coordinates:{units:'metres',handedness:'right',positiveX:'right',positiveY:'up',forward:'-z'},artifacts:[artifact],assets:[asset]}
const glows=only.filter(o=>o.name==='glow').map(({args:[x,y,z,hex,extent]})=>({position:[x,y,z].map(Math.fround),tint:[(hex>>16)&255,(hex>>8)&255,hex&255],extent:Math.fround(extent)}))
const brushes=only.filter(o=>o.name==='brush').map(({args})=>args)
const placement={schemaVersion:1,sourceRevision:SOURCE,sourceTree:SRC_TREE,primarySourceSHA256:primary.sha256,assetID:ASSET_ID,id:PLACEMENT_ID,
  tileID:TILE_ID,tileOrigin:[tile.x-60,tile.z-60],tileCenter:[tile.x,tile.z],worldSize:src.size,poolIndex:0,canonicalRoot:pivot,canonicalPositionsAreWorldSpace:true,
  collision:{reference:COLLISION,poolIndex:0,postSerials:src.postSerials},
  sourceGeometry:{indexStart:start,indexEnd:end,indexSHA256:indexDigest(sourceIndices),sourceVertexOrdinals,ordinalSHA256:indexDigest(sourceVertexOrdinals),
    vertexCount:vertices.length,indexCount:indices.length,materialModes:[...new Set(vertices.map(v=>v.tint[3]))].sort((a,b)=>a-b)},
  deferredEffects:{glows,groundBrushes:brushes}}
const json=o=>JSON.stringify(o,null,2)+'\n'
const files=[['HeliosWestPool.native.bin',pack],['structure-catalog.v1.json',json(catalog)],['structure-placement.v1.json',json(placement)]]
for(const [name,data] of files){
  if(mode==='--write')await writeFile(join(here,name),data)
  else assert((await readFile(join(here,name))).equals(Buffer.from(data)),`Exact source pack changed: ${name}`)
}
console.log('NATIVE_CITY_STRUCTURE_EXPORT',JSON.stringify({asset:ASSET_ID,byteCount:pack.length,sha256:artifact.sha256,vertexCount:vertices.length,indexCount:indices.length,bounds:restBounds,sourceIndexRange:[start,end],modes:placement.sourceGeometry.materialModes,glows:glows.length,brushes:brushes.length,sourcePrimarySHA:primary.sha256}))
