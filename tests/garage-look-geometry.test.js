import test from 'node:test'
import assert from 'node:assert/strict'
import {makeCar} from '../src/cars.js'
import {signatureKit} from '../src/body-kit-code.js'
import {ramanchikId} from '../src/collection.js'

// Browsing uses the existing hero, not a second preview car. Exercise its
// actual geometry replacement and disposal events without running a GPU or
// relying on a tab's save file as evidence of what the player can see.
test('try-on replaces only the fitted body: no growing mesh, material or geometry set',()=>{
  const fitted=0xb39,signature=signatureKit()
  for(let id=0;id<=ramanchikId;id++){
    const car=makeCar(0x129dc4,'hero',id),body=car.children[0].children[0]
    const stock=body.geometry,material=body.material,meshes=[]
    car.traverse(o=>{if(o.isMesh)meshes.push(o)})
    const u=material.uniforms,live=new Set()
    let stockDisposals=0,released=0,created=0,mapDisposals=0
    stock.addEventListener('dispose',()=>stockDisposals++)
    // The paint editor can lend the hero a live vinyl canvas. It must not
    // be detached or replaced when just its bodywork changes.
    const ink={getContext(){}}
    function paint(kit){
      const previous=body.geometry,oldKit=car.userData.kit
      car.userData.customize(0x129dc4,true,0xd3c58a,'LOOK 1',kit,ink)
      assert.equal(car.userData.kit,kit)
      const g=body.geometry
      if(oldKit===kit)assert.equal(g,previous,'repeating the effective kit rebuilt the body')
      if(g!==stock&&g!==previous){
        created++;live.add(g)
        g.addEventListener('dispose',()=>{assert(live.delete(g),'duplicate disposal');released++})
      }
      assert.equal(live.size,kit?1:0,'superseded geometry survived the swap')
      assert.equal(stockDisposals,0,'factory body must stay reusable')
    }
    try{
      paint(fitted)
      const positions=body.geometry.attributes.position.array.slice(),indices=body.geometry.index.array.slice()
      const pose=()=>car.userData.wheels.map(w=>w.position.toArray())
      const wheels=pose(),map=u.printMap.value,stripe=u.stripe.value,plate=Array.from(u.signs.value)
      assert(map);map.addEventListener('dispose',()=>mapDisposals++)
      for(let round=0;round<2;round++){
        for(const kit of [signature,signature,0,0,fitted]){
          paint(kit)
          assert.equal(body.material,material)
          assert.equal(u.paintColor.value.getHex(),0x129dc4);assert.equal(u.rimColor.value.getHex(),0xd3c58a)
          assert.equal(u.printMap.value,map);assert.equal(u.stripe.value,stripe);assert.deepEqual(Array.from(u.signs.value),plate)
          assert.equal(mapDisposals,0)
        }
        // Restoring a custom fit must also restore its vertices and wheel stance.
        assert.deepEqual(body.geometry.attributes.position.array,positions)
        assert.deepEqual(body.geometry.index.array,indices)
        assert.deepEqual(pose(),wheels)
      }
      const after=[];car.traverse(o=>{if(o.isMesh)after.push(o)})
      assert.equal(after.length,meshes.length)
      assert(after.every((m,i)=>m===meshes[i]),'browsing created another drawable')
    }finally{car.userData.release()}
    assert.equal(stockDisposals,1);assert.equal(mapDisposals,1)
    assert.equal(live.size,0);assert.equal(created,released)
  }
})
