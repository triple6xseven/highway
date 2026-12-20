import assert from 'node:assert/strict'
import test from 'node:test'
import {Fog,Matrix4,MeshBasicMaterial,PerspectiveCamera,Scene,Vector3,Vector4} from 'three'
import {makeRidge} from '../src/city/ridge-view.js'
import {climbs,crest} from '../src/city/climbs.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {size} from '../src/city/atlas.js'

function ridgeFixture(route){
  const scene=new Scene(),material=new MeshBasicMaterial(),inner=new MeshBasicMaterial()
  const camera=new PerspectiveCamera(58.65,896/414,.23,915)
  const u={rough:{value:null},clock:{value:40.238},valleyRange:{value:270},storm:{value:new Vector4()},
    reach:{value:0},abyss:{value:0},submerged:{value:0},magic:{value:0},twilight:{value:.9},
    zenith:{value:new Vector3()},haze:{value:new Vector3()},accent:{value:new Vector3()},horizonColor:{value:new Vector3()}}
  scene.fog=new Fog(0)
  // Match the fixed City root and its own visible-child update instead of
  // forcing the entire Three scene to invalidate itself on every frame.
  scene.matrixWorldAutoUpdate=false
  const render=makeRidge(scene,u,material,inner)
  const root=scene.children[0],valley=root.children[0],g=climbs[route]
  for(let k=0;k<20;k++)assert.equal(render.resume(ridgePoint(g,crest-k*120-60),0),false)
  function pose(station,seam=0){
    const p=ridgePoint(g,crest-station,.6)
    p.x+=seam*size
    p.azimuth+=Math.PI
    p.mx=0;p.mz=0
    const sn=Math.sin(p.azimuth),cs=Math.cos(p.azimuth)
    camera.position.set(p.x-6.1*sn,p.altitude+2.32,p.z+6.1*cs)
    camera.lookAt(p.x+12*sn,p.altitude+.9,p.z-12*cs)
    camera.updateMatrixWorld()
    assert(render({player:p,time:27,returnAt:-1},camera,{valley:270},false))
    for(const node of scene.children)if(node.visible&&node.matrixWorldAutoUpdate)node.updateMatrixWorld()
    return valley.children.filter(chunk=>chunk.visible)
  }
  return {valley,pose,close(){render.release();material.dispose();inner.dispose()}}
}
function watch(node,key){
  const original=node[key]
  let calls=0
  node[key]=function(...args){calls++;return original.apply(this,args)}
  return ()=>calls
}
function checkWorld(node,parent){
  const local=new Matrix4().compose(node.position,node.quaternion,node.scale)
  const expected=new Matrix4().multiplyMatrices(parent,local)
  assert.deepEqual(node.matrixWorld.elements,expected.elements)
  return expected
}

test('moving Violet Fang does not recompose its fixed valley or established mesh world transforms',()=>{
  const f=ridgeFixture(4)
  try{
    const first=f.pose(1037),anchor=f.valley.position.clone()
    assert(first.length>1)
    const local=watch(f.valley,'updateMatrix')
    const baked=first.flatMap(chunk=>[chunk,...chunk.children]).map(node=>watch(node.matrixWorld,'multiplyMatrices'))
    for(let s=1037.25;s<=1043;s+=.25)f.pose(s)
    assert.deepEqual(f.valley.position,anchor,'the car/camera moved within one world copy')
    assert.equal(local(),0)
    assert.equal(baked.reduce((n,count)=>n+count(),0),0)
  }finally{f.close()}
})

test('hidden City ridge pieces catch up to wrap translations before drawing on every route',()=>{
  for(let route=0;route<climbs.length;route++){
    const f=ridgeFixture(route)
    try{
      const early=f.pose(348),first=f.valley.position.clone()
      const shadows=f.pose(1900,1)
      assert.notDeepEqual(f.valley.position,first)
      assert(early.some(chunk=>!shadows.includes(chunk)),'the old section should actually sleep')
      // Remain in the new wrap while returning to the earlier section.
      // It must consume the new transform even though this frame did not
      // change the valley anchor again.
      const restored=f.pose(348,1)
      assert(restored.some(chunk=>early.includes(chunk)))
      const world=checkWorld(f.valley,f.valley.parent.matrixWorld)
      for(const chunk of restored){
        const parent=checkWorld(chunk,world)
        for(const mesh of chunk.children)checkWorld(mesh,parent)
      }
    }finally{f.close()}
  }
})
