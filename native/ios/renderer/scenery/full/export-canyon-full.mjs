// Full periodic source-backed geometry candidate. Keep already-qualified
// CanyonScenery.bin/JSON immutable. The new schema must be explicitly opted
// into by a later loader; no app or native renderer activation here.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {withOracle,buildScene,fixtures,sha256,sourceRevision} from '../export-canyon.mjs'
export const binaryName='CanyonFullScenery.bin',manifestName='CanyonFullScenery.json',ribbonName='CanyonFullRibbonPlan.json'
const magic='HWCANYN2',schemaVersion=2,span=120,bodyRange=335.1
const here=fileURLToPath(new URL('.',import.meta.url))
const read=path=>readFile(new URL(path,import.meta.url))
const oldBytes=await read('../CanyonScenery.bin'),oldManifestBytes=await read('../CanyonScenery.json'),oldManifest=JSON.parse(oldManifestBytes)
assert.equal(sha256(oldManifestBytes),'68c075f2c79731f528944e39305dd5719b9ad100c8354d50ff1b42f0c2aa5985')
assert.equal(sha256(oldBytes),'d6fb8e7172e780795bb43165fc738319b932ce77a5fea9ffb0d94077856d7587')
assert.equal(oldManifest.sourceRevision,sourceRevision)

function writer(){
 const header=Buffer.alloc(16),parts=[header];header.write(magic,0,'ascii');header.writeUInt32LE(schemaVersion,8)
 let cursor=16
 return {append(bytes,count,stride){
  assert(count>0&&bytes.length===count*stride)
  const pad=(4-cursor%4)%4;if(pad){parts.push(Buffer.alloc(pad));cursor+=pad}
  const descriptor={offset:cursor,byteLength:bytes.length,count,stride,sha256:sha256(bytes)}
  cursor+=bytes.length;parts.push(bytes);return descriptor
 },finish(){header.writeUInt32LE(cursor,12);return Buffer.concat(parts,cursor)}}
}
function floatRows(w,attrs){
 const count=attrs[0].count,lanes=attrs.reduce((n,a)=>n+a.itemSize,0),out=Buffer.alloc(count*lanes*4)
 let k=0
 for(let row=0;row<count;row++)for(const a of attrs){assert.equal(a.count,count);for(let lane=0;lane<a.itemSize;lane++){
  const v=a.array[row*a.itemSize+lane];assert(Number.isFinite(v));out.writeFloatLE(v,k);k+=4
 }}
 return w.append(out,count,lanes*4)
}
function indexRows(w,g,count=g.index.count){
 assert(g.index.array instanceof Uint16Array&&count%3===0&&count<=g.index.count)
 const out=Buffer.alloc(count*2)
 for(let j=0;j<count;j++){let i=g.index.array[j];assert(i>=0&&i<g.attributes.position.count);out.writeUInt16LE(i,j*2)}
 return w.append(out,count,2)
}
function boundsRows(w,values){
 assert.equal(values.length%6,0);const out=Buffer.alloc(values.length*4)
 values.forEach((v,i)=>{assert(Number.isFinite(v));out.writeFloatLE(v,i*4)})
 return w.append(out,values.length/6,24)
}
function bounds(g){return {min:g.boundingBox.min.toArray(),max:g.boundingBox.max.toArray(),sphere:{center:g.boundingSphere.center.toArray(),radius:g.boundingSphere.radius}}}
function maxCenterReach(box,center){
 const c=center.toArray(),delta=c.map((v,i)=>Math.max(Math.abs(v-box.min.toArray()[i]),Math.abs(v-box.max.toArray()[i])))
 return Math.hypot(...delta)
}
export function nearestCycle(eye,center,lap){
 // Actual source Math.round(), including negative ties towards +Infinity.
 // Do not use away-from-zero Swift rounding at a negative half-lap.
 return Math.floor(eye.clone().sub(center).dot(lap)/lap.lengthSq()+.5)
}

