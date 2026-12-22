import test from 'node:test'
import assert from 'node:assert/strict'
import {makeCar} from '../src/cars.js'

// Cover the entire steering sweep and rotating tread, rather than only testing
// a few poses at rest. In this rig body heave is vertical and the flares move
// the hubs laterally: neither changes this longitudinal separation.
test('ZXC aftermarket chin returns stay clear of both steered tyres through suspension travel',()=>{
  const car=makeCar(0xc5c8cb,'hero',31,{closeCarDetail:true},true)
  try{
    const body=car.children[0].children[0]
    const stockCount=body.geometry.attributes.position.count
    const wheels=car.children.find(o=>o.isInstancedMesh)
    const p=wheels.geometry.attributes.position,hub=car.userData.wheels[0]
    let radius=0
    for(let i=0;i<p.count;i++){
      radius=Math.max(radius,Math.hypot(p.getX(i)*hub.scale.x,p.getY(i),p.getZ(i)))
    }
    const frontmost=hub.position.z-radius
    // Rotation about the suspension pivot: after roll, y' = x sin(r)+y cos(r).
    // For z < 0 this bounds the aftmost possible point for either pitch sign,
    // continuously even between samples (±11.5° pitch, ±12.6° body roll).
    const pitch=.20,roll=.22
    for(const chin of [1,2,3]){
      car.userData.customize(0xc5c8cb,false,0xffffff,'',chin)
      const pos=body.geometry.attributes.position
      assert(pos.count>stockCount)
      let aft=-Infinity
      for(let i=stockCount;i<pos.count;i++){
        const x=pos.getX(i),y=pos.getY(i)+body.position.y,z=pos.getZ(i)
        assert(z<0)
        aft=Math.max(aft,z*Math.cos(pitch)+
          (Math.abs(y)+Math.abs(x)*Math.sin(roll))*Math.sin(pitch))
      }
      assert(frontmost-aft>.005,'chin '+chin+' overlaps the turning wheel envelope')
    }
  }finally{car.userData.release()}
})
