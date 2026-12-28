// Independent extraction oracle: record actual TileWriter insertion start
// at the real tile.heliosPool read and end at the authored final brush.
// This does not call the exporter or its differential operation matcher.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {lockedSource,SOURCE,SRC_TREE,TILE_ID,ASSET_ID,PLACEMENT_ID,COLLISION,ARTIFACT_ID,SHADER,PRIMARY,sha} from '../source-fixture.mjs'

const [source,output,contactFixture]=process.argv.slice(2)
assert(source&&output,'source root, oracle output, optional exact contact fixture required')
const src=await lockedSource(source)
const load=path=>import(pathToFileURL(join(src.root,path)).href)
const [{lights},T,{poolFloor}]=await Promise.all([load('src/city/nightlife.js'),load('node_modules/three/build/three.module.js'),load('src/city/helios-pools.js')])
const {tile,pool,TileWriter,sidewalk,stations,streetscape,districtArt}=src
const actual=new TileWriter();actual.templeFinish=false
const glowSource=lights(new T.Scene(),{}),brushes=[]
let start=-1,end=-1,reads=0,inside=false
actual.glow=(...args)=>{if(inside)glowSource.glow(...args)}
actual.brush=(...args)=>{
  if(inside){
    // The independently observed original final brush is the end marker,
    // not a geometry filter/selection based on visual bounding dimensions.
    brushes.push(args)
    assert.deepEqual(args,[pool.x,pool.z,pool.r,pool.r,2,.77]);end=actual.elements;inside=false
  }
}
// Actual stock mobile makeBlocks prefix for this tile (gate and parking
// absence independently qualified by lockedSource). Later tile geometry
// only appends vertices/indices; these original source ordinal lanes remain.
sidewalk(actual,tile,undefined);stations(actual,tile);streetscape(actual,tile)
const wrapped=new Proxy(tile,{get(target,key,receiver){
  if(key==='heliosPool'){
    reads++
    if(reads===1){assert.equal(start,-1);start=actual.elements;inside=true}
  }
  return Reflect.get(target,key,receiver)
}})
districtArt(actual,wrapped)
assert.equal(reads,2);assert.equal(start,1248);assert.equal(end,2112);assert(!inside)
const geometry=actual.finish(),position=geometry.getAttribute('position'),tint=geometry.getAttribute('tint')
const sourceIndices=Array.from(geometry.index.array.subarray(start,end))
const sourceOrdinals=Array.from(new Set(sourceIndices))
assert.equal(sourceOrdinals.length,276);assert.equal(sourceIndices.length,864)
const posBits=new Uint32Array(position.array.buffer,position.array.byteOffset,position.array.length)
const positionWords=sourceOrdinals.flatMap(i=>Array.from(posBits.subarray(i*3,i*3+3)))
const tintWords=sourceOrdinals.flatMap(i=>Array.from(tint.array.subarray(i*4,i*4+4)))
const uvWords=sourceOrdinals.flatMap(i=>[i%4===1||i%4===2?0x3f800000:0,i%4>=2?0x3f800000:0])
const indices=sourceIndices.map(v=>sourceOrdinals.indexOf(v))
const geometryBounds={min:[0,1,2].map(k=>Math.min(...sourceOrdinals.map(i=>position.array[i*3+k]))),max:[0,1,2].map(k=>Math.max(...sourceOrdinals.map(i=>position.array[i*3+k])))}
const modes=[...new Set(sourceOrdinals.map(i=>tint.array[i*4+3]))].sort((a,b)=>a-b)
const quadModes={}
for(let i=0;i<sourceIndices.length;i+=6){
  const slice=sourceIndices.slice(i,i+6),kind=tint.array[slice[0]*4+3]
  assert(slice.every(j=>tint.array[j*4+3]===kind))
  quadModes[kind]=(quadModes[kind]??0)+1
}
assert.deepEqual(modes,[0,2,4,7]);assert.equal(sourceIndices.length/6,144)
// Independent authored form partition: 12 water quads, 12 masonry outer
// wall + 6 mast quads, 12 rim + 24 lamp-post quads, and 54 solar rings +
// 24 lamp-cap quads. Verify the actual shallow water elevations too.
assert.deepEqual(quadModes,{'0':36,'2':78,'4':18,'7':12})
const waterY=[...new Set(sourceOrdinals.filter(i=>tint.array[i*4+3]===7).map(i=>position.array[i*3+1]))].sort((a,b)=>a-b)
assert.deepEqual(waterY,[Math.fround(pool.y+.29),Math.fround(pool.y+.337)])
const points=glowSource.finish(),gp=points.geometry.getAttribute('position'),gt=points.geometry.getAttribute('tint'),ge=points.geometry.getAttribute('extent')
assert.equal(gp.count,5);assert.equal(gt.count,5);assert.equal(ge.count,5);assert.equal(gt.normalized,true)
const glows=Array.from({length:gp.count},(_,i)=>({position:Array.from(gp.array.subarray(i*3,i*3+3)),tint:Array.from(gt.array.subarray(i*3,i*3+3)),extent:ge.array[i]}))
points.geometry.dispose();points.material.dispose()
function indexDigest(values){const b=Buffer.alloc(4*values.length);values.forEach((v,k)=>b.writeUInt32LE(v,4*k));return sha(b)}
const here=fileURLToPath(new URL('../',import.meta.url))
const pack=await readFile(join(here,'HeliosWestPool.native.bin')),placement=JSON.parse(await readFile(join(here,'structure-placement.v1.json'),'utf8')),catalog=JSON.parse(await readFile(join(here,'structure-catalog.v1.json'),'utf8'))
assert.equal(pack.length,8480);assert.equal(pack.toString('ascii',0,8),'HWNMESH1')
assert.equal(pack.readUInt16LE(8),1);assert.equal(pack.readUInt16LE(10),128);assert.equal(pack.readUInt32LE(12),2)
assert.equal(pack.readUInt32LE(16),sourceOrdinals.length);assert.equal(pack.readUInt32LE(20),sourceIndices.length)
assert.equal(pack.readUInt16LE(24),24);assert.equal(pack.readUInt16LE(26),2);assert.equal(pack.readUInt32LE(28),128);assert.equal(pack.readUInt32LE(32),6752)
assert.equal(pack.readUInt32LE(36),pack.length)
assert.deepEqual(Array.from({length:6},(_,k)=>pack.readFloatLE(40+4*k)),[...geometryBounds.min,...geometryBounds.max])
assert.equal(pack.subarray(64,96).toString('hex'),src.inputs.find(x=>x.path===PRIMARY).sha256)
assert.deepEqual(Array.from({length:3},(_,k)=>pack.readFloatLE(96+4*k)),[pool.x,pool.y,pool.z]);assert.equal(pack.readUInt32LE(108),2)
assert(pack.subarray(112,128).every(x=>x===0))
for(let i=0;i<sourceOrdinals.length;i++){
  const at=128+i*24
  assert.deepEqual(Array.from({length:3},(_,k)=>pack.readUInt32LE(at+4*k)),positionWords.slice(3*i,3*i+3),`original Float32 words vertex ${i}`)
  assert.deepEqual(Array.from(pack.subarray(at+12,at+16)),tintWords.slice(4*i,4*i+4),`original tint bytes vertex ${i}`)
  assert.deepEqual([pack.readUInt32LE(at+16),pack.readUInt32LE(at+20)],uvWords.slice(2*i,2*i+2),`original vertex ID corner ${i}`)
}
for(let i=0;i<indices.length;i++)assert.equal(sourceOrdinals[pack.readUInt16LE(6752+2*i)],sourceIndices[i],`original index and winding ${i}`)
assert.equal(placement.sourceRevision,SOURCE);assert.equal(placement.sourceTree,SRC_TREE);assert.equal(placement.tileID,TILE_ID)
assert.equal(placement.assetID,ASSET_ID);assert.equal(placement.id,PLACEMENT_ID);assert.equal(placement.canonicalPositionsAreWorldSpace,true)
assert.deepEqual(placement.canonicalRoot,[pool.x,pool.y,pool.z]);assert.deepEqual(placement.tileCenter,[tile.x,tile.z])
assert.deepEqual(placement.tileOrigin,[tile.x-src.block/2,tile.z-src.block/2]);assert.equal(placement.worldSize,src.size)
assert.deepEqual(placement.sourceGeometry.sourceVertexOrdinals,sourceOrdinals)
assert.equal(placement.sourceGeometry.indexSHA256,indexDigest(sourceIndices));assert.equal(placement.sourceGeometry.ordinalSHA256,indexDigest(sourceOrdinals))
assert.deepEqual(placement.sourceGeometry.materialModes,modes);assert.equal(placement.sourceGeometry.indexStart,start);assert.equal(placement.sourceGeometry.indexEnd,end)
assert.deepEqual(placement.deferredEffects,{glows,groundBrushes:brushes})
assert.equal(catalog.assets[0].id,ASSET_ID);assert.equal(catalog.assets[0].materials[0].shaderContract,SHADER);assert.deepEqual(catalog.assets[0].restBounds,geometryBounds)
assert.equal(catalog.artifacts[0].id,ARTIFACT_ID);assert.equal(catalog.artifacts[0].sha256,sha(pack))

