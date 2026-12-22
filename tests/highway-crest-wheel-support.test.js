import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {makeCar} from '../src/cars.js'
import {nearHighwaySupport,supportHighwayWheels} from '../src/highway-wheel-support.js'
import {bodyRuleset,ruleset} from '../src/physics/version.js'

const slope=.064,grade=Math.atan(slope)
const road=(distance,x,out)=>out.set(x,slope*distance,-distance)
function vertices(car){
  car.updateMatrixWorld(true)
  const wheels=car.children.find(o=>o.isInstancedMesh&&o.count===4)
  const v=wheels.geometry.getAttribute('position'),m=new Matrix4(),p=new Vector3()
  let gap=Infinity,radius=0
  for(let n=0;n<4;n++){
    wheels.getMatrixAt(n,m)
    m.premultiply(wheels.matrixWorld)
    for(let i=0;i<v.count;i++){
      p.fromBufferAttribute(v,i)
      radius=Math.max(radius,Math.hypot(p.y,p.z))
      p.applyMatrix4(m)
      gap=Math.min(gap,p.y+slope*p.z)
    }
  }
  return {gap,radius}
}

test('actual independent wheel sets meet the painted slope at the end of a shallow crest without lifting the whole car',()=>{
  const scratch=new Vector3()
  for(const id of [0,11,28,31,32]){
    const car=makeCar(0xffa417,'hero',id,{closeCarDetail:true},true)
    car.rotation.set(grade+.164,0,0,'YXZ')
    car.position.y=.008
    const before=vertices(car)
    assert(Math.abs(before.radius-.338)<1e-6,'outer tread is shared across distinct wheel meshes')
    assert(before.gap<-.20)
    const result=supportHighwayWheels(car,road,scratch,grade)
    assert(result)
    const after=vertices(car)
    assert(after.gap>-.006&&after.gap<.012,JSON.stringify({id,after}))
    assert(car.position.y<.024&&car.rotation.x>=grade)
    car.userData.release()
  }
})

test('normal grounded poses and unrelated flight families do not take the crest wheel support path',()=>{
  const p={x:1,airborne:true,airY:.07,airPitch:.11,tumbleRoll:0,tumblePitch:0,recovery:0,dynamics:{flightGravity:10.7}}
  assert(nearHighwaySupport(ruleset,p,.07))
  assert(!nearHighwaySupport(bodyRuleset,p,.07))
  assert(!nearHighwaySupport(ruleset,p,.5))
  assert(!nearHighwaySupport(ruleset,{...p,airborne:false,recovery:.42},.07))
  assert(!nearHighwaySupport(ruleset,{...p,dynamics:{flightGravity:9.81}},.07))
  assert(!nearHighwaySupport(ruleset,{...p,tumbleRoll:.05},.07))
  assert(!nearHighwaySupport(ruleset,{...p,tumblePitch:.05},.07))
  assert(nearHighwaySupport(ruleset,{...p,airborne:false,airY:0,recovery:.42},0))
  assert(!nearHighwaySupport(ruleset,{...p,airborne:false,airY:0,recovery:0},0))

  const car=makeCar(0xffa417,'hero',0,{},true)
  car.rotation.set(grade,0,0,'YXZ');car.position.y=.03
  const pose=[car.rotation.x,car.position.y]
  assert.equal(supportHighwayWheels(car,road,new Vector3(),grade),false)
  assert.deepEqual([car.rotation.x,car.position.y],pose)
  car.userData.release()
})
