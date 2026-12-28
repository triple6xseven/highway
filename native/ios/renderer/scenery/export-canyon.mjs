// Bake the actual committed web Canyon geometry with Three, in a headless
// oracle. No copied landmark formulas, mesh simplification or renderer change.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,rm,symlink,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const here=fileURLToPath(new URL('.',import.meta.url)),root=resolve(here,'../../../..')
export const sourceRevision='2bb35b1ea71b80acae63d5effbf8e616adc08274'
const sourceTree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const sourceFiles={
  'package-lock.json':'ea006c1f6ec0842d75eb99599d9b1864d3e0a434',
  'package.json':'5e1450feebdccfd6248eb1b97284e499974c6c73',
  'src/touge-scenery.js':'e9a7e9275fd2599e94672e5a4adb50e4692195e1',
  'src/touge-track.js':'1a37ce59b3c54b9f6e6c82b61ccd259f65ff8ab1',
  'src/touge-sky.js':'fa0b0de9720127ca970416c23800b1a3013b28ce'
}
const fixturePins={
  'Slice.json':'98062bbdb395bb7aa17fd1ab34e9753bbdbbc0c2d9355c230c9bd14921a50002',
  'ZxcSlice.json':'2837cea56363814d3c4a0988c2cc4f059e2c109c5ff3ce3561cc3963c631b467'
}
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
export const sha256=bytes=>createHash('sha256').update(bytes).digest('hex')
const span=120,routeIndex=0,sourceRange=335,bodyRange=sourceRange+.10,haloRange=sourceRange*.92+.25,coverageAspect=2.4
const magic='HWCANYN1'
export const binaryName='CanyonScenery.bin',manifestName='CanyonScenery.json'
export async function withOracle(run){
  let rev=sourceRevision
  try{git('cat-file','-e',rev+'^{commit}')}catch{rev='HEAD'}
  assert.equal(git('rev-parse',rev+':src'),sourceTree,'Missing pinned source tree; fetch '+sourceRevision)
  for(const [name,blob] of Object.entries(sourceFiles))assert.equal(git('rev-parse',rev+':'+name),blob,name+' drift')
  const dir=await mkdtemp(join(tmpdir(),'highway-canyon-scenery-oracle-'))
  try{
    const archive=join(dir,'oracle.tar')
    git('archive','--format=tar','-o',archive,rev,'src','package.json')
    execFileSync('tar',['-xf',archive,'-C',dir])
    await symlink(join(root,'node_modules'),join(dir,'node_modules'),'junction')
    const module=path=>import(pathToFileURL(join(dir,'src',path)).href)
    const [T,{makeTouge},{mountainSampler,tougeCourse,tougeRanges},{passSky,skies},{drawWindow,packedWindowStride},
      {mountainRoute}]=await Promise.all([
      import(pathToFileURL(join(root,'node_modules/three/build/three.module.js')).href),module('touge-scenery.js'),module('touge-track.js'),
      module('touge-sky.js'),module('draw-window.js'),module('mountain-contract.js')])
    assert.equal(T.REVISION,'187')
    return await run({T,makeTouge,mountainSampler,tougeCourse,tougeRanges,passSky,skies,drawWindow,packedWindowStride,mountainRoute})
  }finally{await rm(dir,{recursive:true,force:true})}
}

export async function fixtures(){
  const rows=[]
  for(const [name,pin] of Object.entries(fixturePins)){
    const bytes=await readFile(join(root,'native/ios/core/Fixtures',name))
    assert.equal(sha256(bytes),pin,name+' is not the committed native reference')
    const slice=JSON.parse(bytes)
    assert.equal(slice.sourceRevision,sourceRevision)
    assert.equal(slice.route.id,'canyon');assert.equal(slice.route.index,routeIndex);assert.equal(slice.route.direction,1)
    assert.equal(slice.route.layout,1);assert.equal(slice.route.length,2400);assert.equal(slice.route.halfWidth,6.4)
    assert.equal(slice.frames.length,1351)
    assert(slice.frames.every(f=>f.s>=0&&f.s<=1100))
    rows.push({name,sha256:pin,slice})
  }
  return rows
}

