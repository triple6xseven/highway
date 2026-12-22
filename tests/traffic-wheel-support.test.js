import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Matrix4,Scene,Vector3} from 'three'
import {surface} from '../src/surface.js'
import {makeTraffic} from '../src/cars.js'
import {makeCityTraffic} from '../src/city/traffic-view.js'
import {elevation} from '../src/city/atlas.js'
import {visitTraffic} from '../src/city/traffic.js'

// Measure world-space tyre undersides against the independently rendered road,
// not the fitted normal or the body's centre. Body and shadow are GPU instances.
const v=new Vector3(),m=new Matrix4()
test('Highway NPCs plant both sides on bends going up and down actual WASM road triangles',t=>{
  const wasm=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(new URL('../public/road.wasm',import.meta.url)))).exports
  const scene=new Scene(),road=surface(scene,wasm,{}),actors=new Scene()
  const tick=makeTraffic(actors,{},road.at),ribbon=scene.children[0]
  const cars=Array.from({length:36},(_,id)=>({id,lane:id%8,x:(id%8-3.5)*3.8}))
  const contact=actors.children.slice(0,3).map(mesh=>{
    const pos=mesh.geometry.attributes.position,points=[]
    for(let i=0;i<pos.count;i++)if(pos.getY(i)<0)
      points.push([pos.getX(i),pos.getY(i),pos.getZ(i)])
    assert(points.length)
    return [mesh,points]
  })
  let gap=0,burial=0,checks=0
  for(const wide of [false,true])for(const rear of [false,true])for(const seed of [1,27,717]){
    for(let s=40;s<1900;s+=49.7){
      road.update(s,seed,false,wide,rear)
      const position=ribbon.geometry.attributes.position
      for(const car of cars){
        car.s=s+(rear?-1:1)*(2.21+car.id*7.7)
        if(!wide)car.x=(car.id%4-1.5)*3.8
        else car.x=(car.id%8-3.5)*3.8
      }
      tick(cars,{s,x:0},false,false,wide,rear)
      for(const [mesh,points] of contact){
        for(let row=0;row<mesh.count;row++){
          mesh.getMatrixAt(row,m)
          for(const pt of points){
            v.set(...pt).applyMatrix4(m)
            const f=((rear?v.z:-v.z)+32)/2,a=Math.floor(f),frac=f-a,off=a*wasm.columns()+wasm.columns()/2
            const deck=position.getY(off)*(1-frac)+position.getY(off+wasm.columns())*frac
            const clearance=v.y-deck
            gap=Math.max(gap,clearance);burial=Math.max(burial,-clearance);checks++
          }
        }
      }
    }
  }
  t.diagnostic(JSON.stringify({gap,burial,checks}))
  assert(gap<.012&&burial<.015)
})

test('City sedans and trucks on actual scheduled lanes plant both sides across sloped terrain',t=>{
  const actors=new Scene(),tick=makeCityTraffic(actors,{reach:{value:340}})
  const contact=actors.children.slice(0,2).map(mesh=>{
    // True bottoms of the baked tyre blocks; actual corners rather than a
    // synthetic centre point (particularly important on the 3-axle truck).
    const pos=mesh.geometry.attributes.position,points=new Map()
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
      if(y<.075&&Math.abs(z)>.86&&Math.abs(x)>.68)points.set(x+':'+z,[x,y,z])
    }
    assert(points.size>=16)
    return [...points.values()]
  })
  const peaks=[0,0],depths=[0,0],checks=[0,0],frustum={intersectsSphere:()=>true}
  for(const x of [-360,-240,-120,240])for(let z=-1080;z<1080;z+=120)for(const time of [2.4,49.8,117.1]){
    const p={x,z},g={player:p,trafficFlow:{clock:time}}
    tick(g,frustum,false,true)
    const order=[[],[]],counts=new Uint8Array(6)
    visitTraffic(p,time,267,(car,Z)=>{
      const color=car.truck?4+car.id%2:car.id%4
      if(counts[color]++<28)order[+car.truck].push([car,Z])
    })
    for(const [type,rows] of order.entries()){
      const mesh=actors.children[type]
      assert.equal(mesh.count,rows.length)
      for(let j=0;j<mesh.count;j++){
        mesh.getMatrixAt(j,m)
        // The shader reserves the bottom row for per-instance paint and brakes.
        m.elements[3]=m.elements[7]=0
        for(const pt of contact[type]){
          v.set(...pt).applyMatrix4(m)
          const clearance=v.y-elevation(v.x,v.z)
          peaks[type]=Math.max(peaks[type],clearance);depths[type]=Math.max(depths[type],-clearance)
          checks[type]++
        }
      }
    }
  }
  t.diagnostic(JSON.stringify({peaks,depths,checks}))
  assert(Math.max(...peaks)<.06&&Math.max(...depths)<.06)
})
