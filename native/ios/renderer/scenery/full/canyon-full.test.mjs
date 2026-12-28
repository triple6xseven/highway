import assert from 'node:assert/strict'
import test from 'node:test'
import {readFile,mkdtemp,rm,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {withOracle,buildScene,fixtures,sourceRevision,sha256} from '../export-canyon.mjs'
import {generateFull,nearestCycle,binaryName,manifestName,ribbonName} from './export-canyon-full.mjs'
const read=path=>readFile(new URL(path,import.meta.url)),references=await fixtures()
const binary=await read(binaryName),manifestBytes=await read(manifestName),manifest=JSON.parse(manifestBytes),ribbonBytes=await read(ribbonName),ribbon=JSON.parse(ribbonBytes)
const prior=JSON.parse(await read('../CanyonScenery.json')),oldBinary=await read('../CanyonScenery.bin')
const payload=d=>binary.subarray(d.offset,d.offset+d.byteLength)
const descriptors=[...manifest.sections.flatMap(s=>[s.body.vertices,s.body.indices,s.body.windows,s.halos.points,s.halos.windows]),manifest.skyline.indices,...manifest.skyline.layers.map(r=>r.vertices)]
function directRows(d,attrs){const a=new Float32Array(d.count*d.stride/4);let k=0;for(let i=0;i<d.count;i++)for(const p of attrs)for(let l=0;l<p.itemSize;l++)a[k++]=p.array[i*p.itemSize+l];assert.equal(Buffer.compare(payload(d),Buffer.from(a.buffer)),0)}
function directArray(d,a){assert.equal(Buffer.compare(payload(d),Buffer.from(a.buffer,a.byteOffset,a.byteLength)),0)}

test('all 20 original bodies/windows/halos and all skyline words are packed once; every qualified existing descriptor is identical',async()=>{
 assert.equal(binary.subarray(0,8).toString('ascii'),'HWCANYN2');assert.equal(binary.readUInt32LE(8),2);assert.equal(binary.readUInt32LE(12),binary.length)
 assert.equal(manifest.binary.sha256,sha256(binary));assert.equal(manifest.binary.byteLength,binary.length)
 assert.deepEqual(manifest.sections.map(s=>s.index),Array.from({length:20},(_,i)=>i))
 let end=16;for(const d of descriptors){assert(d.offset>=end&&d.offset%4===0&&d.byteLength===d.count*d.stride);assert(binary.subarray(end,d.offset).every(n=>n===0));assert.equal(sha256(payload(d)),d.sha256);end=d.offset+d.byteLength};assert.equal(end,binary.length)
 const compare=(a,b)=>{assert.deepEqual([a.count,a.stride,a.byteLength,a.sha256],[b.count,b.stride,b.byteLength,b.sha256]);assert.equal(Buffer.compare(oldBinary.subarray(a.offset,a.offset+a.byteLength),payload(b)),0)}
 for(const a of prior.sections){let b=manifest.sections[a.index];for(const k of ['vertices','indices','windows'])compare(a.body[k],b.body[k]);for(const k of ['points','windows'])compare(a.halos[k],b.halos[k])}
 compare(prior.skyline.indices,manifest.skyline.indices);for(const l of prior.skyline.layers)compare(l.vertices,manifest.skyline.layers[l.layer].vertices)
 await withOracle(o=>{const w=buildScene(o);try{
  for(const s of manifest.sections){const source=w.sections[s.index],a=source.body.attributes,h=source.halo.attributes
   directRows(s.body.vertices,[a.position,a.color]);directArray(s.body.indices,source.body.index.array);directArray(s.body.windows,source.window.bounds)
   directRows(s.halos.points,[h.position,h.extent,h.tint]);directArray(s.halos.windows,source.halo.userData.haloBounds)
   assert.deepEqual(s.center,source.center.toArray());assert.deepEqual(s.body.bounds.min,source.body.boundingBox.min.toArray());assert.deepEqual(s.body.bounds.max,source.body.boundingBox.max.toArray())
   assert(s.maxBodyAABBReachFromCenter+manifest.placement.bodyGuardMetres+1 < w.lap.length()/2)
   // Each actual referenced corner lies within its exported spatial window.
   const {vertices,indices,windows}=s.body;assert.equal(windows.count,Math.ceil(indices.count/192))
   for(let j=0;j<indices.count;j++){const v=binary.readUInt16LE(indices.offset+j*2),p=vertices.offset+v*24,b=windows.offset+Math.floor(j/192)*24;assert(v<vertices.count)
    for(let k=0;k<3;k++){const x=binary.readFloatLE(p+k*4);assert(x>=binary.readFloatLE(b+k*4)&&x<=binary.readFloatLE(b+(k+3)*4))}
   }
  }
  directArray(manifest.skyline.indices,w.ridges[0].index.array.subarray(0,6912));for(const l of manifest.skyline.layers)directRows(l.vertices,[w.ridges[l.layer].attributes.position,w.ridges[l.layer].attributes.color])
  const regenerated=generateFull(o,w,references);assert.equal(Buffer.compare(binary,regenerated.binary),0);assert.equal(JSON.stringify(regenerated.manifest,null,2)+'\n',manifestBytes.toString());assert.equal(JSON.stringify(regenerated.ribbon,null,2)+'\n',ribbonBytes.toString())
 }finally{w.release()}})
})

// Real original control trace (same locked ZXC Sport rail recipe as the
// independent GroundedCanyonRide gate); no native tape or hand-authored pose.
async function originalRailTrace(){
 const root=fileURLToPath(new URL('../../../../../',import.meta.url)),tmp=await mkdtemp(join(tmpdir(),'canyon-full-rail-'))
 const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
 try{
  let rev=sourceRevision;try{git('cat-file','-e',rev+'^{commit}')}catch{rev='HEAD'}
  assert.equal(git('rev-parse',rev+':src'),manifest.sourceTree)
  const archive=join(tmp,'source.tar');git('archive','--format=tar','-o',archive,rev,'src');execFileSync('tar',['-xf',archive,'-C',tmp]);await writeFile(join(tmp,'package.json'),'{"type":"module"}')
  const load=p=>import(pathToFileURL(join(tmp,'src',p)).href)
  const [{Drift},{startPass,activatePass,passCommand,stepPass},{setWeather},{stepSeconds}]=await Promise.all([load('drift.js'),load('touge-run.js'),load('conditions.js'),load('physics/version.js')])
  const g=new Drift(668,31);assert(startPass(g,'practice',1,{index:0,preset:'sport'}));setWeather(g,'clear');assert.equal(stepSeconds,1/120)
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n)),out=[]
  for(let n=0;n<960;n++){
   const p=g.player,steer=n<130?0:n<330?-.55:n<440?0:n<650?.65:0,target=n<700?14:7
   const cmd={steer,throttle:clamp(.12+.4*(target-p.v),0,1),brake:clamp(.3*(p.v-target-.2),0,.5),handbrake:0,nitro:false}
   assert(activatePass(g,cmd));g.step(stepSeconds,passCommand(g,cmd));stepPass(g)
   assert(!p.airborne&&!p.tumbleRoll&&!p.tumblePitch&&!p.reverseSpeed)
   out.push({station:p.s,lateral:p.x,yaw:p.yaw,tick:g.pass.ticks})
  }
  assert.equal(g.hits,3);assert.equal(g.pass.ticks,960);assert(Math.abs(g.player.s-71.92578902489221)<1e-10)
  return out
 }finally{await rm(tmp,{recursive:true,force:true})}
}
function sourceCamera(T,w,row,aspect){
 const s=row.station,x=row.lateral,head=w.course.heading(s),grade=w.course.grade(s),yaw=head+row.yaw
 const p=w.sampler.point(s,x,new T.Vector3()),v=new T.Vector3(Math.sin(yaw),grade*Math.cos(yaw-head),-Math.cos(yaw)).normalize()
 const c=new T.PerspectiveCamera(68,aspect,.1,720);c.position.copy(p).addScaledVector(v,-7.8).add(new T.Vector3(0,2.85,0));c.lookAt(p.clone().addScaledVector(v,6).add(new T.Vector3(0,.8,0)));c.updateMatrixWorld();return c
}
function replayCamera(T,row,samples,aspect){
 const i=Math.min(samples.length-2,Math.floor(row.s/2)),a=samples[i],b=samples[i+1],before=samples[Math.max(0,i-1)],after=samples[Math.min(samples.length-1,i+2)]
 const f=(row.s-a.s)/(b.s-a.s),d=b.heading-a.heading,head=a.heading+f*Math.atan2(Math.sin(d),Math.cos(d)),l=(b.y-before.y)/(b.s-before.s),r=(after.y-a.y)/(after.s-a.s),grade=l+f*(r-l),bank=a.bank+f*(b.bank-a.bank)
 const v=new T.Vector3(Math.sin(row.yaw),grade*Math.cos(row.yaw-head)+Math.tan(bank)*Math.sin(row.yaw-head),-Math.cos(row.yaw)).normalize(),p=new T.Vector3(row.x,row.y,row.z)
 const c=new T.PerspectiveCamera(68,aspect,.1,720);c.position.copy(p).addScaledVector(v,-7.8).add(new T.Vector3(0,2.85,0));c.lookAt(p.clone().addScaledVector(v,6).add(new T.Vector3(0,.8,0)));c.updateMatrixWorld();return c
}

