import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {makeCar} from '../src/cars.js'

function probe(check){
  const car=makeCar(0xc2cbd8,'hero',31,{},true),ray=new Raycaster()
  try{
    car.updateMatrixWorld(true)
    const body=car.children[0].children[0]
    check((pos,dir,recursive=true)=>{
      ray.set(new Vector3(...pos),new Vector3(...dir))
      const h=ray.intersectObject(body,recursive)[0]
      assert(h,'outside ray must meet the car')
      const g=h.object.geometry.attributes,idx=h.face.a
      return {p:h.point,window:g.glazing?.getX(idx)===1,lens:g.glazing?.getX(idx)===2,finish:g.finish?.getW(idx),
        rgb:g.finish&&[g.finish.getX(idx),g.finish.getY(idx),g.finish.getZ(idx)]}
    })
  }finally{car.userData.release()}
}

test('the quarter glass turns forward to the sill behind the B pillar, on both flanks',()=>probe(hit=>{
  for(const s of [-1,1]){
    const side=(y,z)=>hit([2*s,y,z],[-s,0,0])
    // At one z, step vertically through the return, glass, then C post.
    assert.equal(side(.925,1.30).window,false,'short lower return')
    const glass=side(.945,1.30)
    assert(glass.window&&glass.p.x*s>.80,'hook opens onto the near pane')
    assert(side(.985,1.30).finish<0,'upper C pillar gives the quarter its rake')
    assert(side(.945,1.20).window,'glass continues forward along the sill')

  }
}))

test('paired refuelling caps project from the right rear shoulder only',()=>probe(hit=>{
  for(const z of [1.905,2.011]){
    const side=(s,y)=>hit([s*2,y,z],[-s,0,0])
    const lower=side(1,.805),edge=side(1,.791),blank=side(-1,.805)
    assert.equal(lower.finish,0,'cap has an inset charcoal centre')
    assert(edge.finish>.4&&edge.finish<.5,'metal fitting frames each cap')
    assert.notEqual(blank.finish,lower.finish)
    assert(lower.p.x-Math.abs(blank.p.x)>.008,'geometry, not mirrored decals')
  }
}))

test('touring pull stands proud of its finger scallop and each projector has a dark optic',()=>probe(hit=>{
  for(const s of [-1,1]){
    const surround=hit([2*s,.766,.40],[-s,0,0]),pull=hit([2*s,.780,.40],[-s,0,0])
    assert(s*(pull.p.x-surround.p.x)>.014)
    assert(surround.finish>0&&surround.finish<.2&&pull.finish>.3)
    for(const x of [.476,.666]){
      const cover=hit([x*s,.635,-3],[0,0,1]),glass=hit([x*s,.635,-3],[0,0,1],false)
      assert(cover.lens&&glass.p.z-cover.p.z>.015,'common clear moulded cover stands over the recessed bowl')
      assert(glass.finish>.25&&glass.finish<.4&&Math.max(...glass.rgb)<.16,
        'both bowls hold an unlit neutral projector rather than a white disc')
    }
  }
}))

test('the roof crown and rear glass flow into an aft deck rather than ending over the centre of the car',()=>probe(hit=>{
  const crown=hit([0,3,.59],[0,-1,0])
  assert(crown.p.y>1.24&&crown.p.y<1.29)
  const back=hit([0,1.00,1.75],[0,0,-1])
  assert(back.window&&back.p.z>1.43,'the near backlight reaches the parcel shelf over the rear axle')
  const near=hit([0,1.1,1.75],[0,0,-1])
  assert(near.window&&near.p.z>1.18&&near.p.z<back.p.z-.14,'a steep continuous rear screen')
}))
