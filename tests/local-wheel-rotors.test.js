import test from 'node:test'
import assert from 'node:assert/strict'
import {makeCar} from '../src/cars.js'
import {models} from '../src/garage.js'

const wheels=car=>car.children.find(o=>o.isInstancedMesh)
const body=car=>car.children[0].children[0]
const bytes=g=>[g.index,...Object.values(g.attributes)].reduce((sum,a)=>sum+a.array.byteLength,0)

test('local machined rotors use the stock wheel draw and triangle budget for every rim',()=>{
  const discs=new Set()
  for(let shape=0;shape<models.length;shape++){
    const local=makeCar(0xeccc72,'hero',shape,{closeCarDetail:true},true)
    const peer=makeCar(0xffffff,'hero',shape,{},true)
    try{
      const tyre=wheels(local),plain=wheels(peer),g=tyre.geometry,base=plain.geometry
      assert.equal(tyre.count,4)
      assert.equal(tyre.material,body(local).material)
      assert.equal(local.children.length,peer.children.length)
      assert.equal(g.index.count,base.index.count)
      assert.equal(g.groups.length,0)
      assert.ok(bytes(g)<=bytes(base))
      assert.equal(body(local).geometry,body(peer).geometry)
      assert.notEqual(g,base)
      // Slot, friction face, bright wear lip and hat must be behind the
      // alloy spoke faces, be fixed-colour iron and retain a hollow centre.
      const {finish:f,position:p}=g.attributes,found=new Set()
      let outer=0
      for(let i=0;i<f.count;i++){
        const x=p.getX(i)
        if(![.094,.098,.1,.101,.115].some(plane=>Math.abs(x-plane)<.00001))continue
        const r=Math.hypot(p.getY(i),p.getZ(i))
        assert.ok(r>.042&&r<.198)
        found.add(Math.round(f.getW(i)*100))
        outer=Math.max(outer,r)
      }
      assert.equal(found.size,4)
      assert.ok(found.has(4)&&found.has(33)&&found.has(16))
      assert.ok(found.has(17)||found.has(27))
      discs.add(outer.toFixed(3))
      local.userData.customize(0x162f3b,true,0xee1748)
      assert.equal(tyre.material.uniforms.rimColor.value.getHex(),0xee1748)
      assert.equal(tyre.geometry,g)
      const before=tyre.instanceMatrix.version
      local.userData.drive(.25,1.8)
      assert.ok(tyre.instanceMatrix.version>before)
      assert.equal(tyre.geometry,g)
    }finally{local.userData.release();peer.userData.release()}
  }
  assert.deepEqual([...discs].sort(),['0.184','0.197'])
})

test('evict local wheel data independently while a network car shares the body',()=>{
  const build=closeCarDetail=>makeCar(0xffffff,'hero',3,{closeCarDetail},true)
  const a=build(true),b=build(true),peer=build(false)
  const ga=wheels(a).geometry,gp=wheels(peer).geometry
  assert.equal(ga,wheels(b).geometry)
  let releasedLocal=0,releasedPeer=0
  ga.addEventListener('dispose',()=>releasedLocal++)
  gp.addEventListener('dispose',()=>releasedPeer++)
  a.userData.release()
  assert.equal(releasedLocal,0)
  b.userData.release()
  assert.equal(releasedLocal,1)
  assert.equal(releasedPeer,0)
  const latest=build(true)
  assert.notEqual(wheels(latest).geometry,ga)
  latest.userData.release()
  peer.userData.release()
  assert.equal(releasedPeer,1)
})
