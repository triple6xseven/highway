// Reuse the repository's exact original ride oracle (unmodified Drift twin,
// archived source), not a new physics sim or hand-authored live route.
// Output a compact test-only source receipt and qualify original geometry
// across the same three actual native chase apertures. No active app edit.
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {withOracle,buildScene,sourceRevision} from '../../scenery/export-canyon.mjs'
import {nearestCycle} from '../../scenery/full/export-canyon-full.mjs'
const old=JSON.parse(await readFile(new URL('../../scenery/CanyonScenery.json',import.meta.url)))
const full=JSON.parse(await readFile(new URL('../../scenery/full/CanyonFullScenery.json',import.meta.url)))
const ribbon=JSON.parse(await readFile(new URL('../../scenery/full/CanyonFullRibbonPlan.json',import.meta.url)))
assert.equal(process.argv.length,3,'explicit temporary source receipt output file')
const dir=await mkdtemp(join(tmpdir(),'grounded-full-projection-rail-'))
try {
 const path=join(dir,'source-ride.json')
 execFileSync(process.execPath,[fileURLToPath(new URL('../../../core/physics/ride/tests/generate-ride-oracle.mjs',import.meta.url)),'--check',path],{stdio:['ignore','pipe','inherit']})
 const source=JSON.parse(await readFile(path));assert.equal(source.sourceRevision,sourceRevision)
 const scenario=source.scenarios.find(s=>s.vehicleID===31&&s.handling==='sport'&&s.kind==='rail-scrapes')
 const steps=scenario.steps.filter(s=>s.receipt.disposition==='advanced');assert.equal(steps.length,960)
 assert.equal(steps.at(-1).expected.history.hits,3);assert(Math.abs(steps.at(-1).expected.ground.motion.s-71.92578902489221)<1e-10)
 const output=await withOracle(o=>{const w=buildScene(o),{T,drawWindow}=o;try {
  const retained=new Set(old.coverage.placements.map(p=>`${p.section}:${p.cycle}`)),frustum=new T.Frustum(),pv=new T.Matrix4(),t=new T.Vector3(),eyeLocal=new T.Vector3()
  let views=0,recovered=0,actualTriangles=0,oldTriangles=0,transformLanes=0,railFrames=0,wrongWheel=0,maxWrong=0
  let maxEye=0,neg=0,pos=0
  const missing=new Set(),rows=[]
  function camera(point,head,grade,yaw,aspect){
   const delta=yaw-head,forward=new T.Vector3(Math.sin(yaw),grade*Math.cos(delta),-Math.cos(yaw)).normalize()
   let r=new T.Vector3(Math.cos(yaw),-grade*Math.sin(delta),Math.sin(yaw));r.addScaledVector(forward,-r.dot(forward)).normalize()
   const up=new T.Vector3().crossVectors(r,forward).normalize(),chassis=new T.Matrix4().makeBasis(r,up,forward.clone().negate()).setPosition(point)
   const c=new T.PerspectiveCamera(68,aspect,.1,720);c.position.copy(point).addScaledVector(forward,-7.8).add(new T.Vector3(0,2.85,0));c.lookAt(point.clone().addScaledVector(forward,6).add(new T.Vector3(0,.8,0)));c.updateMatrixWorld()
   return {camera:c,chassis}
  }
  function visible(cam,trackRail){
   frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));let all=0,prior=0
   for(const s of w.sections){
    const cycle=nearestCycle(cam.position,s.center,w.lap);assert(cycle>=-1&&cycle<=1)
    t.copy(w.lap).multiplyScalar(cycle);eyeLocal.copy(cam.position).sub(t)
    if(s.body.boundingBox.distanceToPoint(eyeLocal)>=335.1||!drawWindow(s.body,s.window,t,frustum,cam.position,335.1))continue
    const triangles=s.body.drawRange.count/3;all+=triangles
    if(retained.has(`${s.index}:${cycle}`))prior+=triangles
    else if(trackRail)missing.add(`${s.index}:${cycle}`)
    if(cycle<0)neg++;if(cycle>0)pos++
   }
   assert(all>0)
   if(trackRail){views++;actualTriangles+=all;oldTriangles+=prior;if(all>prior)recovered++}
  }
  for(const step of steps){
   const {ground:g,history}=step.expected,p=g.motion,q=g.suspension,station=p.s,lateral=p.x,roadHeading=w.course.heading(station),grade=w.course.grade(station)
   const point=w.sampler.point(station,lateral,new T.Vector3()),yaw=Math.atan2(Math.sin(roadHeading+p.yaw),Math.cos(roadHeading+p.yaw))
   const {chassis}=camera(point,roadHeading,grade,yaw,896/414),parent=new T.Object3D();parent.matrixAutoUpdate=false;parent.matrix.copy(chassis)
   const spring=new T.Object3D(),mesh=new T.Object3D();spring.position.y=.347+q.deflection;spring.rotation.set(q.pitch,0,q.roll,'XYZ');mesh.position.y=-.347;parent.add(spring);spring.add(mesh);parent.updateMatrixWorld(true)
   // Exact existing source hierarchy vs proposed local sprung algebra. No
   // body tilt on wheels, world origin, ground shadow or camera.
   const cp=Math.cos(q.pitch),sp=Math.sin(q.pitch),cr=Math.cos(q.roll),sr=Math.sin(q.roll),up=new T.Vector3(-sr,cp*cr,sp*cr)
   const local=new T.Matrix4().makeBasis(new T.Vector3(cr,cp*sr,sp*sr),up,new T.Vector3(0,-sp,cp)).setPosition(new T.Vector3(0,.347+q.deflection,0).addScaledVector(up,-.347))
   const composed=chassis.clone().multiply(local);for(let i=0;i<16;i++){assert(Math.abs(composed.elements[i]-mesh.matrixWorld.elements[i])<1e-10);transformLanes++}
   if(step.receipt.rail?.touched){railFrames++;const wheel=new T.Vector3(.87,.339,1.38),error=wheel.clone().applyMatrix4(chassis).distanceTo(wheel.clone().applyMatrix4(composed));if(error>.001)wrongWheel++;maxWrong=Math.max(maxWrong,error)}
   for(const aspect of [896/414,414/896,2.4]){
    const c=camera(point,roadHeading,grade,yaw,aspect).camera;maxEye=Math.max(maxEye,c.position.distanceTo(w.sampler.point(station,0,new T.Vector3())))
    visible(c,true)
   }
   rows.push({command:step.command,tick:history.ticks,time:history.time,s:station,lateral,x:point.x,y:point.y,z:point.z,yaw,roadHeading,grade,
     speed:Math.hypot(p.v,p.vx),relativePitch:q.pitch,relativeRoll:q.roll,travel:q.deflection,brake:g.assists.brake,
     hits:history.hits,rail:!!step.receipt.rail?.touched,chassis:chassis.elements,sprung:mesh.matrixWorld.elements})
  }
  assert.equal(views,2880);assert.equal(recovered,471);assert.deepEqual([...missing].sort(),['15:-1','16:-1','17:-1','18:-1']);assert(maxEye<20)
  // Dedicated geometry boundary controls, not pretend physics ticks: exact
  // source negative lap at rear launch and positive repeat at forward end.
  const before=neg,after=pos,launch=w.sampler.point(0,0,new T.Vector3()),finish=w.sampler.point(2400,0,new T.Vector3())
  visible(camera(launch,w.course.heading(0),w.course.grade(0),Math.PI,896/414).camera,false)
  visible(camera(finish,w.course.heading(2400),w.course.grade(2400),w.course.heading(2400),896/414).camera,false)
  assert(neg>before&&pos>after)
  assert.equal(full.totals.uniqueSections,20);assert.deepEqual(ribbon.scope.cycles,[-1,0,1]);assert.equal(ribbon.sections.length,60)
  const receipt={sourceRevision,ruleset:source.ruleset,vehicleID:31,handling:'sport',sourceProjections:views,sourceRecovered:recovered,missing:[...missing].sort(),sourceTrianglesAdded:actualTriangles-oldTriangles,previousLapBoundaryDraws:neg-before,nextLapBoundaryDraws:pos-after,transformLanes,railFrames,wrongWheel,maxWrong,maxEye,poses:rows}
  console.log(JSON.stringify({...receipt,poses:rows.length}));return receipt
 }finally{w.release()}})
 await writeFile(process.argv[2],JSON.stringify(output))
} finally {await rm(dir,{recursive:true,force:true})}
