import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4} from 'three'
import {makeCar} from '../src/cars.js'
import {chassisPose} from '../src/tumble-presentation.js'
import {profiles} from '../src/physics/profiles.js'

// Exhaustive vertex scan as independent oracle; never executed by the game.
function clearance(car,x,y,z,gx,gz){
  car.updateMatrixWorld(true)
  const shape=car.children[0].children[0],tyres=car.children[2],m=new Matrix4()
  let min=Infinity
  function scan(geometry,transform){
    const pos=geometry.attributes.position.array,e=transform.elements
    const A=j=>e[j+1]-gx*e[j]-gz*e[j+2]
    const X=A(0),Y=A(4),Z=A(8),d=A(12)-y+gx*x+gz*z
    for(let i=0;i<pos.length;i+=3)min=Math.min(min,d+X*pos[i]+Y*pos[i+1]+Z*pos[i+2])
  }
  scan(shape.geometry,shape.matrixWorld)
  for(let i=0;i<tyres.count;i++){
    tyres.getMatrixAt(i,m);m.premultiply(tyres.matrixWorld);scan(tyres.geometry,m)
  }
  return min
}

test('equipped stock and modified cars settle on a real shell or tyre after both axes invert, even across a graded bank',t=>{
  const x=17.2,y=5.1,z=-11,slopes=[[-.10,.18],[.16,-.21],[0,0]]
  let max=0,min=Infinity,cases=0
  for(const id of [0,19,28,31]){
    const car=makeCar(0xbed123,'hero',id),p={tumblePitch:0}
    try{
      for(const kit of [0,0xcff]){
        car.userData.customize(0xbed123,false,0xffffff,'',kit)
        for(const [gx,gz] of slopes)for(const yaw of [-1.23,.71]){
          for(const [roll,end] of [[Math.PI,Math.PI],[-3.04,3.01],[2.98,-3.08],[-2.8,-2.87],[-1.2,2.1]]){
            car.children[0].position.y=.347-.07
            car.userData.drive(.54,1.3,1,.031,-.032,2)
            chassisPose(car,p,x,y,z,.12,yaw,.03,0,0,profiles[id].cgHeight,roll,end,gx,gz)
            const gap=clearance(car,x,y,z,gx,gz)
            min=Math.min(min,gap);max=Math.max(max,gap);cases++
            assert(gap>=-.001&&gap<.017,JSON.stringify({id,kit,roll,end,yaw,gx,gz,gap}))
          }
        }
      }
    }finally{car.userData.release()}
  }
  assert.equal(cases,240)
  t.diagnostic(`actual equipped mesh/tyre clearance over ${cases} orientations: ${(min*1000).toFixed(2)}…${(max*1000).toFixed(2)} mm`)
})
