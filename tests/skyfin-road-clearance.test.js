import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {makeCar} from '../src/cars.js'
import {mountainDepth,mountainSpan,stockRackLift} from '../src/mountain-camera.js'

test('each Skyfin wheel face clears the body and has an opaque liner behind it',()=>{
  const car=makeCar(0xffffff,'hero',28,{},true)
  try {
    car.updateMatrixWorld(true)
    const body=car.children[0].children[0]
    const wheels=car.children.find(child=>child.isInstancedMesh)
    for(const hub of car.userData.wheels){
      const {x,y,z}=hub.position, s=Math.sign(x)
      for(const [dy,dz] of [[0,0],[.12,0],[-.12,0],[0,.12],[0,-.12]]){
        const ray=new Raycaster(new Vector3(3*s,y+dy,z+dz),new Vector3(-s,0,0))
        const rim=ray.intersectObject(wheels,false)[0]
        const liner=ray.intersectObject(body,false)[0]
        assert.ok(rim&&liner,'must hit both a real tyre and a recess, not open sky')
        assert.ok(liner.point.x*s>0 && liner.distance-rim.distance>.12,'the inner liner must sit behind the near wheel')
      }
    }
  }finally{car.userData.release()}
})

test('stock Skyfin rack leaves road sightlines open in wide and tall chase views',()=>{
  const car=makeCar(0xffffff,'hero',28)
  try {
    car.updateMatrixWorld(true)
    const body=car.children[0].children[0],high=car.userData.tallWing
    const verts=body.geometry.getAttribute('position'),point=new Vector3()
    assert.equal(high,true)
    for(const aspect of [844/390,390/844])for(const close of [false,true]){
      const portrait=aspect<.94,span=mountainSpan(aspect)
      const depth=mountainDepth(close,portrait,high,false,1,0,0)
      // Level road with no yaw, boost or suspension offsets. Include both
      // ridge camera heights and the city’s full-length, unobstructed boom.
      const boom=(portrait?7.53:6.14)*(close?.84:1)+(portrait?.83:1.54),cityEye=portrait?3.72:3.58
      const eyes=[[depth,Math.min(3.84,2.35*span)+.98],
        [depth,Math.min(3.84,2.74*span)+.98],
        [boom,cityEye], [boom-.16,cityEye-.52]]
      for(const [z,y] of eyes){
        const eye=new Vector3(0,y+stockRackLift(z,y),z)
        // Continuous bars can miss all four discrete samples but occlude a
        // target between them. The 15m ray plane must clear every triangle
        // vertex. All points farther ahead then pass above the car as well.
        for(let i=0;i<verts.count;i++){
          point.fromBufferAttribute(verts,i).applyMatrix4(body.matrixWorld)
          assert.ok(eye.y*(15+point.z)/(15+z)>point.y+.07,'wing crosses the 15m road visibility plane')
        }
        for(const ahead of [15,25,40,65])for(const lane of [-1.25,0,1.25]){
          const direction=new Vector3(lane,0,-ahead).sub(eye).normalize()
          assert.equal(new Raycaster(eye,direction).intersectObject(body,false).length,0,
            'rack blocks '+ahead+'m road target from '+eye.toArray())
        }
      }
    }
  }finally{car.userData.release()}
})
