import test from 'node:test'
import assert from 'node:assert/strict'
import { SteeringPose,columnAngle } from '../src/steering-pose.js'
import { makeCar } from '../src/cars.js'
import { DriverHead } from '../src/driver-seat.js'
import { createEmerald } from '../src/emerald.js'

const close=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} vs ${b}`)

test('Driver gaze follows slip without changing the car or carrying motion between seats',()=>{
  const car=Object.freeze({v:42,slip:.63,pitch:.052,roll:.081,nitro:.5})
  const left=new DriverHead(),right=new DriverHead()
  left.update(car,1/60,true,false,null,'left')
  right.update(car,1/60,true,false,null,'right')
  assert.ok(left.offset<0&&right.offset>0)
  assert.ok(left.yaw<0&&left.yaw>-car.slip&&left.fov>61)
  left.update(car,1/60,false,true,null,'center')
  close(left.yaw,0);close(left.offset,0);close(left.fov,61)
  assert.ok(right.yaw<0)
  left.update(car,1/60,false,true,{yaw:.42,pitch:.2},'center')
  assert.ok(left.yaw>0&&left.tilt>0)
})

test('Emerald shows Vesper at 9250 rpm with a full 45-segment tachometer',t=>{
  const noop=()=>{}
  const ctx={save:noop,restore:noop,translate:noop,scale:noop,transform:noop,
    createLinearGradient:noop,clip:noop,setLineDash:noop}
  const panel={getContext:()=>ctx}
  globalThis.document={createElement:()=>panel}
  globalThis.Path2D=class {}
  t.after(()=>{delete globalThis.document;delete globalThis.Path2D})
  const display=createEmerald({gradient:noop,vertical:noop,radial:noop,shape:noop,
    arc:noop,box:noop,text:noop,grain:noop})
  display.bake(ctx,ctx,450,300,2)
  const digits=[]
  let bars
  const screen={drawImage(image,sx,sy,width,height,x,y){
    if (y===-94) digits.unshift(sx/(40*2))
    if (y===-153) bars=(width/2-4)/8
  }}
  display.draw(screen,233,9250,5,0)
  assert.deepEqual(digits,[9,2,5,0])
  assert.equal(bars,45)
})

test('steering inertia has the same response over 100 ms at 30, 60, 90 and 120 Hz',()=>{
  const player=Object.freeze({s:0,steer:.8,slip:0})
  function drive(fps) {
    const rack=new SteeringPose()
    for (let frame=1;frame<=fps/10;frame++) {
      rack.update(player,1/fps,false,false,frame/fps)
      assert(rack.angle>0&&rack.angle<.48*player.steer)
    }
    return rack
  }
  const expected=drive(120)
  for (const fps of [30,60,90]) {
    const rack=drive(fps)
    close(rack.angle,expected.angle)
    close(rack.rate,expected.rate)
  }
  assert(expected.angle>.8*.48*player.steer)
})

test('camera changes share one rack, holding in pause and reversing through a slide without modifying physics',()=>{
  const rack=new SteeringPose()
  const p={s:20,steer:.3,slip:.3,dynamics:{wheelAngle:.17,frontWheel:22,rearWheel:0}}
  rack.update(p,0,true,false,1,.34)
  assert.equal(rack.angle,.17)
  p.steer=-.45
  p.dynamics.wheelAngle=-.26
  const state=structuredClone(p)
  rack.update(p,1/60,false,false,1+1/60,.34)
  assert(rack.angle>0&&rack.rate<0)
  const {angle,rate,frontSpin,rearSpin}=rack
  assert.notEqual(frontSpin,rearSpin)
  rack.update(p,0,false,false,rack.time,.34)
  assert.equal(rack.angle,angle)
  assert.equal(rack.rate,rate)
  for (let i=0;i<16;i++) rack.update(p,1/60,false,false,rack.time+1/60,.34)
  assert(rack.angle<-.26)
  for (const emerald of [true,false]) {
    assert(columnAngle(rack.angle,emerald)<0)
    close(columnAngle(-rack.angle,emerald),-columnAngle(rack.angle,emerald))
  }
  assert.deepEqual(p,state)
  rack.update(p,1/60,false,true,rack.time+1/60,.34)
  assert.equal(rack.angle,p.dynamics.wheelAngle)
  assert.equal(rack.rate,0)
  rack.update({s:500,steer:0},0,true,false,8)
  assert.equal(rack.angle,0)
  assert.equal(rack.frontSpin,rack.rearSpin)
})

test('all five body styles turn their front wheels around one centre while rear wheelspin remains independent',()=>{
  for (let variant=0;variant<5;variant++) {
    const car=makeCar(0xff3527,'hero',variant)
    const rims=car.userData.wheels
    const batch=car.children.find(o=>o.isInstancedMesh)
    assert.equal(batch.count,4)
    assert.equal(rims.length,4)
    for (const angle of [-.51,.51]) {
      car.userData.drive(angle,1.3,0,.07,.02,.4)
      for (const rim of rims) {
        const matrix=rim.matrix.clone()
        batch.getMatrixAt(rims.indexOf(rim),matrix)
        assert.deepEqual(new Float32Array(matrix.elements),new Float32Array(rim.matrix.elements))
        const {x,z}=rim.position
        const {x:spin,y:steering}=rim.rotation
        if (z>0) {
          close(spin,-.4)
          assert.equal(steering,0)
          continue
        }
        close(spin,-1.3)
        assert(steering*angle<0)
        const centre=x-2.76/Math.tan(steering)
        close(centre,2.76/Math.tan(angle))
        assert.equal(Math.abs(steering)>Math.abs(angle),x*angle>0)
      }
    }
  }
})