test('full nearest-cycle selection exactly covers brute original visibility on prior replays, actual rail drive and extended route controls',async()=>{
 const rail=await originalRailTrace()
 await withOracle(o=>{const w=buildScene(o),{T,drawWindow}=o;try{
  const pv=new T.Matrix4(),frustum=new T.Frustum(),t=new T.Vector3(),box=new T.Box3(),eyeLocal=new T.Vector3(),retained=new Set(prior.coverage.placements.map(p=>`${p.section}:${p.cycle}`))
  const stats={replays:0,rail:0,controls:0,checkedPlacements:0,replayDifferences:0,railNewProjections:0,railAddedTriangles:0,peakBodyTriangles:0,peakBodyDraws:0,positive:0,negative:0},missing=new Set()
  function compare(c,kind){
   frustum.setFromProjectionMatrix(pv.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));let total=0,draws=0,old=0
   // Full brute translations, against exact source frustum/radial indexed
   // windows. Body visibility does not depend on camera-facing replay.
   const visible=(s,cycle)=>{t.copy(w.lap).multiplyScalar(cycle);eyeLocal.copy(c.position).sub(t)
    if(s.body.boundingBox.distanceToPoint(eyeLocal)>=335.1||!frustum.intersectsBox(box.copy(s.body.boundingBox).translate(t).expandByScalar(.035)))return null
    return drawWindow(s.body,s.window,t,frustum,c.position,335.1)?[s.body.drawRange.start,s.body.drawRange.count]:null
   }
   for(const s of w.sections){
    const near=nearestCycle(c.position,s.center,w.lap),candidate=visible(s,near)
    for(let cycle=-3;cycle<=3;cycle++){
     const brute=visible(s,cycle);stats.checkedPlacements++
     assert.deepEqual(brute,cycle===near?candidate:null,`section ${s.index} cycle ${cycle} vs ${near}`)
    }
    if(!candidate)continue
    const triangles=candidate[1]/3;total+=triangles;draws++
    if(near>0)stats.positive++;if(near<0)stats.negative++
    if(retained.has(`${s.index}:${near}`))old+=triangles;else if(kind==='rail')missing.add(`${s.index}:${near}`)
   }
   assert(draws<=20&&total<=manifest.totals.bodyTriangles);stats.peakBodyTriangles=Math.max(stats.peakBodyTriangles,total);stats.peakBodyDraws=Math.max(stats.peakBodyDraws,draws);stats[kind]++
   if(kind==='replays'){if(total!==old)stats.replayDifferences++;assert.equal(total,old,'previous qualified visible image geometry unchanged')}
   if(kind==='rail'&&total>old){stats.railNewProjections++;stats.railAddedTriangles+=total-old}
  }
  for(const ref of references)for(const row of ref.slice.frames)for(const aspect of [896/414,414/896,2.4])compare(replayCamera(T,row,ref.slice.route.samples,aspect),'replays')
  for(const row of rail)for(const aspect of [896/414,414/896,2.4])compare(sourceCamera(T,w,row,aspect),'rail')
  // Explicit geometry controls (not falsely called gameplay): full original
  // station range, both rails, forward/side/rear directions, plus both lap
  // seams. Prove positive repeat at finish as well as negative at launch.
  for(let station=0;station<=2400;station+=24)for(const lateral of [-5,0,5])for(const yaw of [-Math.PI/2,0,Math.PI/2,Math.PI])for(const aspect of [896/414,414/896,2.4])compare(sourceCamera(T,w,{station,lateral,yaw},aspect),'controls')
  assert(stats.railNewProjections>0);assert.deepEqual([...missing].sort(),['15:-1','16:-1','17:-1','18:-1']);assert(stats.positive>0&&stats.negative>0)
  console.log(JSON.stringify({stats,missingRecovered:[...missing].sort()}))
 }finally{w.release()}})
})

