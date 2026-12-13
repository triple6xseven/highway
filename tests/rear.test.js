import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { surface } from '../src/surface.js'
import { arcadeHeight } from '../src/arcade-track.js'
import { Arcade } from '../src/arcade.js'
import { makeTraffic } from '../src/cars.js'
import { makeRamps } from '../src/ramps.js'

const binary=await readFile(new URL('../public/road.wasm',import.meta.url))
const {instance}=await WebAssembly.instantiate(binary)

test('switching directions reuses the same ribbon and keeps the grade, lanes and world origin',()=>{
  const wasm=instance.exports,buffer=wasm.memory.buffer
  const scene=new T.Scene()
  const road=surface(scene,wasm)
  const point=(d,x)=>road.at(d,x,new T.Vector3())
  for(const s of [0,317.25,8354.8,1e8]){
    road.update(s,79,false,true,false)
    const ribbon=scene.children[0].geometry.attributes.position.data.array
    const here=[-32,-12.5,0,9,32].map(d=>point(d,13.3))
    const ahead=point(280,-5.7)
    road.update(s,79,false,true,true)
    assert.equal(road.u.direction.value,-1)
    assert.equal(scene.children[0].geometry.attributes.position.data.array,ribbon)
    for(const [i,d] of [-32,-12.5,0,9,32].entries()){
      assert.ok(point(d,13.3).distanceTo(here[i])<.00001)
    }
    for(const d of [-280,-212,-68,-6,0]){
      const left=point(d,-13.3),right=point(d,13.3)
      assert.ok(Math.abs(left.z+d)<.00001)
      assert.ok(Math.abs(left.y-arcadeHeight(s+d)+arcadeHeight(s))<.00001)
      assert.ok(Math.abs(right.x-left.x-26.6)<.00001)
    }
    road.update(s,79,false,true,false)
    assert.equal(road.u.direction.value,1)
    assert.deepEqual(point(280,-5.7),ahead)
    assert.equal(wasm.memory.buffer,buffer)
  }
})

test('rear traffic matches a following player and never changes the collision pool',()=>{
  const lead=new Arcade(17,0,{seat:0,traffic:true})
  const follow=new Arcade(17,1,{seat:1,traffic:true})
  Object.assign(lead.player,{s:1200,v:42})
  Object.assign(follow.player,{s:1000,v:42})
  lead.match={previous:{car:follow.player}}
  follow.match={previous:{car:lead.player}}
  lead.time=follow.time=45
  for(const r of [lead,follow])r.step(1/120)
  const sim=[...lead.traffic]
  lead.updateRear(true)
  const behind=lead.rearTraffic.filter(c=>c.s>990&&c.s<1120)
  assert(behind.length>7)
  for(const c of behind){
    const same=follow.traffic[c.id]
    for(const k of ['generation','lane','s','x','v','airY','airPitch'])assert.equal(c[k],same[k])
  }
  const slots=[...lead.rearTraffic]
  for(let i=0;i<60;i++){
    lead.updateRear(i%2===0)
    lead.step(1/120)
  }
  assert.equal(lead.traffic.length,40)
  assert.equal(lead.rearTraffic.length,32)
  assert(sim.every((car,i)=>car===lead.traffic[i]))
  assert(slots.every((car,i)=>car===lead.rearTraffic[i]))
})

test('rear view draws the vehicles and decks behind us, then restores the forward batches',()=>{
  const scene=new T.Scene()
  const at=(d,x,out)=>out.set(x,0,-d)
  const traffic=makeTraffic(scene,{},at)
  const ramps=makeRamps(scene,at)
  const race={player:{s:800,x:0},time:17,ramps:[
    {s:910,x:-1.9,length:9,height:1.15,truck:false},
    {s:635,x:-1.9,length:9,height:1.15,truck:false}
  ]}
  const cars=[766,902].map((s,id)=>({s,id,x:3.8}))
  const behind=[550,600].map((s,i)=>({s,id:i+2,x:3.8}))
  const [a,b,c,shadow,decks]=scene.children
  const counts=()=>[a.count,b.count,c.count,shadow.count,decks.count]
  const z=mesh=>mesh.instanceMatrix.array[14]
  traffic(cars,race.player,false,false,true,true,behind)
  ramps(race,false,0,true)
  assert.deepEqual(counts(),[2,0,1,1,1])
  assert.equal(z(a),34)
  assert.equal(z(c),250)
  assert.equal(z(decks),165)
  traffic(cars,race.player,false,true,true,true,behind)
  assert.deepEqual(counts(),[2,0,0,1,1])
  traffic(cars,race.player,false,false,true,false,behind)
  ramps(race,false,0,false)
  assert.deepEqual(counts(),[0,1,0,1,1])
  assert.equal(z(b),-102)
  assert.equal(z(decks),-110)
})
