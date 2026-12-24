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

test('touring bumper has two recessed lower grilles and tall outboard brake-air meshes',()=>body(hit=>{
  const grate=({finish})=>finish>=0&&finish<.15
  for(const s of [-1,1]){
    // Cooling outlets are separate from the centre valance and the actual
    // side-mounted exhausts. Probe the floor, rolled lower rim and upper rim.
    for(const x of [.55,.66,.77]){
      const slot=hit(s*x,.225),heel=hit(s*x,.196),lip=hit(s*x,.271)
      assert(grate(slot),'horizontal race grille has a dark mesh floor')
      assert.equal(heel.finish,6);assert.equal(lip.finish,6)
      assert(heel.z-slot.z>.027&&lip.z-slot.z>.019,'both sides of the grille are physically recessed')
    }
    for(const x of [.93,.95,.97])for(const y of [.245,.33])
      assert(grate(hit(s*x,y)),'outer vertical opening spans the widebody corner')
    assert.equal(hit(s*.32,.234).finish,6,'center remains solid with no rear tailpipes')
  }
}))

test('upright E46 lens has a tapered upper clear chamber, and the wide quarter extends beyond it',()=>body((hit,side)=>{
  for(const s of [-1,1]){
    const upper=hit(s*.75,.85),red=hit(s*.75,.62),taper=hit(s*.93,.79)
    assert(upper.finish>0&&upper.finish<1,'tall pale chamber extends beyond a narrow modern light stripe')
    assert.equal(red.finish,2,'wide red base')
    assert.equal(taper.finish,6,'upper chamber slopes inward and leaves room for the wide fender')
    assert.equal(hit(s*.93,.70).finish,2,'lower red lens is wider than its upper clear chamber')
    assert(hit(s*1.06,.517).z>2.12,'the wide bumper return extends beyond the lamp body')
    assert.equal(side(s,.706,2.104).finish,2,'red optical cover wraps across the real shoulder')
    const cap=side(s,.706,2.060)
    assert.notEqual(cap.finish,2,'wrapped lens closes without a projecting red spear')
  }
}))
