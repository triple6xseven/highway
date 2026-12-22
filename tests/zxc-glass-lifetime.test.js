import test from 'node:test'
import assert from 'node:assert/strict'
import {makeCar} from '../src/cars.js'
import {echoPaint} from '../src/leader-car.js'
import {fitPart} from '../src/body-kit.js'
const optics=car=>car.children[0].children[0].children[0]
const meshes=car=>{let count=0;car.traverse(o=>{if(o.isMesh)count++});return count}

test('ZXC glazing shares its existing optical draw and immutable geometry, released only with the last car',()=>{
  const a=makeCar(0xc2cbd8,'hero',31,{},true),b=makeCar(0x962939,'hero',31,{closeCarDetail:true},true),other=makeCar(0xffffff,'hero',28,{},true)
  const g=optics(a).geometry,m=optics(a).material,second=optics(b)
  let released=0,matReleased=0,secondMatReleased=0
  g.addEventListener('dispose',()=>released++)
  m.addEventListener('dispose',()=>matReleased++)
  second.material.addEventListener('dispose',()=>secondMatReleased++)
  try{
    assert.equal(meshes(a),meshes(other),'One existing optical submission, no extra glass draw')
    assert.equal(g,second.geometry,'Garage, peer or local instances reuse immutable pane and lamp geometry')
    assert.notEqual(m,second.material,'Braking, finish and ghost fade belong to the individual car')
    const glaze=g.getAttribute('glazing');assert(glaze&&glaze.count===g.getAttribute('position').count)
    let panes=0,lamps=0
    for(let i=0;i<glaze.count;i++){if(glaze.getX(i)===1)panes++;else if(glaze.getX(i)===0)lamps++}
    assert(panes>0&&lamps>0,'Both real window triangles and the original glow are present')
    for(const kit of [fitPart(0,4,1),255,0xcff,0]){
      a.userData.customize(0x945dbf,true,0xffdb4d,'ZXC',kit)
      assert.equal(optics(a).geometry,g)
      assert.equal(optics(a).material,m)
      assert.equal(meshes(a),meshes(other))
    }
    echoPaint(a,true,false)
    assert(optics(a).visible,'Replay must not turn a closed cabin back into an empty window hole')
    echoPaint(a,false,false)
    assert(optics(a).visible)
    echoPaint(other,true,false)
    assert.equal(optics(other).visible,false,'Retain ordinary replay lamp policy for other cars')
    a.userData.release();assert.equal(matReleased,1)
    assert.equal(released,0,'A local teardown cannot dispose the connected peer’s shared glass')
    assert.equal(secondMatReleased,0)
    b.userData.coverage.set(0,.35);b.userData.drive(.2,1,.8,0,0,3)
    assert.equal(second.geometry,g)
    b.userData.release();assert.equal(secondMatReleased,1);assert.equal(released,1)
    const again=makeCar(0xc2cbd8,'hero',31)
    try{assert.notEqual(optics(again).geometry,g,'A later model receives a valid fresh resource')}finally{again.userData.release()}
  }finally{a.userData.release?.();b.userData.release?.();other.userData.release?.()}
})