export function buildScene(o){
  const {T,makeTouge,mountainSampler,tougeCourse,mountainRoute,passSky}=o
  const sampler=mountainSampler(routeIndex),course=tougeCourse(1,routeIndex),route=mountainRoute(routeIndex)
  assert.equal(course.length,2400);assert.equal(course.halfWidth,6.4)
  assert.equal(route.id,'canyon');assert.equal(route.layout,1)
  const scene=new T.Scene(),u={clock:{value:0},valleyRange:{value:sourceRange},rough:{value:null}}
  const stream=makeTouge(scene,u,null,routeIndex)
  const sections=[]
  for(let i=0;i<course.length/span;i++){
    // Selecting the exact midpoint makes the production prepare() choose
    // this section. The next bake cannot mutate an already finished buffer.
    const chunk=stream.prepare(i*span+span/2,0,routeIndex)
    assert(chunk&&chunk.children.length===2,`Missing source section ${i}`)
    const body=chunk.children[0].geometry,halo=chunk.children[1].geometry
    assert(chunk.children[0].material.isMeshBasicMaterial&&chunk.children[0].material.vertexColors)
    assert(body.index?.array instanceof Uint16Array)
    body.computeBoundingBox();halo.computeBoundingBox()
    sections.push({index:i,first:i*span,body,halo,window:chunk.userData.window,center:sampler.point(i*span+span/2,0,new T.Vector3())})
  }
  const skyRoot=new T.Group(),sky=passSky(skyRoot,u),camera=new T.PerspectiveCamera(68,896/414,.1,720)
  camera.updateMatrixWorld();sky(camera,0,0,camera,routeIndex)
  assert.equal(skyRoot.children.length,4)
  const ridges=skyRoot.children.slice(1).map(node=>node.geometry)
  for(const g of ridges){assert.equal(g.attributes.position.count,1445);assert.equal(g.index.count,13824)}
  const lap=sampler.point(course.length,0,new T.Vector3())
  return {sampler,course,route,sections,ridges,lap,release(){stream.release();sky.release()}}
}

// Mirror the native camera's deterministic grade interpolation and chase
// mount for *coverage selection only*. Extra aperture/radius margin is not
// an image/quality change; it ensures guard sections include edge witnesses.
function chase(o,frame,samples,camera){
  const {T}=o
  let lo=0,hi=samples.length-1
  while(hi-lo>1){let mid=(lo+hi)>>1;if(samples[mid].s<=frame.s)lo=mid;else hi=mid}
  const a=samples[lo],b=samples[hi],before=samples[Math.max(0,lo-1)],after=samples[Math.min(samples.length-1,hi+1)]
  const fraction=Math.max(0,Math.min(1,(frame.s-a.s)/(b.s-a.s))),diff=b.heading-a.heading
  const heading=a.heading+fraction*Math.atan2(Math.sin(diff),Math.cos(diff))
  const left=(b.y-before.y)/(b.s-before.s),right=(after.y-a.y)/(after.s-a.s)
  const grade=left+fraction*(right-left),bank=a.bank+fraction*(b.bank-a.bank),delta=frame.yaw-heading
  const longitudinal=grade*Math.cos(delta)+Math.tan(bank)*Math.sin(delta)
  const forward=new T.Vector3(Math.sin(frame.yaw),longitudinal,-Math.cos(frame.yaw)).normalize()
  camera.position.set(frame.x,frame.y+2.85,frame.z).addScaledVector(forward,-7.8)
  const aim=new T.Vector3(frame.x,frame.y+.8,frame.z).addScaledVector(forward,6)
  camera.lookAt(aim);camera.updateMatrixWorld()
}