// The current ribbon uses the pinned 2m fixture rows rounded to six decimal
// places (not another invented route). Plan three translated cycles without
// changing any already qualified current-lap triangle. Preserve shared strip
// vertices and normal accumulation across section/cycle seams. Dashes use
// ABSOLUTE stations; 2400 % 14 = 6, so repeating a baked dash mesh is wrong.
export function ribbonPlan(reference){
 const {slice,sha256:fixtureSHA}=reference.find(r=>r.slice.vehicle.id===31),base=slice.route.samples
 assert.equal(base.length,1201);assert(base.every((row,i)=>row.s===i*2&&row.bank===0))
 // Exact NativeRoadProfile Float inputs: translation first rounded to Float.
 const F=Math.fround,last=base.at(-1),first=base[0],lap=[F(F(last.x)-F(first.x)),F(F(last.y)-F(first.y)),F(F(last.z)-F(first.z))]
 const rows=[]
 for(let cycle=-1;cycle<=1;cycle++)for(let i=0;i<base.length-(cycle<1?1:0);i++){
  const r=base[i];rows.push({s:r.s+cycle*2400,x:F(F(r.x)+F(lap[0]*cycle)),y:F(F(r.y)+F(lap[1]*cycle)),z:F(F(r.z)+F(lap[2]*cycle)),heading:F(r.heading),bank:F(r.bank)})
 }
 assert.equal(rows.length,3601);assert(rows.every((r,i)=>r.s===-2400+i*2))
 // Current old ribbon includes last 24m of previous lap. Its F32 row inputs
 // must be EXACT words (including centre dash phase) throughout overlap.
 for(let s=-24;s<=2400;s+=2){
  const i=s<0?(s+2400)/2:s/2,r=base[i],c=s<0?-1:0,q=rows[(s+2400)/2]
  assert.deepEqual(q,{s,x:F(F(r.x)+F(lap[0]*c)),y:F(F(r.y)+F(lap[1]*c)),z:F(F(r.z)+F(lap[2]*c)),heading:F(r.heading),bank:F(r.bank)})
 }
 const dashes=[]
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1].s,b=rows[i].s,first=Math.floor(a/14),last=Math.floor(b/14)
  for(let n=first;n<=last;n++){const begin=Math.max(a,n*14),end=Math.min(b,n*14+6);if(end-begin>=.001)dashes.push([i-1,begin,end])}
 }
 const rowBytes=Buffer.alloc(rows.length*(8+5*4));rows.forEach((r,i)=>{
  let p=i*28;rowBytes.writeDoubleLE(r.s,p);[r.x,r.y,r.z,r.heading,r.bank].forEach((v,j)=>rowBytes.writeFloatLE(v,p+8+j*4))
 })
 const sections=[]
 for(let i=0;i<60;i++){
  const s=-2400+i*120,firstRow=i*60,lastRow=(i+1)*60,quads=dashes.filter(d=>d[0]>=firstRow&&d[0]<lastRow).length
  sections.push({cycle:Math.floor(s/2400),firstStation:s,lastStation:s+120,firstRow,lastRow,segments:60,stripTriangles:360,dashQuads:quads,
   triangles:360+quads*2})
 }
 const vertices=rows.length*6+dashes.length*4,triangles=(rows.length-1)*6+dashes.length*2
 const oldRows=1213,oldDashes=dashes.filter(d=>rows[d[0]].s>=-24&&rows[d[0]].s<2400).length
 const oldVertices=oldRows*6+oldDashes*4,oldTriangles=(oldRows-1)*6+oldDashes*2
 const maxAspect=2.4,far=720,furthest=far*Math.sqrt(1+(maxAspect*Math.tan(34*Math.PI/180))**2+Math.tan(34*Math.PI/180)**2)
 const minZ=Math.min(...base.map(r=>r.z)),maxZ=Math.max(...base.map(r=>r.z)),L=Math.abs(lap[2])
 // Any grounded centreline lateral <=6.4 and chase eye offset <=7.8
 // lies in this z interval. A road vertex has at most 6.4m lateral z.
 // The nearest omitted cycles (-2,+2) are beyond even the far clip corner,
 // not merely beyond the ordinary centre-ray distance.
 const nearestOtherLapsZ=L-(maxZ-minZ-L)-2*6.4-7.8-2
 assert(L>0&&nearestOtherLapsZ>furthest)
 return {schemaVersion:1,sourceRevision,baseFixture:'ZxcSlice.json',baseFixtureSHA256:fixtureSHA,
  nativeMathSource:'Existing qualified NativeRoadProfile (three strips, dash quads, shared strip normals). No source mesh simplification or different material.',
  scope:{station:[0,2400],maxAspect,near:.1,far,verticalFOVDegrees:68,maxFrustumRadiusMetres:furthest,centrelineZ:[minZ,maxZ],guardLateral:6.4,guardCameraOffset:7.8,
   nearestOmittedLapZSeparationConservativeMetres:nearestOtherLapsZ,cycles:[-1,0,1]},
  sourceSampleCount:base.length,stepMetres:2,lapTranslationFloat32:lap,rowLayout:'float64 absolute station, float32 x,y,z,heading,bank, little-endian',rowSHA256:sha256(rowBytes),rowCount:rows.length,
  sectionIndexGrouping:'Build one continuous 3-lap mesh with shared strip rows; assign each original segment triangle to its 120m section without changing corner order. Compute normals in original original-strip order before any contiguous submission-range regrouping. Frustum-skip only proven invisible section envelopes; keep full native projection and all visible strips.',
  dash:{period:14,length:6,absoluteStation:true,phaseAtLapStartByCycle:[8,0,6],quads:dashes.length},sections,
  bytes:{vertexStride:48,indexStride:4,vertices,triangles,indices:triangles*3,gpuVertexBytes:vertices*48,gpuIndexBytes:triangles*3*4,
   total:vertices*48+triangles*3*4,previousPrototype:{rows:oldRows,vertices:oldVertices,triangles:oldTriangles,bytes:oldVertices*48+oldTriangles*3*4}},
  explicitOmissions:['Plan only: native road material, buffer building, shared normals, section draw grouping and actual GPU qualification remain integration work.',
   'The current ribbon is a native preview material; this plan extends its exact source-sampled geometry and paint phase, not the original browser dynamic road shader.',
   'Full 0..2400m visibility is geometry scope, not a claim that the grounded physics/finish/flight gate allows a complete drive.']}
}

