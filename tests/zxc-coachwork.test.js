import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {makeCar} from '../src/cars.js'

test('ZXC has a real slotted wing and distinct stepped brake optics in its existing body mesh',()=>{
  const car=makeCar(0x888888,'hero',31,{closeCarDetail:true},true)
  try{
    car.userData.drive()
    car.updateMatrixWorld(true)
    const mesh=car.children[0].children[0]
    const cast=(pt,dir)=>new Raycaster(new Vector3(...pt),new Vector3(...dir)).intersectObject(mesh,false)[0]
    for(const s of [-1,1]){
      const open=cast([s*2,1.278,1.970],[-s,0,0])
      assert(open&&Math.abs(open.point.x)<.70,'the sideplate slot is genuinely open')
      const solid=cast([s*2,1.395,1.970],[-s,0,0])
      assert(solid&&Math.abs(solid.point.x)>1.07,'the top section of the sideplate is solid')
      for(const [x,y] of [[.421,.756],[.619,.692],[.81,.739]]){
        const lens=cast([s*x,y,2.7],[0,0,-1])
        assert(lens&&mesh.geometry.attributes.finish.getW(lens.face.a)===2,'stepped lenses use the existing brake circuit')
      }
    }
    assert(mesh.geometry.index.count/3<=5142,'new detail does not increase the old ZXC body budget')
  }finally{car.userData.release()}
})
