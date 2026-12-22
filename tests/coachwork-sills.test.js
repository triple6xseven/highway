import test from 'node:test'
import assert from 'node:assert/strict'
import {DoubleSide,Raycaster,Vector3} from 'three'
import {makeCar} from '../src/cars.js'
import {fitPart} from '../src/body-kit.js'
import {sillNames} from '../src/coachwork-sills.js'

test('33 fitted coachwork sills are distinct 3D meshes, finitely bounded between the wheels',()=>{
  const keys=new Set()
  assert.equal(new Set(sillNames).size,33)
  for(let id=0;id<33;id++){
    const car=makeCar(0xb8674a,'hero',id,{closeCarDetail:true},true),mesh=car.children[0].children[0],base=mesh.geometry
    try{
      car.userData.customize(0xb8674a,false,0xffffff,'',fitPart(0,1,4))
      const fitted=mesh.geometry,pos=fitted.attributes.position
      assert.ok(fitted.index.count>base.index.count&&(fitted.index.count-base.index.count)/3<=550)
      // Independent of the donor's measured width, the cross sections and
      // station cuts themselves distinguish each pair of designs.
      const canon=[]
      for(let i=base.attributes.position.count;i<pos.count;i++){
        const [x,y,z]=[pos.getX(i),pos.getY(i),pos.getZ(i)]
        assert.ok(Number.isFinite(x+y+z)&&Math.abs(x)<1.33&&y>=.099&&y<.56&&Math.abs(z)<.945,'envelope '+id)
        canon.push(Math.round((Math.abs(x)-base.userData.sills.waist)*1e5),Math.round(y*1e5),Math.round(z*1e5))
      }
      keys.add(canon.join(','))
    }finally{car.userData.release()}
  }
  assert.equal(keys.size,33)
})

test('custom ZXC scuff rail clears every mouth ray of both side exits',()=>{
  const car=makeCar(0xffffff,'hero',31,{},true),mesh=car.children[0].children[0],ray=new Raycaster()
  try{
    mesh.material.side=DoubleSide
    function sample(kit){
      car.userData.customize(0xffffff,false,0xffffff,'',kit)
      car.updateMatrixWorld(true)
      const hits=[]
      for(const [,y,z] of car.userData.exhaust)for(const r of [0,.025,.048])for(let i=0;i<8;i++){
        const a=i*Math.PI/4
        ray.set(new Vector3(2,y+r*Math.cos(a),z+r*Math.sin(a)),new Vector3(-1,0,0))
        const h=ray.intersectObject(mesh,false)[0]
        hits.push(h.point.x,mesh.geometry.attributes.finish.getW(h.face.a))
      }
      return hits
    }
    assert.deepEqual(sample(fitPart(0,1,4)),sample(0))
  }finally{car.userData.release()}
})

test('Emberjack running-board bar leaves its exposed chrome header and side pipe clear',()=>{
  const car=makeCar(0xff9a55,'hero',30,{},true),mesh=car.children[0].children[0],ray=new Raycaster()
  try{
    mesh.material.side=DoubleSide
    const sample=kit=>{
      car.userData.customize(0xff9a55,false,0xffffff,'',kit)
      car.updateMatrixWorld(true)
      const hits=[]
      for(const s of [-1,1])for(const [z,y] of [[-.49,.27],[-.36,.255],[-.115,.226],[.19,.216],[.357,.214],[.70,.214]])
        for(const dy of [-.035,0,.035]){
          ray.set(new Vector3(2*s,y+dy,z),new Vector3(-s,0,0))
          const h=ray.intersectObject(mesh,false)[0]
          hits.push(h.point.x,mesh.geometry.attributes.finish.getW(h.face.a))
        }
      return hits
    }
    const before=sample(0),after=sample(fitPart(0,1,4))
    let visible=0
    for(let i=0;i<before.length;i+=2){
      if(Math.abs(before[i])>.81)continue // the factory board already hides this pipe sample
      visible++
      assert.equal(after[i],before[i]);assert.equal(after[i+1],before[i+1])
    }
    assert.ok(visible>=29)
  }finally{car.userData.release()}
})