test('three-lap sampled ribbon preserves old row/paint/triangle geometry and absolute dash phase; source rows match',async()=>{
 const {slice}=references.find(r=>r.slice.vehicle.id===31),base=slice.route.samples,F=Math.fround,lap=ribbon.lapTranslationFloat32
 const row=(s)=>{const cycle=Math.floor(s/2400),r=base[(s-cycle*2400)/2];return {s,x:F(F(r.x)+F(lap[0]*cycle)),y:F(F(r.y)+F(lap[1]*cycle)),z:F(F(r.z)+F(lap[2]*cycle)),h:F(r.heading)}}
 const oldRow=(s)=>{const cycle=s<0?-1:0,r=base[(s-cycle*2400)/2];return {s,x:F(F(r.x)+F(lap[0]*cycle)),y:F(F(r.y)+F(lap[1]*cycle)),z:F(F(r.z)+F(lap[2]*cycle)),h:F(r.heading)}}
 const point=(r,w,y)=>[F(r.x+F(F(w)*F(Math.cos(r.h)))),F(r.y+F(y)),F(r.z+F(F(w)*F(Math.sin(r.h))))]
 // Direct source sampled row check plus translated points (including both
 // end seams) against actual analytic sampler. No copied centreline shape.
 await withOracle(o=>{const w=buildScene(o);try{
  let max=0
  for(let s=-2400;s<=4800;s+=2){const r=row(s),p=w.sampler.point(s,0,new o.T.Vector3()),err=Math.hypot(r.x-p.x,r.y-p.y,r.z-p.z);max=Math.max(max,err);assert(err<.001)}
  for(const r of base){const p=w.sampler.point(r.s,0,new o.T.Vector3());assert(Math.abs(r.x-p.x)<=.00000051&&Math.abs(r.y-p.y)<=.00000051&&Math.abs(r.z-p.z)<=.00000051);assert(Math.abs(r.heading-w.course.heading(r.s))<=.00000051)}
  console.log(JSON.stringify({translatedSourceRows:3601,maxMetresFromExactSource:max}))
 }finally{w.release()}})
 let sharedTriangles=0,sharedDashes=0
 const segment=(a,b)=>{const corners=[];const quad=(...p)=>corners.push(p[0],p[1],p[2],p[1],p[3],p[2])
  for(const [lo,hi,lift] of [[-6.4,6.4,0],[-6.4+.22-.045,-6.4+.22+.045,.014],[6.4-.22-.045,6.4-.22+.045,.014]])quad(point(a,lo,lift),point(a,hi,lift),point(b,lo,lift),point(b,hi,lift))
  let dashes=0;for(let n=Math.floor(a.s/14);n<=Math.floor(b.s/14);n++){
   const begin=Math.max(a.s,n*14),end=Math.min(b.s,n*14+6);if(end-begin<.001)continue
   // Authored 2m station rows and even 14m/6m phase align exactly.
   assert.equal(begin,a.s);assert.equal(end,b.s);dashes++
   quad(point(a,-.072,.018),point(a,.072,.018),point(b,-.072,.018),point(b,.072,.018))
  }
  return {corners,dashes}
 }
 for(let s=-24;s<2400;s+=2){const a=segment(oldRow(s),oldRow(s+2)),b=segment(row(s),row(s+2));assert.deepEqual(a,b);sharedTriangles+=a.corners.length/3;sharedDashes+=a.dashes}
 assert.equal(sharedTriangles,ribbon.bytes.previousPrototype.triangles);assert.equal(sharedDashes,520)
 let total=0,dashes=0;for(let s=-2400;s<4800;s+=2){const q=segment(row(s),row(s+2));total+=q.corners.length/3;dashes+=q.dashes}
 assert.equal(total,ribbon.bytes.triangles);assert.equal(dashes,ribbon.dash.quads);assert.deepEqual(ribbon.dash.phaseAtLapStartByCycle,[8,0,6]);assert(ribbon.scope.nearestOmittedLapZSeparationConservativeMetres>ribbon.scope.maxFrustumRadiusMetres)
 console.log(JSON.stringify({sharedOldRibbonTriangles:sharedTriangles,sharedDashes,totalTriangles:total,absoluteDashQuads:dashes,plannedBytes:ribbon.bytes.total}))
})