// Collision authority remains original poolFloor + individually owned solid
// posts, *not* this visual pack. Probe source floor separately, not against
// an approximate mesh collider, and cross-check a supplied real contact tile.
const posts=tile.solids.filter(v=>v.heliosPost).map(v=>({serial:v.serial,x:v.x,y:v.y,z:v.z,w:v.w,h:v.h,d:v.d,top:v.top,kind:v.kind}))
assert.deepEqual(posts.map(v=>v.serial),placement.collision.postSerials)
assert.equal(placement.collision.reference,COLLISION);assert.equal(placement.collision.poolIndex,0)
assert.deepEqual(posts.map(({serial,top,...v})=>v),[pool.mast,...pool.lamps].map(({heliosPost,...v})=>v))
const floor=[]
for(const image of [-2160,0,2160])for(const [dx,dz,altitude] of [[0,0,2],[.35,0,2],[3,0,2],[10.5,0,2],[11.31,0,2],[11.5,0,2],[12,0,2],[12.01,0,2],[8,8,2],[9,9,2],[4,2,-1]]){
  const point={x:pool.x+dx+image,z:pool.z+dz-image,altitude},out={y:-100,gx:0,gz:0}
  poolFloor(pool,point.x,point.z,altitude,out)
  const admitted=out.structure===pool
  floor.push({...point,admitted,y:admitted?out.y:null,gx:admitted?out.gx:null,gz:admitted?out.gz:null})
}
assert.deepEqual(floor.slice(0,11).map(x=>x.admitted),[true,true,true,true,true,true,true,false,true,false,false])
assert.equal(floor[0].y,.29);assert.equal(floor[5].y,.36)
if(contactFixture){
  const contact=JSON.parse(await readFile(contactFixture,'utf8'));assert.equal(contact.sourceRevision,SOURCE);assert.equal(contact.sourceTree,SRC_TREE)
  const selected=contact.tiles.find(v=>v.id===TILE_ID);assert(selected)
  assert.deepEqual([selected.x,selected.z],placement.tileOrigin)
  assert.deepEqual(selected.pool,{index:0,x:pool.x,y:pool.y,z:pool.z,r:pool.r})
  assert(posts.every(v=>selected.staticOwned.includes(v.serial)))
  console.log('Actual separately owned Helios contact tile matched, no runtime contact code touched.')
}
// Actual City draw path uses tile (not object) centre and nearest world
// image from the player's canonical/wrapped position, not camera position.
// Independent witnesses include half-period tie and multiple torus wraps.
const transforms=[]
for(const dx of [-4320,-3240,-2160,-1080.001,-1080,-1079.999,-1,0,1,1079.999,1080,1080.001,2160,3240,4320])for(const dz of [-3240,-1080.001,-1080,0,1080,1080.001,3240]){
  const player=[tile.x+dx,tile.z+dz]
  const translation=[Math.fround(src.size*Math.round((player[0]-tile.x)/src.size)),0,Math.fround(src.size*Math.round((player[1]-tile.z)/src.size))]
  transforms.push({player,translation})
}
await writeFile(output,JSON.stringify({pin:SOURCE,tree:SRC_TREE,primarySHA256:placement.primarySourceSHA256,packSHA256:sha(pack),placementSHA256:sha(await readFile(join(here,'structure-placement.v1.json'))),
  positionWords,tintWords,uvWords,indices,sourceIndices,sourceOrdinals,geometryBounds,quadModes,glows,brushes,posts,floor,transforms}))
console.log('NATIVE_CITY_STRUCTURE_SOURCE_ORACLE_PASS',JSON.stringify({positions:positionWords.length,tints:tintWords.length,cornerWords:uvWords.length,indices:indices.length,sourceOrdinals:sourceOrdinals.length,quadModes,postDescriptors:posts.length,floorProbes:floor.length,transformProbes:transforms.length}))
