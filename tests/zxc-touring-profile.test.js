import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {makeCar} from '../src/cars.js'

function probe(check){
  const car=makeCar(0xc2cbd8,'hero',31,{},true),ray=new Raycaster()
  try{
    car.updateMatrixWorld(true)
    const body=car.children[0].children[0]
    check((pos,dir)=>{
      ray.set(new Vector3(...pos),new Vector3(...dir))
      const h=ray.intersectObject(body,true)[0]
      assert(h,'outside ray must meet the car')
      const g=h.object.geometry.attributes,idx=h.face.a
      return {p:h.point,window:g.glazing?.getX(idx)===1,finish:g.finish?.getW(idx),
        rgb:g.finish&&[g.finish.getX(idx),g.finish.getY(idx),g.finish.getZ(idx)]}
    })
  }finally{car.userData.release()}
}

test('the quarter glass turns forward to the sill behind the B pillar, on both flanks',()=>probe(hit=>{
  for(const s of [-1,1]){
    const side=(y,z)=>hit([2*s,y,z],[-s,0,0])
    // At one z, step vertically through the return, glass, then C post.
    assert.equal(side(.968,1.115).window,false,'short lower return')
    const glass=side(.993,1.115)
    assert(glass.window&&glass.p.x*s>.8,'hook opens onto the near pane')
    assert(side(1.05,1.115).finish<0,'upper C pillar gives the quarter its rake')
    assert(side(.968,1.055).window,'glass continues forward along the sill')
  }
}))

test('paired refuelling caps project from the right rear shoulder only',()=>probe(hit=>{
  for(const z of [1.907,2.028]){
    const side=(s,y)=>hit([s*2,y,z],[-s,0,0])
    const lower=side(1,.814),edge=side(1,.799),blank=side(-1,.814)
    assert.equal(lower.finish,0,'cap has an inset charcoal centre')
    assert(edge.finish>.4&&edge.finish<.5,'metal fitting frames each cap')
    assert.notEqual(blank.finish,lower.finish)
    assert(lower.p.x-Math.abs(blank.p.x)>.008,'geometry, not mirrored decals')
  }
}))

test('touring pull stands proud of its finger scallop and each projector has a dark optic',()=>probe(hit=>{
  for(const s of [-1,1]){
    const surround=hit([2*s,.843,.277],[-s,0,0]),pull=hit([2*s,.861,.277],[-s,0,0])
    assert(s*(pull.p.x-surround.p.x)>.014)
    assert(surround.finish>0&&surround.finish<.2&&pull.finish>.3)
    for(const x of [.463,.663]){
      const glass=hit([x*s,.692,-3],[0,0,1])
      assert(glass.finish>.25&&glass.finish<.4&&Math.max(...glass.rgb)<.16,
        'both bowls hold an unlit neutral projector rather than a white disc')
    }
  }
}))