export function coverage(o,world,reference){
  const {T,drawWindow}=o,period=world.lap.lengthSq()
  const camera=new T.PerspectiveCamera(70,coverageAspect,.08,740),frustum=new T.Frustum(),pv=new T.Matrix4(),point=new T.Vector3(),offset=new T.Vector3(),eyeLocal=new T.Vector3(),viewPoint=new T.Vector3()
  const placements=new Map(),totals={frames:0,peakSections:0,peakBodyTriangles:0,peakHaloPoints:0}
  for(const {slice} of reference)for(const frame of slice.frames){
    chase(o,frame,slice.route.samples,camera)
    const eye=camera.position
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    let active=0,triangles=0,points=0
    for(const section of world.sections){
      const cycle=Math.round(eyeLocal.subVectors(eye,section.center).dot(world.lap)/period)||0
      offset.copy(world.lap).multiplyScalar(cycle);eyeLocal.copy(eye).sub(offset)
      let visibleFaces=0,visibleHalos=0
      if(section.body.boundingBox.distanceToPoint(eyeLocal)<bodyRange&&
        drawWindow(section.body,section.window,offset,frustum,eye,bodyRange))visibleFaces=section.body.drawRange.count/3
      if(section.halo.boundingBox.distanceToPoint(eyeLocal)<haloRange){
        const p=section.halo.attributes.position
        for(let i=0;i<p.count;i++){
          point.fromBufferAttribute(p,i).add(offset)
          if(eye.distanceToSquared(point)>=haloRange**2)continue
          // A projection alone is not a visibility test: points behind
          // the camera can also have NDC z near 1 after perspective divide.
          if(viewPoint.copy(point).applyMatrix4(camera.matrixWorldInverse).z>=-.035)continue
          point.project(camera)
          // Original sprites clamp to 86 physical pixels. Include their
          // whole footprint even on a narrow 568x320 landscape window.
          if(point.z>=-1.005&&point.z<=1.005&&Math.abs(point.x)<=1.2&&Math.abs(point.y)<=1.35)visibleHalos++
        }
      }
      if(!visibleFaces&&!visibleHalos)continue
      const key=`${section.index}:${cycle}`,entry=placements.get(key)??{section:section.index,cycle,observedFrames:0,peakBodyTriangles:0,peakHaloPoints:0}
      entry.observedFrames++;entry.peakBodyTriangles=Math.max(entry.peakBodyTriangles,visibleFaces)
      entry.peakHaloPoints=Math.max(entry.peakHaloPoints,visibleHalos);placements.set(key,entry)
      active++;triangles+=visibleFaces;points+=visibleHalos
    }
    totals.frames++;totals.peakSections=Math.max(totals.peakSections,active)
    totals.peakBodyTriangles=Math.max(totals.peakBodyTriangles,triangles);totals.peakHaloPoints=Math.max(totals.peakHaloPoints,points)
  }
  // Retain every section directly traversed by the promised 0..1100m
  // interval even if it is fully hidden at the sampled camera instants.
  for(let i=0;i<=Math.floor(1100/span);i++){
    const key=`${i}:0`
    if(!placements.has(key))placements.set(key,{section:i,cycle:0,observedFrames:0,peakBodyTriangles:0,peakHaloPoints:0})
  }
  for(const {body} of world.sections)body.setDrawRange(0,body.index.count)
  const selected=[...placements.values()].sort((a,b)=>a.section-b.section||a.cycle-b.cycle)
  assert(selected.length<20,'Coverage expanded beyond the bounded preview')
  return {placements:selected,...totals}
}

