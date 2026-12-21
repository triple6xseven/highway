import test from 'node:test'
import assert from 'node:assert/strict'
import {Color,Raycaster,Vector3} from 'three'
import {makeCar} from '../src/cars.js'
import {models} from '../src/garage.js'

test('Emberjack injector has three open bores with tilted brass butterflies and deck-mounted saddle straps',()=>{
  const id=models.findIndex(x=>x[0]==='Emberjack')
  assert.equal(id,30)
  const car=makeCar(0x222033,'hero',id,{},true)
  try {
    car.updateMatrixWorld(true)
    const body=car.children[0].children[0],g=body.geometry,f=g.getAttribute('finish')
    const ray=new Raycaster(),colour=new Color()
    function probe(x,y,z,dx,dy,dz){
      ray.set(new Vector3(x,y,z),new Vector3(dx,dy,dz))
      const [hit]=ray.intersectObject(body,false)
      assert.ok(hit,'factory metal must be in the actual body, not a render-only prop')
      const a=hit.face.a
      return {point:hit.point,rgb:colour.setRGB(f.getX(a),f.getY(a),f.getZ(a)).getHex(),tag:f.getW(a)}
    }
    for(const x of [-.17,0,.17]){
      const high=probe(x+.022,1.235,-1.85,0,0,1),low=probe(x,1.214,-1.85,0,0,1)
      const behind=probe(x,1.272,-1.85,0,0,1)
      assert.equal(high.rgb,0xffbf57);assert.equal(low.rgb,high.rgb)
      assert.equal(behind.rgb,0x0b0517)
      assert.ok(high.point.z-low.point.z>.02,'tilted metal instead of a round sticker')
      assert.ok(behind.point.z-high.point.z>.045,'open throat behind the blade')
    }
    for(const s of [-1,1]){
      const strap=probe(s*.444,1.1,1.58,0,-1,0),deck=probe(s*.394,1.1,1.58,0,-1,0)
      assert.equal(strap.rgb,0x743c26);assert.ok(deck.tag<0)
      assert.ok(strap.point.y>deck.point.y&&strap.point.y<deck.point.y+.012)
    }
    assert.equal(g.groups.length,0)
    assert.ok(g.index.count/3<=4400 && g.getAttribute('position').count<=5520)
    assert.deepEqual(car.userData.exhaust,[[-.69,.211,2.292],[.69,.211,2.292]])
  }finally{car.userData.release()}
})
