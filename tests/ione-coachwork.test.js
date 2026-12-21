import test from 'node:test'
import assert from 'node:assert/strict'
import {Color,Raycaster} from 'three'
import {makeCar} from '../src/cars.js'
import {models} from '../src/garage.js'

test('stock Ione exposes both side ducts, both louvre banks and recessed functional exhausts',()=>{
  const slot=models.findIndex(([name])=>name==='Ione')
  assert.equal(slot,6)
  const car=makeCar(0x5639ad,'hero',slot)
  try{
    car.updateMatrixWorld(true)
    const body=car.children[0].children[0],g=body.geometry,finish=g.attributes.finish
    const ray=new Raycaster(),colour=new Color()
    function sample(origin,direction){
      ray.ray.origin.set(...origin);ray.ray.direction.set(...direction)
      const hit=ray.intersectObject(body,false)[0]
      assert.ok(hit,'expected a physical surface on the mounted body')
      const i=hit.face.a
      return {point:hit.point,coat:finish.getW(i)<0?'paint':
        colour.setRGB(finish.getX(i),finish.getY(i),finish.getZ(i)).getHex()}
    }
    for(const [x,y,z] of car.userData.exhaust){
      const s=Math.sign(x),side=h=>sample([s*3,h,.63],[-s,0,0])
      const well=side(.42)
      assert.equal(well.coat,0x0b0517)
      for(const h of [.395,.49]){
        const blade=side(h)
        assert.equal(blade.coat,0x899aa7)
        assert.ok(Math.abs(blade.point.x)-Math.abs(well.point.x)>.04)
      }
      assert.equal(side(.65).coat,'paint','leave the stock door paint showing')
      for(let i=0;i<6;i++){
        const start=1.332+i*.128,above=d=>sample([s*.28,2,start+d],[0,-1,0])
        const blade=above(.043),gap=above(.091)
        assert.equal(blade.coat,'paint')
        assert.equal(gap.coat,0x130e26)
        assert.ok(blade.point.y-gap.point.y>.02,'louvers cannot be buried under the deck')
      }
      const bore=sample([x,y,3],[0,0,-1]),rim=sample([x+s*.119,y,3],[0,0,-1])
      assert.equal(bore.coat,0x0b0517)
      assert.equal(rim.coat,0x899aa7)
      assert.ok(rim.point.z<z && z-rim.point.z<.008,'the exhaust effect starts just beyond the lip')
      assert.ok(rim.point.z-bore.point.z>.04,'not a black rectangle painted onto a bumper')
    }
    assert.equal(g.groups.length,0)
    assert.ok(g.index.count/3<=4050,'stay within the single-body detail budget')
  }finally{car.userData.release()}
})
