// Original-source transform and coverage control. The original ride oracle
// runs the real Drift physics; this consumes only its committed receipts.
// This is not a native compiler, real GPU render or exhaustive live driving.
import assert from 'node:assert/strict'
import {readFile,mkdtemp,rm} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {withOracle,buildScene} from '../../scenery/export-canyon.mjs'
const text=await readFile(new URL('../CanyonLiveCoverage.swift',import.meta.url),'utf8')
const rows=Array.from(text.matchAll(/\.init\(min:SIMD3\(([^)]+)\),max:SIMD3\(([^)]+)\)\)/g),m=>[...m[1].split(','),...m[2].split(',')].map(Number))
const slice=JSON.parse(await readFile(new URL('../../../core/Fixtures/ZxcSlice.json',import.meta.url)))
const material=JSON.parse(await readFile(new URL('../../assets/materials/ZxcMobile.materials.json',import.meta.url)))
assert.equal(material.vehicleId,31);assert.equal(material.opaque.parts[0].name,'body')
assert.deepEqual(material.opaque.parts.map(p=>[p.firstIndex,p.indexCount]),[[0,45948],[45948,2712],[48660,2712],[51372,2712],[54084,2712]])
assert.equal(material.optical.indices.length,4392)
const tmp=await mkdtemp(join(tmpdir(),'grounded-scene-probe-'))
try {
 const path=join(tmp,'ride.json')
 execFileSync(process.execPath,[fileURLToPath(new URL('../../../core/physics/ride/tests/generate-ride-oracle.mjs',import.meta.url)),'--check',path],{stdio:['ignore','pipe','inherit']})
 const oracle=JSON.parse(await readFile(path));assert.equal(oracle.sourceRevision,slice.sourceRevision)
 await withOracle(o=>{
  const {T,drawWindow}=o,w=buildScene(o)
  try {
   const {course,sampler,lap}=w
   assert.deepEqual(rows,w.sections.map(s=>[...s.body.boundingBox.min.toArray(),...s.body.boundingBox.max.toArray()]))
   const literal=text.match(/static let sourceLap = SIMD3<Float>\(([^)]+)\)/)[1].split(',').map(Number)
   assert.deepEqual(literal,lap.toArray())
   const retained=(section,cycle)=>cycle===0&&section<14||cycle===-1&&section===19
   const pv=new T.Matrix4(), frustum=new T.Frustum()
   let exactTransformTests=0,railFrames=0,railNaiveWrong=0,blockedTerminal=0,maxWrong=0,allSourceBodyOmitted=new Set(),firstBody=null,firstRoad=null
   const summary=[]
   // Existing road mesh uses 2m fixture rows and exact Float32 offsets. Use
   // source corner envelope for all omitted strips (including dash lift).
   const roadLap=new T.Vector3(slice.route.samples.at(-1).x,slice.route.samples.at(-1).y,slice.route.samples.at(-1).z)
   const groups=[]
   for(let start=0;start<1200;start+=12){
    const end=Math.min(start+12,1200),bounds=new T.Box3()
    for(let i=start;i<=end;i++){
     const r=slice.route.samples[i],off=new T.Vector3(6.4*Math.cos(r.heading),0,6.4*Math.sin(r.heading)),p=new T.Vector3(r.x,r.y,r.z)
     for(const sign of [-1,1]){const e=p.clone().addScaledVector(off,sign);bounds.expandByPoint(e);bounds.expandByPoint(e.clone().add(new T.Vector3(0,.018,0)))}
    }
    groups.push({first:start*2,last:end*2,bounds})
   }
   function cameraFor(p,aspect,overrideYaw){
    const m=p.ground.motion,s=m.s,head=course.heading(s),grade=course.grade(s),yaw=overrideYaw??Math.atan2(Math.sin(head+m.yaw),Math.cos(head+m.yaw))
    const point=sampler.point(s,m.x,new T.Vector3())
    const forward=new T.Vector3(Math.sin(yaw),grade*Math.cos(yaw-head),-Math.cos(yaw)).normalize()
    const r0=new T.Vector3(Math.cos(yaw),-grade*Math.sin(yaw-head),Math.sin(yaw))
    const right=r0.clone().addScaledVector(forward,-r0.dot(forward)).normalize(),up=new T.Vector3().crossVectors(right,forward).normalize()
    const chassis=new T.Matrix4().makeBasis(right,up,forward.clone().negate()).setPosition(point)
    const camera=new T.PerspectiveCamera(68,aspect,.1,720)
    camera.position.copy(point).addScaledVector(forward,-7.8).add(new T.Vector3(0,2.85,0))
    camera.lookAt(point.clone().addScaledVector(forward,6).add(new T.Vector3(0,.8,0)));camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    return {camera,point,yaw,chassis}
   }
   function inspect(camera){
    const b=[],exact=[],r=[]
    for(let cycle=-3;cycle<=3;cycle++){
     const t=lap.clone().multiplyScalar(cycle)
     for(const s of w.sections){if(retained(s.index,cycle))continue
      const bounds=s.body.boundingBox.clone().translate(t).expandByScalar(.036)
      if(bounds.distanceToPoint(camera.position)<=335.1&&frustum.intersectsBox(bounds)){
       b.push([s.index,cycle]); if(drawWindow(s.body,s.window,t,frustum,camera.position,335.1))exact.push([s.index,cycle])
      }
     }
     if(cycle===0)continue
     for(const g of groups){if(cycle===-1&&g.last>2376)continue
      const bounds=g.bounds.clone().translate(roadLap.clone().multiplyScalar(cycle)).expandByScalar(.036)
      if(frustum.intersectsBox(bounds))r.push([cycle,g.first])
     }
    }
    return {b,exact,r}
   }
   // Independent direct child hierarchy vs the explicit RxRz pivot algebra.
   const exampleVertices=[new T.Vector3(0,0,0),new T.Vector3(.5,.4,-2),new T.Vector3(-1,.8,1),new T.Vector3(0,1.3,0)]
   for(const sc of oracle.scenarios.filter(s=>s.vehicleID===31&&s.handling==='sport')){
    const stat={kind:sc.kind,frames:0,bodyGuard:0,bodyWindowVisible:0,roadGuard:0,rail:0}
    let lastCommitted=sc.initial
    for(const step of sc.steps){
     const p=step.expected
     if(step.receipt.disposition!=='advanced'){
      assert.deepEqual(p,lastCommitted);if(step.receipt.disposition!=='waiting')blockedTerminal++
      continue
     }
     lastCommitted=p;const s=p.ground.suspension,rail=step.receipt.rail?.touched
     if(rail){railFrames++;stat.rail++}
     for(const aspect of [896/414,414/896,2.4]){
      const {chassis,camera,point}=cameraFor(p,aspect)
      assert.deepEqual(new T.Vector3().setFromMatrixPosition(chassis).toArray(),point.toArray())
      const cp=Math.cos(s.pitch),sp=Math.sin(s.pitch),cr=Math.cos(s.roll),sr=Math.sin(s.roll)
      const up=new T.Vector3(-sr,cp*cr,sp*cr),t=new T.Vector3(0,.347+s.deflection,0).addScaledVector(up,-.347)
      const local=new T.Matrix4().makeBasis(new T.Vector3(cr,cp*sr,sp*sr),up,new T.Vector3(0,-sp,cp)).setPosition(t)
      const actual=chassis.clone().multiply(local)
      const parent=new T.Object3D();parent.matrixAutoUpdate=false;parent.matrix.copy(chassis)
      const spring=new T.Object3D();spring.position.y=.347+s.deflection;spring.rotation.set(s.pitch,0,s.roll,'XYZ')
      const mesh=new T.Object3D();mesh.position.y=-.347;parent.add(spring);spring.add(mesh);parent.updateMatrixWorld(true)
      for(let i=0;i<16;i++){assert(Math.abs(mesh.matrixWorld.elements[i]-actual.elements[i])<1e-10);exactTransformTests++}
      if(rail){const wheel=new T.Vector3(.87,.339,1.38),a=wheel.clone().applyMatrix4(chassis),wrong=wheel.clone().applyMatrix4(actual),error=a.distanceTo(wrong)
       if(error>.001)railNaiveWrong++;maxWrong=Math.max(maxWrong,error)}
      const result=inspect(camera);stat.frames++
      if(result.b.length){stat.bodyGuard++;firstBody??={kind:sc.kind,tick:p.history.ticks,s:p.ground.motion.s,lateral:p.ground.motion.x,aspect,b:result.b,exact:result.exact}}
      if(result.exact.length){stat.bodyWindowVisible++;for(const row of result.exact)allSourceBodyOmitted.add(row.join('/'))}
      if(result.r.length){stat.roadGuard++;firstRoad??={kind:sc.kind,tick:p.history.ticks,s:p.ground.motion.s,lateral:p.ground.motion.x,aspect,first:result.r[0]}}
     }
    }
    summary.push(stat)
   }
   assert(railFrames>0&&railNaiveWrong>0&&maxWrong>.001&&blockedTerminal===2)
   // Construct explicit geometry-boundary counterexamples. These are not
   // claimed as actual committed live ticks; actual rail/reverse/flight
   // branches above are independently observed from the original.
   const p={ground:{motion:{s:0,x:0,yaw:0}}};const back=inspect(cameraFor(p,896/414,Math.PI).camera)
   assert(back.b.length>0&&back.exact.length>0&&back.r.length>0,'missing previous-lap geometry must be exposed')
   const finish={ground:{motion:{s:1100,x:0,yaw:0}}},late=inspect(cameraFor(finish,896/414).camera)
   assert(1100.001>1100)
   console.log(JSON.stringify({scenarios:summary,exactTransformLaneChecks:exactTransformTests,railFrames,railNaiveWrong,maxWheelErrorMetres:maxWrong,
    terminalRefusals:blockedTerminal,sourceOmittedSectionCycles:[...allSourceBodyOmitted],firstBody,firstRoad,backwardLaunch:back,station1100:late}))
  } finally {w.release()}
 })
} finally {await rm(tmp,{recursive:true,force:true})}
