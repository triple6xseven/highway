import test from 'node:test'
import assert from 'node:assert/strict'
import {DoubleSide,Raycaster,Vector3} from 'three'
import {makeCar} from '../src/cars.js'
import {fitPart} from '../src/body-kit.js'

test('all ZXC side skirt options leave both real side outlets as visible as stock',()=>{
  const car=makeCar(0xc5c8cb,'hero',31,{closeCarDetail:true},true),ray=new Raycaster()
  try{
    car.userData.drive()
    const sample=kit=>{
      car.userData.customize(0xc5c8cb,false,0xffffff,'ZXC',kit);car.updateMatrixWorld(true)
      const mesh=car.children[0].children[0]
      mesh.material.side=DoubleSide
      return car.userData.exhaust.flatMap(([,y,z])=>[0,.025,.048].flatMap(radius=>
        Array.from({length:8},(_,i)=>{
          const a=i*Math.PI/4
          ray.set(new Vector3(2,y+radius*Math.cos(a),z+radius*Math.sin(a)),new Vector3(-1,0,0))
          const hit=ray.intersectObject(mesh,false)[0]
          return [hit.point.x,mesh.geometry.attributes.finish.getW(hit.face.a)]
        })))
    }
    const stock=sample(0)
    for(let skirt=1;skirt<=3;skirt++)assert.deepEqual(sample(fitPart(0,1,skirt)),stock,'skirt '+skirt)
  }finally{car.userData.release()}
})
