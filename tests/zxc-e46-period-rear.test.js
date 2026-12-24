import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Raycaster} from 'three'
import {makeCar} from '../src/cars.js'

// Probe the actual garage mesh with its stock paint, not the modelling script.
function body(fn){
  const car=makeCar(0xc2cbd8,'hero',31,{},true)
  try {
    car.updateMatrixWorld(true)
    const mesh=car.children[0].children[0],ray=new Raycaster()
    function probe(from,dir){
      ray.set(new Vector3(...from),new Vector3(...dir))
      const h=ray.intersectObject(mesh,false)[0]
      assert(h)
      return {z:h.point.z,x:h.point.x,finish:mesh.geometry.getAttribute('finish').getW(h.face.a)}
    }
    fn((x,y)=>probe([x,y,3],[0,0,-1]),(sign,y,z)=>probe([sign*2,y,z],[-sign,0,0]))
  }finally{car.userData.release()}
}

test('E46 plate grip is a projecting body-coloured pressing with a finger return underneath',()=>body(hit=>{
  for(const s of [-1,1]){
    const front=hit(s*.23,.835),under=hit(s*.23,.810),outside=hit(s*.407,.835)
    assert(front.finish<0&&outside.finish<0,'factory grip is part of the coloured trunk skin')
    assert(front.z-outside.z>.012,'raised handle ends before the lamp and rounds into the trunk skin')
    assert(front.z-under.z>.009,'finger return is recessed, not a painted line on the boot')
  }
}))

test('E46 outer brake optic has two formed incandescent reflector centres inside each shared red lens',()=>body(hit=>{
  for(const s of [-1,1]){
    const l=hit(s*.705,.701),valley=hit(s*.769,.701),r=hit(s*.830,.701)
    assert.equal(l.finish,2);assert.equal(r.finish,2);assert.equal(valley.finish,2)
    // Compensate for the wrap of the whole cluster relative to the camera:
    // a flat red stripe, no matter its slope, has no relief here.
    assert((l.z+r.z)/2-valley.z>.004,'two separate bowls read under the single red cover')
  }
}))

test('bumper impact moulding wraps around the quarter at belt height, with a tucked heel',()=>body((_,side)=>{
  for(const sign of [-1,1])for(const z of [1.86,1.90,1.95]){
    const width=y=>Math.abs(side(sign,y,z).x),rail=width(.516)
    assert(rail-width(.57)>.009&&rail-width(.431)>.009,'raised impact strip stays level all the way to the wheel arch')
    assert(rail-width(.18)>.020,'lower bumper rolls inboard below the strip')
  }
}))