function writer(){
  const header=Buffer.alloc(16),parts=[header]
  header.write(magic,0,'ascii');header.writeUInt32LE(1,8)
  let cursor=header.length
  return {append(bytes,count,stride){
    assert.equal(bytes.length,count*stride)
    const pad=(4-cursor%4)%4
    if(pad){parts.push(Buffer.alloc(pad));cursor+=pad}
    const descriptor={offset:cursor,byteLength:bytes.length,count,stride,sha256:sha256(bytes)}
    cursor+=bytes.length;parts.push(bytes);return descriptor
  },finish(){header.writeUInt32LE(cursor,12);return Buffer.concat(parts,cursor)}}
}
function floatRows(attrs){
  const count=attrs[0].count,lanes=attrs.reduce((n,a)=>n+a.itemSize,0),out=Buffer.alloc(count*lanes*4)
  let at=0
  for(let i=0;i<count;i++)for(const a of attrs){
    assert.equal(a.count,count)
    for(let k=0;k<a.itemSize;k++){
      const v=a.array[i*a.itemSize+k];assert(Number.isFinite(v));out.writeFloatLE(v,at);at+=4
    }
  }
  return {bytes:out,count,stride:lanes*4}
}
function indices(g,count=g.index.count){
  assert(g.index.array instanceof Uint16Array&&count%3===0&&count<=g.index.count)
  const bytes=Buffer.alloc(count*2)
  for(let i=0;i<count;i++){
    const index=g.index.array[i];assert(index>=0&&index<g.attributes.position.count);bytes.writeUInt16LE(index,i*2)
  }
  return {bytes,count,stride:2}
}
function boundsRows(values){
  assert(values.length%6===0)
  const bytes=Buffer.alloc(values.length*4)
  values.forEach((v,i)=>{assert(Number.isFinite(v));bytes.writeFloatLE(v,i*4)})
  return {bytes,count:values.length/6,stride:24}
}
function sourceBounds(g){return {min:g.boundingBox.min.toArray(),max:g.boundingBox.max.toArray(),sphere:{center:g.boundingSphere.center.toArray(),radius:g.boundingSphere.radius}}}
const append=(w,row)=>w.append(row.bytes,row.count,row.stride)
export function generate(o,world,reference){
  const selected=coverage(o,world,reference),w=writer(),ids=new Set(selected.placements.map(p=>p.section)),sections=[]
  for(const s of world.sections.filter(s=>ids.has(s.index))){
    const p=s.body.attributes,h=s.halo.attributes
    const vertices=append(w,floatRows([p.position,p.color])),faces=append(w,indices(s.body)),window=append(w,boundsRows(s.window.bounds))
    const lights=append(w,floatRows([h.position,h.extent,h.tint])),haloWindow=append(w,boundsRows(s.halo.userData.haloBounds))
    sections.push({index:s.index,first:s.first,end:s.first+span,
      body:{vertices,indices:faces,bounds:sourceBounds(s.body),windows:window},
      halos:{points:lights,bounds:sourceBounds(s.halo),windows:haloWindow}})
  }
  const ridgeIndexCount=288*24,sourceIndices=world.ridges[0].index.array
  assert.deepEqual(sourceIndices.subarray(0,ridgeIndexCount),sourceIndices.subarray(ridgeIndexCount),'Source wraps by repeating the same complete ring')
  const ridgeIndices=append(w,indices(world.ridges[0],ridgeIndexCount)),ridges=[]
  for(let i=0;i<world.ridges.length;i++){
    const g=world.ridges[i];assert.deepEqual(g.index.array,sourceIndices)
    const vertices=append(w,floatRows([g.attributes.position,g.attributes.color]))
    ridges.push({layer:i,vertices,sourceClipDepthGL:.999994-i*.000002})
  }
  const binary=w.finish(),bodyVertices=sections.reduce((n,s)=>n+s.body.vertices.count,0),bodyIndices=sections.reduce((n,s)=>n+s.body.indices.count,0)
  const haloPoints=sections.reduce((n,s)=>n+s.halos.points.count,0),windowBytes=sections.reduce((n,s)=>n+s.body.windows.byteLength+s.halos.windows.byteLength,0)
  const manifest={schemaVersion:1,sourceRevision,sourceTree,sourceFiles,threeRevision:'187',
    route:{id:world.route.id,index:routeIndex,layout:world.route.layout,direction:1,length:world.course.length,halfWidth:world.course.halfWidth,
      sectionsMetres:span,lapTranslation:world.lap.toArray(),ranges:o.tougeRanges(routeIndex)},
    binary:{filename:binaryName,magic,headerBytes:16,byteOrder:'little-endian',byteLength:binary.length,sha256:sha256(binary)},
    layouts:{bodyVertex:'6 float32: x,y,z,linearR,linearG,linearB',bodyIndex:'uint16 (local to each body)',window:'6 float32: minX,minY,minZ,maxX,maxY,maxZ',halo:'7 float32: x,y,z,extent,linearR,linearG,linearB',windowIndexStride:o.packedWindowStride,haloWindowPointStride:8},
    coverage:{driveIntervalMetres:[0,1100],originalBodyRangeMetres:sourceRange,bodyGuardMetres:bodyRange,haloGuardMetres:haloRange,
      cameraVerticalFovDegrees:70,coverageAspect,policy:'Original indexed-window culling at conservative native chase aperture; all directly traversed sections always retained. Guards include nearest translated lap if observed. No arbitrary camera/free-roam guarantee.',
      references:reference.map(r=>({file:r.name,sha256:r.sha256,vehicleId:r.slice.vehicle.id,finalStation:r.slice.frames.at(-1).s})),...selected},
    sections,
    skyline:{columns:288,rowsPerColumn:5,sourceIndexCount:13824,indexCount:ridgeIndexCount,indices:ridgeIndices,layers:ridges,
      sourcePalette:o.skies[routeIndex],localToNative:'In standalone Canyon convert the source heading-rotated local rings back to route world axes. Position each at current centreline point plus x offset sin(station*.00095)*layer*7; clip depth = (1 + sourceClipDepthGL) / 2. Source uses three painted opaque depth-pinned meshes; export full rings once, not repeated wrap indices.'},
    totals:{uniqueSections:sections.length,sectionPlacements:selected.placements.length,bodyVertices,bodyIndices,bodyTriangles:bodyIndices/3,haloPoints,windowBytes,
      packedBodyVertexBytes:bodyVertices*24,bodyIndexBytes:bodyIndices*2,packedHaloBytes:haloPoints*28,
      skylineVertices:ridges.reduce((n,r)=>n+r.vertices.count,0),skylineTriangles:ridgeIndexCount/3*ridges.length,binaryBytes:binary.length},
    explicitOmissions:['Browser radial dissolve and additive point shading are not yet ported; exact geometry and halo data are supplied for future renderer use.',
      'Route 0 has no separate touge-far batch. Three sky sphere fragment shader (rough/noise, moon, clouds, stars and grade) remains browser-only; painted ridge meshes are exported.',
      'Dynamic full-resolution road surface/marks, cars, effects, weather/time and physics are separate owners. Low background deck in the scenery bake is preserved.',
      'Outside the recorded 0..1100m interval and selected visible guards, no further section/lap is promised. No source geometry is regenerated or simplified on-device.']}
  return {binary,manifest}
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  assert(process.argv.length===3&&['--write','--check'].includes(process.argv[2]),'Use --write or --check')
  const reference=await fixtures(),asset=await withOracle(o=>{const world=buildScene(o);try{return generate(o,world,reference)}finally{world.release()}})
  const values=[[binaryName,asset.binary],[manifestName,JSON.stringify(asset.manifest,null,2)+'\n']]
  for(const [name,bytes] of values){
    const path=join(here,name)
    if(process.argv[2]==='--write')await writeFile(path,bytes)
    else assert.equal(sha256(await readFile(path)),sha256(bytes),name+' is stale')
  }
  console.log(JSON.stringify({sourceRevision,placements:asset.manifest.coverage.placements,totals:asset.manifest.totals,peakBodyTriangles:asset.manifest.coverage.peakBodyTriangles,sha256:asset.manifest.binary.sha256}))
}
