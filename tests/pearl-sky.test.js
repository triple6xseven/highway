import test from 'node:test'
import assert from 'node:assert/strict'
import {Color,Group,PerspectiveCamera} from 'three'
import {passSky,skies} from '../src/touge-sky.js'
import {passes,selectPass,passIndex} from '../src/touge-track.js'

test('Pearl Viaduct warms the horizon over blue rock without retaining its grade on other passes',()=>{
  const root=new Group(),view=new PerspectiveCamera(65,16/9,.1,600)
  const sync=passSky(root,{rough:{value:null},clock:{value:0}})
  const [sky,...ridges]=root.children
  const layers=root.children.map(o=>[o,o.geometry,o.material])
  const tint=()=>ridges.map(r=>r.material.color.toArray())
  const draw=route=>{selectPass(route);sync(view,0,640,view)}
  const previous=passIndex,pearl=passes.findIndex(([name])=>name==='Pearl Viaduct')
  try{
    draw(2)
    const fox=tint()
    draw(pearl)
    assert.equal(sky.material.uniforms.route.value,pearl)
    const low=sky.material.uniforms.low.value,high=sky.material.uniforms.high.value
    assert.ok(low.r>low.b&&high.b>high.r,'warm horizon, cool zenith')
    const fog=new Color(skies[pearl][0])
    assert.ok(fog.r<fog.g&&fog.g<fog.b,'haze stays cool against the warmer light')
    const blue=tint().map(rgb=>rgb[2])
    assert.ok(blue[0]>blue[1]&&blue[1]>blue[2],'the far stone catches the most light')
    draw(2)
    assert.deepEqual(tint(),fox)
    draw(0)
    assert.deepEqual(tint(),Array(3).fill([1,1,1]))
    assert.equal(root.children.length,4)
    root.children.forEach((o,i)=>{
      assert.equal(o,layers[i][0])
      assert.equal(o.geometry,layers[i][1])
      assert.equal(o.material,layers[i][2])
    })
  }finally{selectPass(previous)}
})
