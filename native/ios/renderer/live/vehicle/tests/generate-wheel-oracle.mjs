// Genuine pinned ZXC reduced-motion steering, not a reconstruction of an
// unobserved axle rotation history. All native geometry with actual baked
// wheel ranges is tested against source Three wheel matrices.
import assert from 'node:assert/strict'
import {readFile, writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import * as T from 'three'
import {Drift} from '../../../../../../src/drift.js'
import {startPass,activatePass,passCommand,stepPass} from '../../../../../../src/touge-run.js'
import {setWeather} from '../../../../../../src/conditions.js'
import {stepSeconds} from '../../../../../../src/physics/version.js'
import {makeCar} from '../../../../../../src/cars.js'
import {SteeringPose} from '../../../../../../src/steering-pose.js'

const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const pin='2bb35b1ea71b80acae63d5effbf8e616adc08274',tree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
assert.equal(git('rev-parse','HEAD:src'),tree);assert.equal(T.REVISION,'187')
const baseBytes=await readFile(new URL('../../../assets/ZxcMobile.json',import.meta.url))
const sideBytes=await readFile(new URL('../../../assets/materials/ZxcMobile.materials.json',import.meta.url))
const sha=b=>createHash('sha256').update(b).digest('hex')
assert.equal(sha(baseBytes),'3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca')
assert.equal(sha(sideBytes),'26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd')
const base=JSON.parse(baseBytes),side=JSON.parse(sideBytes)
assert.equal(base.sourceRevision,pin);assert.equal(side.sourceRevision,pin)
const pos=a=>new T.Vector3(...a.slice(0,3).map(Math.fround))
const [bodyPart,...parts]=side.opaque.parts
assert.deepEqual(parts.map(({firstVertex,vertexCount,firstIndex,indexCount})=>[firstVertex,vertexCount,firstIndex,indexCount]),
  [[19024,1115,45948,2712],[20139,1115,48660,2712],[21254,1115,51372,2712],[22369,1115,54084,2712]])
const sprung=base.vertices.slice(0,bodyPart.vertexCount).map(pos).concat(side.optical.attributes.map(pos))
const wheelPoints=parts.map(p=>base.vertices.slice(p.firstVertex,p.firstVertex+p.vertexCount).map(pos))
const v=(x,y,z)=>new T.Vector3(x,y,z),arr=a=>a.toArray(),temp=v(0,0,0)
const minDot=(points,n,m)=>{let b=Infinity;for(const p of points)b=Math.min(b,n.dot(temp.copy(p).applyMatrix4(m)));return b}
const axes=m=>({right:m.elements.slice(0,3),up:m.elements.slice(4,7),back:m.elements.slice(8,11)})
function nativeAxes(yaw,heading,grade,airPitch){
  const d=yaw-heading,f=v(Math.sin(yaw),grade*Math.cos(d),-Math.cos(yaw)).normalize()
  const b=v(Math.cos(yaw),-grade*Math.sin(d),Math.sin(yaw)),r=b.addScaledVector(f,-b.dot(f)).normalize(),u=r.clone().cross(f).normalize()
  return new T.Matrix4().makeBasis(r,u.clone().multiplyScalar(Math.cos(airPitch)).addScaledVector(f,-Math.sin(airPitch)),
    f.multiplyScalar(Math.cos(airPitch)).addScaledVector(u,Math.sin(airPitch)).negate())
}
let maxStaticWheelError=0,maxStaticSupportError=0,minOldClearance=0,maxCornerError=0,cornerCount=0
const rows=[],car=makeCar(0xc2cbd8,'hero',31,{},true)
const rims=car.userData.wheels
const tyre=car.children.find(o=>o.isInstancedMesh)
assert(tyre)
const neutralInverse=rims.map(o=>o.matrix.clone().invert())
const identity=new T.Matrix4()
function witness(name,g,tick,steering,command){
  const p=g.player,d=p.dynamics
  // The actual source reduced presentation sets angle to d.wheelAngle.
  assert.equal(steering.angle,d.wheelAngle)
  // The candidate deliberately transfers rack only. Keep the unobserved
  // live wheel spin at zero; source wheels drive's steering is unchanged.
  car.userData.drive(steering.angle,0,p.brake,p.roll,p.pitch,0)
  const transforms=rims.map((r,j)=>r.matrix.clone().multiply(neutralInverse[j]))
  for(const [j,m] of transforms.entries()){
    if(j>=2)assert(m.equals(identity) || m.elements.every((x,k)=>Math.abs(x-identity.elements[k])<1e-15))
    const part=parts[j]
    for(const baked of wheelPoints[j]){
      maxStaticWheelError=Math.max(maxStaticWheelError,temp.copy(baked).applyMatrix4(m).distanceTo(baked))
    }
    // Genuine original source corner order and mirrored baked winding,
    // with actual source GPU instance matrix, not a wheel proxy.
    if(tick%37===1){
      const geo=tyre.geometry,position=geo.attributes.position,finish=geo.attributes.finish
      const matrix=new T.Matrix4();tyre.getMatrixAt(j,matrix)
      let cursor=part.firstIndex
      for(let k=0;k<geo.index.count;k+=3){
        const ids=[0,1,2].map(n=>geo.index.getX(k+n))
        if(ids.every(i=>finish.getW(i)===4))continue
        const [a,b,c]=ids.map(i=>new T.Vector3().fromBufferAttribute(position,i))
        if(b.sub(a).cross(c.sub(a)).lengthSq()===0)continue
        for(const n of j%2===0?[0,2,1]:[0,1,2]){
          const source=new T.Vector3().fromBufferAttribute(position,ids[n]).applyMatrix4(matrix)
          const rendered=pos(base.vertices[base.indices[cursor++]]).applyMatrix4(m)
          const error=rendered.distanceTo(source);maxCornerError=Math.max(maxCornerError,error)
          assert(error<2e-6);cornerCount++
        }
      }
      assert.equal(cursor,part.firstIndex+part.indexCount)
    }
  }
  const heading=g.course.heading(p.s),grade=g.course.grade(p.s),yaw=Math.atan2(Math.sin(heading+p.yaw),Math.cos(heading+p.yaw))
  const B=nativeAxes(yaw,heading,grade,p.airPitch),C=B.clone().multiply(new T.Matrix4().makeRotationZ(p.tumbleRoll))
  const gx=grade*Math.sin(heading),gz=-grade*Math.cos(heading),n=v(-gx,1,-gz)
  const delta=v(0,.445,0).applyMatrix4(B).sub(v(0,.445,0).applyMatrix4(C))
  const M=new T.Matrix4().makeTranslation(0,.347+d.deflection,0).multiply(new T.Matrix4().makeRotationX(p.pitch))
    .multiply(new T.Matrix4().makeRotationZ(p.roll)).multiply(new T.Matrix4().makeTranslation(0,-.347,0))
  const bodyBottom=minDot(sprung,n,C.clone().multiply(M))
  const wheels=wheelPoints.map((points,i)=>minDot(points,n,C.clone().multiply(transforms[i])))
  const wheelBottom=Math.min(...wheels),staticWheelBottom=Math.min(...wheelPoints.map(points=>minDot(points,n,C)))
  const shift=gx*delta.x+gz*delta.z,lift=Math.max(delta.y,shift-p.airY-Math.min(bodyBottom,wheelBottom))
  const oldLift=Math.max(delta.y,shift-p.airY-Math.min(bodyBottom,staticWheelBottom))
  const clearance=p.airY+lift-shift+Math.min(bodyBottom,wheelBottom)
  maxStaticSupportError=Math.max(maxStaticSupportError,Math.abs(wheelBottom-staticWheelBottom))
  if(p.tumbleRoll!==0||p.airPitch!==0)minOldClearance=Math.min(minOldClearance,p.airY+oldLift-shift+Math.min(bodyBottom,wheelBottom))
  rows.push({name,tick,command,rack:steering.angle,station:p.s,lateral:p.x,rigidRoll:p.tumbleRoll,springPitch:p.pitch,springRoll:p.roll,
    travel:d.deflection,airY:p.airY,airPitch:p.airPitch,gx,gz,axes:axes(B),transforms:transforms.map(m=>m.elements),
    bodyBottom,wheelBottom,staticWheelBottom,lift,clearance})
}
try{
  for(const name of ['guided','right','left']){
    const g=new Drift(668,31);assert(startPass(g,'practice',1,{index:0,preset:'sport'}));setWeather(g,'clear')
    const steering=new SteeringPose()
    for(let i=0;i<(name==='guided'?2750:400);i++){
      const p=g.player
      let steer=0
      if(name==='guided'){
        const speed=Math.max(9,p.v),rate=(g.course.curvature(p.s+5)*speed*speed-1.6*p.x-2.85*p.vx)/speed
        const angle=rate*(g.setup.wheelbase/speed+.067)+.115*(rate-p.dynamics.yawRate)-.16*p.slip,rack=g.setup.lock*.86*(1-.91*speed*speed/(135+speed*speed))
        steer=Math.max(-1,Math.min(1,angle/rack))
      }else if(i>=310&&i<360)steer=name==='left'?-1:1
      const cmd={steer,throttle:1,brake:0,handbrake:0,nitro:true}
      assert(activatePass(g,cmd));g.step(stepSeconds,passCommand(g,cmd));stepPass(g)
      steering.update(p,stepSeconds,i===0,true,g.time,g.setup.radius)
      if(i%11===0||p.tumbleRoll!==0||p.airPitch!==0||name!=='guided'&&i>=310)witness(name,g,i+1,steering,cmd)
    }
  }
}finally{car.userData.release()}
assert(rows.some(p=>p.name==='guided'&&p.tick===2615));assert(rows.some(p=>p.rack>0.1));assert(rows.some(p=>p.rack<-.1))
assert(maxStaticWheelError>.1 && maxStaticSupportError>.0003 && minOldClearance<-.0001)
console.log('GENUINE_WHEEL_ORACLE',JSON.stringify({poses:rows.length,cornerCount,maxCornerError,maxStaticWheelError,maxStaticSupportError,minOldClearance}))
if(process.argv[3]==='--baseline-red'){
  assert(maxStaticWheelError<2e-6,'existing neutral merged wheel matrices cannot satisfy actual source rack')
}
await writeFile(process.argv[2],JSON.stringify({pin,tree,rows,maxStaticWheelError,maxStaticSupportError,minOldClearance}))