export function generateFull(o,world,reference){
 const w=writer(),sections=[]
 assert.equal(world.sections.length,20)
 for(const s of world.sections){
  const p=s.body.attributes,h=s.halo.attributes
  const body={vertices:floatRows(w,[p.position,p.color]),indices:indexRows(w,s.body),windows:boundsRows(w,s.window.bounds),bounds:bounds(s.body)}
  const halos={points:floatRows(w,[h.position,h.extent,h.tint]),windows:boundsRows(w,s.halo.userData.haloBounds),bounds:bounds(s.halo)}
  const reach=maxCenterReach(s.body.boundingBox,s.center)
  sections.push({index:s.index,first:s.first,end:s.first+span,center:s.center.toArray(),maxBodyAABBReachFromCenter:reach,body,halos})
 }
 const count=6912,sourceIndices=world.ridges[0].index.array
 assert.deepEqual(sourceIndices.subarray(0,count),sourceIndices.subarray(count))
 const ridgeIndices=indexRows(w,world.ridges[0],count),layers=world.ridges.map((g,layer)=>{
  assert.deepEqual(g.index.array,sourceIndices);return {layer,vertices:floatRows(w,[g.attributes.position,g.attributes.color]),sourceClipDepthGL:.999994-layer*.000002}
 })
 const binary=w.finish(),bodyVertices=sections.reduce((n,s)=>n+s.body.vertices.count,0),bodyIndices=sections.reduce((n,s)=>n+s.body.indices.count,0)
 const haloPoints=sections.reduce((n,s)=>n+s.halos.points.count,0),windowBytes=sections.reduce((n,s)=>n+s.body.windows.byteLength+s.halos.windows.byteLength,0)
 const maximumReach=Math.max(...sections.map(s=>s.maxBodyAABBReachFromCenter)),halfLap=world.lap.length()/2,safety=1
 assert(bodyRange+maximumReach+safety<halfLap,'Unique source section placement must cover every visible translated copy')
 const manifest={schemaVersion,sourceRevision,sourceTree:oldManifest.sourceTree,sourceFiles:oldManifest.sourceFiles,threeRevision:'187',route:oldManifest.route,
  binary:{filename:binaryName,magic,headerBytes:16,byteOrder:'little-endian',byteLength:binary.length,sha256:sha256(binary)},layouts:oldManifest.layouts,
  priorQualified:{manifestSHA256:sha256(oldManifestBytes),binarySHA256:sha256(oldBytes),uniqueSections:oldManifest.totals.uniqueSections,bodyTriangles:oldManifest.totals.bodyTriangles,binaryBytes:oldBytes.length},
  placement:{uniqueSections:20,sourceSectionMetres:120,nearestCycle:'floor(dot(eye-worldCenter,lapTranslation)/dot(lapTranslation,lapTranslation)+0.5)',
   translation:'lapTranslation * cycle; exact original source section payload stored only once; no transformed buffers or redraw of other cycles',
   rangeMetres:335,bodyGuardMetres:bodyRange,windowPadMetres:.036,maximumBodyAABBReachFromCenter:maximumReach,halfLapMetres:halfLap,arithmeticSafetyMetres:safety,
   provenUnique:true,proof:'If a translated source body window is visible within bodyGuard (including 1m conservative arithmetic allowance), eye is closer than half lap to its exact section centre. Every other cycle of that section is farther, so one nearest placement cannot miss a visible original body copy.'},
  sections,skyline:{...oldManifest.skyline,indices:ridgeIndices,layers},
  totals:{uniqueSections:20,bodyVertices,bodyIndices,bodyTriangles:bodyIndices/3,haloPoints,windowBytes,packedBodyVertexBytes:bodyVertices*24,bodyIndexBytes:bodyIndices*2,packedHaloBytes:haloPoints*28,
   skylineVertices:layers.reduce((n,r)=>n+r.vertices.count,0),skylineTriangles:layers.length*count/3,binaryBytes:binary.length},
  explicitOmissions:['Unactivated candidate; do not replace qualified replay resources or load both GPU buffers. Dynamic selection, stricter loader and native CI/render still required.',
   'Original opaque bodies, lamp centres and skyline are complete for all 20 source sections, not full original browser sky/moon/cloud shader, live halos, PC shadows, weather or original road material.',
   'Geometry may repeat in either direction. Grounded mode/terminal/finish rules and route-world/camera math remain separately owned.']}
 // Every previously qualified named descriptor remains byte-identical; only
 // relocated absolute offsets and the new five original sections differ.
 const compare=(old,newD)=>{
  assert.deepEqual([old.count,old.stride,old.byteLength,old.sha256],[newD.count,newD.stride,newD.byteLength,newD.sha256]);
  assert.equal(Buffer.compare(oldBytes.subarray(old.offset,old.offset+old.byteLength),binary.subarray(newD.offset,newD.offset+newD.byteLength)),0)
 }
 for(const old of oldManifest.sections){const n=sections[old.index];for(const k of ['vertices','indices','windows'])compare(old.body[k],n.body[k]);for(const k of ['points','windows'])compare(old.halos[k],n.halos[k])}
 compare(oldManifest.skyline.indices,ridgeIndices);for(const l of oldManifest.skyline.layers)compare(l.vertices,layers[l.layer].vertices)
 return {binary,manifest,ribbon:ribbonPlan(reference)}
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 assert(process.argv.length===3&&['--write','--check'].includes(process.argv[2]))
 const references=await fixtures(),asset=await withOracle(o=>{const world=buildScene(o);try{return generateFull(o,world,references)}finally{world.release()}})
 for(const [name,bytes] of [[binaryName,asset.binary],[manifestName,JSON.stringify(asset.manifest,null,2)+'\n'],[ribbonName,JSON.stringify(asset.ribbon,null,2)+'\n']]){
  const path=resolve(here,name);if(process.argv[2]==='--write')await writeFile(path,bytes);else assert.equal(Buffer.compare(await readFile(path),Buffer.from(bytes)),0,`${name} differs from source`)
  console.log(`${name} ${Buffer.byteLength(bytes)} ${sha256(bytes)}`)
 }
 console.log(JSON.stringify({scenery:asset.manifest.totals,placement:asset.manifest.placement,ribbon:asset.ribbon.bytes,scope:asset.ribbon.scope}))
}
