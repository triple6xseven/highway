import assert from 'node:assert/strict'
import test from 'node:test'
import {Scene} from 'three'
import {wrap} from '../src/city/atlas.js'
import {visitTraffic} from '../src/city/traffic.js'
import {makeCityTraffic} from '../src/city/traffic-view.js'

test('city traffic draws one shell per shape, retaining every visible paint, pose and brake state',()=>{
  const scene=new Scene(),show=makeCityTraffic(scene,{reach:{value:340}})
  const [sedan,truck,chips]=scene.children
  assert.deepEqual(scene.children,[sedan,truck,chips])
  const paints=[0xdd735f,0x68b4c7,0xd1a8cd,0x8188b3,0x7f9abb,0xdcae83]
  const toHex=v=>Math.round(v.x*255)*65536+Math.round(v.y*255)*256+Math.round(v.z*255)
  assert.deepEqual(sedan.material.uniforms.trafficPaint.value.map(toHex),paints)
  assert.equal(sedan.material,truck.material)
  for(const [mesh,length] of [[sedan,4.11],[truck,10.4]]){
    const {position,tint}=mesh.geometry.attributes
    let body=0,lamp=0,glass=0
    for(let i=0;i<position.count;i++){
      const tag=tint.getW(i)
      if(tag===1&&Math.abs(Math.abs(position.getZ(i))-length/2)<.00001)body++
      if(tag===2&&tint.getX(i)===255&&tint.getY(i)===38&&position.getZ(i)>0)lamp++
      if(tag===3)glass++
    }
    assert(body>0&&lamp>0&&glass>0)
  }
  const paintsSeen=new Set(),brakes=new Set(),flow={hiddenUntil:[]}
  for(const [x,z,t,eco,ahead] of [[-245,120,0,false,false],[-120,-1080,59,true,true],
    [240,1080,123,false,true],[-360,120,8,false,false],[9999,100,51,true,true]]){
    const p={x,z},range=Math.min(340*.84,eco?170:267)
    const expected=[[],[]],counts=new Uint8Array(6)
    const keep=(y,r)=>!ahead||y+r>=z
    visitTraffic(p,t,range,(car,Z,gap,speed)=>{
      if((flow.hiddenUntil[car.id]||0)>t||!keep(Z,car.truck?6:2.6))return
      const color=car.truck?4+car.id%2:car.id%4
      if(counts[color]++>=28)return
      const row=[Math.fround(p.x+wrap(car.x-p.x)),Math.fround(Z),color,Number(Math.abs(speed)<Math.abs(car.speed)*.94)]
      expected[+car.truck].push(row)
      paintsSeen.add(color);brakes.add(row[3])
    })
    flow.clock=t
    show({player:p,trafficFlow:flow},{intersectsSphere:s=>keep(s.center.z,s.radius)},eco,true)
    for(const [i,m] of [sedan,truck].entries()){
      assert.equal(m.visible,!!expected[i].length)
      assert.equal(m.count,expected[i].length)
      for(let j=0;j<m.count;j++){
        const a=m.instanceMatrix.array,k=j*16
        assert.deepEqual([a[k+12],a[k+14],a[k+3],a[k+7]],expected[i][j])
      }
    }
    visitTraffic(p,t,range,car=>{if(car.id%3===0)flow.hiddenUntil[car.id]=t+180})
  }
  assert.equal(paintsSeen.size,6)
  assert.equal(brakes.size,2)
})
