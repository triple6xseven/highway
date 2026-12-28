// Actual pinned web car/ride geometry and independent brute support of the
// exact native material vertex payload; no physics or support equation fit.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdtemp,rm,symlink} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import * as T from 'three'

const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const pin='2bb35b1ea71b80acae63d5effbf8e616adc08274',tree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const basePath=join(root,'native/ios/renderer/assets/ZxcMobile.json'),sidePath=join(root,'native/ios/renderer/assets/materials/ZxcMobile.materials.json')
const baseHash='3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca',sideHash='26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const sha=b=>createHash('sha256').update(b).digest('hex')
let revision=pin
try{git('cat-file','-e',pin+'^{commit}')}catch{revision='HEAD'}
assert.equal(git('rev-parse',revision+':src'),tree);assert.equal(T.REVISION,'187')
const baseBytes=await readFile(basePath),sideBytes=await readFile(sidePath)
assert.equal(sha(baseBytes),baseHash);assert.equal(sha(sideBytes),sideHash)
const base=JSON.parse(baseBytes),side=JSON.parse(sideBytes)
assert.equal(base.sourceRevision,pin);assert.equal(side.sourceRevision,pin);assert.equal(base.vehicleId,31);assert.equal(side.vehicleId,31)
assert.equal(side.baseAsset.sha256,baseHash);assert.equal(side.baseAsset.opaqueVertexCount,23484)
assert.equal(side.opaque.parts[0].vertexCount,19024);assert.equal(side.optical.attributes.length,903)
// JSON positions are exact exported Float32 words. Brute every actual
// native body, optics and wheel vertex; no runtime hull/approximation.
const pos=v=>new T.Vector3(Math.fround(v[0]),Math.fround(v[1]),Math.fround(v[2]))
const sprung=base.vertices.slice(0,19024).map(pos).concat(side.optical.attributes.map(pos))
const wheels=base.vertices.slice(19024,23484).map(pos)
assert.equal(sprung.length,19927);assert.equal(wheels.length,4460)
const cg=.445,temp=new T.Vector3(),v=(x,y,z)=>new T.Vector3(x,y,z),arr=a=>a.toArray()
const dotMin=(points,n,m=null)=>{let best=Infinity;for(const p of points){temp.copy(p);if(m)temp.applyMatrix4(m);best=Math.min(best,n.dot(temp))}return best}
const axes=m=>({right:m.elements.slice(0,3),up:m.elements.slice(4,7),back:m.elements.slice(8,11)})
const cols=a=>new T.Matrix4().makeBasis(new T.Vector3(...a.right),new T.Vector3(...a.up),new T.Vector3(...a.back))
function expected(input){
  const B=cols(input.axes),C=B.clone().multiply(new T.Matrix4().makeRotationZ(input.rigidRoll))
  const delta=v(0,cg,0).applyMatrix4(B).sub(v(0,cg,0).applyMatrix4(C))
  const n=v(-input.gx,1,-input.gz)
  const M=new T.Matrix4().makeTranslation(0,.347+input.travel,0)
    .multiply(new T.Matrix4().makeRotationX(input.springPitch)).multiply(new T.Matrix4().makeRotationZ(input.springRoll))
    .multiply(new T.Matrix4().makeTranslation(0,-.347,0))
  const bodyBottom=dotMin(sprung,n,C.clone().multiply(M)),wheelBottom=dotMin(wheels,n,C),bottom=Math.min(bodyBottom,wheelBottom)
  const lift=Math.max(delta.y,input.gx*delta.x+input.gz*delta.z-input.airY-bottom)
  const clearance=input.airY+lift-input.gx*delta.x-input.gz*delta.z+bottom
  assert(clearance>=-1e-12)
  return {axes:axes(C),cgDelta:arr(delta),correction:[delta.x,lift,delta.z],bodyMinimum:bodyBottom,wheelMinimum:wheelBottom,clearance}
}
function nativeAxes(yaw,heading,grade,airPitch){
  const delta=yaw-heading,forward=v(Math.sin(yaw),grade*Math.cos(delta),-Math.cos(yaw)).normalize()
  const banked=v(Math.cos(yaw),-grade*Math.sin(delta),Math.sin(yaw))
  const right=banked.clone().addScaledVector(forward,-banked.dot(forward)).normalize(),up=right.clone().cross(forward).normalize()
  const f=forward.clone().multiplyScalar(Math.cos(airPitch)).addScaledVector(up,Math.sin(airPitch))
  const u=up.clone().multiplyScalar(Math.cos(airPitch)).addScaledVector(forward,-Math.sin(airPitch))
  return {right:arr(right),up:arr(u),back:arr(f.negate())}
}
let rng=0x9e3779b9
function rand(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)/4294967296}
const signed=()=>2*rand()-1,normal=()=>v(signed(),signed(),signed())
const queries=[]
for(const n of [v(0,0,0),v(1,0,0),v(-1,0,0),v(0,1,0),v(0,-1,0),v(0,0,1),v(0,0,-1)])queries.push({bodyNormal:arr(n),wheelNormal:arr(n),body:dotMin(sprung,n),wheel:dotMin(wheels,n)})
for(let i=0;i<2304;i++){const b=normal(),w=normal();queries.push({bodyNormal:arr(b),wheelNormal:arr(w),body:dotMin(sprung,b),wheel:dotMin(wheels,w)})}
const cases=[]
// Include wide but finite independent geometry controls (separate from
// actual drive traces): both roll signs, roof/side, gradients, high air,
// spring extremes and pitch-only native correction with rigid roll zero.
for(let i=0;i<144;i++){
  const pitch=.6*signed(),heading=Math.PI*signed(),yaw=heading+Math.PI*signed(), grade=.6*signed()
  const input={axes:nativeAxes(yaw,heading,grade,pitch),rigidRoll:i%12===0?0:Math.PI*signed(),springPitch:.2*signed(),springRoll:.2*signed(),travel:-.131+.212*rand(),airY:i%9===0?4.5:rand()*.45,gx:grade*Math.sin(heading),gz:-grade*Math.cos(heading)}
  cases.push({name:'geometry-control',tick:i+1,input,expected:expected(input)})
}
// Execute the immutable real source tree, including actual makeCar and
// low-motion SteeringPose + chassisPose. Its dynamic wheel outline/full
// raw shell differ from static native material geometry; source pivot
// coordinates are separately checked in source-local axes, NOT equated to
// the native world contact-lift height.
const dir=await mkdtemp(join(tmpdir(),'ios-contact-oracle-'))
try{
  const archive=join(dir,'src.tar');git('archive','-o',archive,revision,'src');execFileSync('tar',['-xf',archive,'-C',dir])
  await writeFile(join(dir,'package.json'),'{"type":"module"}');await symlink(join(root,'node_modules'),join(dir,'node_modules'))
  const load=p=>import(pathToFileURL(join(dir,'src',p)).href)
  const [{Drift},{startPass,activatePass,passCommand,stepPass},{setWeather},{stepSeconds},{makeCar},{SteeringPose},{chassisPose}]=await Promise.all([
    load('drift.js'),load('touge-run.js'),load('conditions.js'),load('physics/version.js'),load('cars.js'),load('steering-pose.js'),load('tumble-presentation.js')])
  const make=()=>{const g=new Drift(668,31);assert(startPass(g,'practice',1,{index:0,preset:'sport'}));setWeather(g,'clear');return g}
  for(const name of ['guided-prefix','left-physical','right-physical','left-soft-brake','right-soft-brake']){
    const g=make(),car=makeCar(0xc2cbd8,'hero',31,{},true),rack=new SteeringPose()
    try{
      car.userData.customize(0xc2cbd8,false,0xffffff)
      for(let i=0;i<(name==='guided-prefix'?2750:520);i++){
        const p=g.player,d=p.dynamics
        let steer=0
        if(name==='guided-prefix'){
          const speed=Math.max(9,p.v),rate=(g.course.curvature(p.s+5)*speed*speed-1.6*p.x-2.85*p.vx)/speed
          const angle=rate*(g.setup.wheelbase/speed+.067)+.115*(rate-p.dynamics.yawRate)-.16*p.slip,rackTarget=g.setup.lock*.86*(1-.91*speed*speed/(135+speed*speed))
          steer=Math.max(-1,Math.min(1,angle/rackTarget))
        }else if(name.endsWith('soft-brake')&&i>=300&&i<360)steer=name.startsWith('left')?-.12:.12
        else if(name.endsWith('physical')&&i>=310&&i<360)steer=name.startsWith('left')?-1:1
        let command={steer,throttle:1,brake:0,handbrake:0,nitro:true}
        if(name.endsWith('soft-brake')&&p.airborne)command={steer,throttle:0,brake:1,handbrake:0,nitro:false}
        if(name.endsWith('soft-brake')&&p.landings>0)command={steer:0,throttle:0,brake:.3,handbrake:0,nitro:false}
        assert(activatePass(g,command));g.step(stepSeconds,passCommand(g,command));stepPass(g)
        assert.equal(p.tumblePitch,0);assert.equal(d.endRate,0)
        rack.update(p,stepSeconds,i===0,true,g.time,g.setup.radius)
        if(name==='guided-prefix'&&p.tumbleRoll===0&&p.airPitch===0)continue
        // For physical traces retain every actual raised/rolling state,
        // including the residual pitch after rigid roll returned to zero.
        if(name!=='guided-prefix'&&(i<320||p.tumbleRoll===0&&p.airPitch===0))continue
        const grade=g.course.grade(p.s),heading=g.course.heading(p.s),worldYaw=Math.atan2(Math.sin(heading+p.yaw),Math.cos(heading+p.yaw))
        const input={axes:nativeAxes(worldYaw,heading,grade,p.airPitch),rigidRoll:p.tumbleRoll,springPitch:p.pitch,springRoll:p.roll,travel:d.deflection,airY:p.airY,gx:grade*Math.sin(heading),gz:-grade*Math.cos(heading)}
        const pitch=Math.atan(grade)+p.airPitch,yaw=-p.yaw
        car.children[0].position.y=.347+d.deflection;car.userData.drive(rack.angle,rack.frontSpin,p.brake,p.roll,p.pitch,rack.rearSpin)
        chassisPose(car,p,p.x,p.airY,0,pitch,yaw,0,p.airPitch,p.airY,g.setup.cgHeight,p.tumbleRoll,p.tumblePitch,0,p.tumbleRoll?-grade:0)
        const localBasis=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,0,'YXZ'))
        cases.push({name,tick:i+1,input,expected:expected(input),source:{localAxes:axes(localBasis),dx:car.position.x-p.x,dz:car.position.z,webLift:car.position.y-p.airY,
          station:p.s,lateral:p.x,heading,worldYaw,grade,airPitch:p.airPitch,airborne:p.airborne}})
      }
    }finally{car.userData.release()}
  }
}finally{await rm(dir,{recursive:true,force:true})}
assert(cases.some(c=>c.name==='guided-prefix'&&c.tick===2615));assert(cases.some(c=>c.name==='right-physical'&&c.input.rigidRoll===0&&c.source.airPitch!==0&&c.expected.correction[1]>0.02))
assert(cases.some(c=>c.name==='right-soft-brake'&&c.tick===372&&c.input.rigidRoll===0&&c.expected.correction[1]>.2))
await writeFile(process.argv[2],JSON.stringify({pin,tree,baseHash,sideHash,queries,cases}))
console.log(`Pinned actual native mesh support oracle: ${queries.length} brute directions, ${cases.length} poses, ${cases.filter(c=>c.source).length} genuine source poses (actual low-motion web pivot separately).`)
