import test from 'node:test'
import assert from 'node:assert/strict'
import {Frustum,Group,Matrix4,PerspectiveCamera,Scene,Sphere,Vector3} from 'three'
import {makeTouge} from '../src/touge-scenery.js'
import {downhill,passIndex,routePoint,selectPass} from '../src/touge-track.js'

test('connected ridges elide only fully dark lamp clouds and restore them on approach',()=>{
  const past=passIndex,range=213+122*.08
  const scene=new Scene(),u={clock:{value:0},valleyRange:{value:range}}
  const draw=makeTouge(scene,u,{section:()=>new Group(),showDeck:()=>{}})
  const valley=scene.children[0]
  const camera=new PerspectiveCamera(54,16/9,.23,915)
  const target=new Vector3(),p=new Vector3(),up=new Vector3(0,1,0)
  const frustum=new Frustum(),pv=new Matrix4(),box=new Sphere()
  try{
    for(const [index,stations,turn] of [
      [5,[300,330,375,580],0],
      [2,[1278,1296,1302,1344],Math.PI],
      [7,[258,270,276,311],0]
    ]){
      selectPass(index)
      const anchor={x:430,y:150,z:-640,turn},position=new Vector3(anchor.x,anchor.y,anchor.z)
      const omitted=new Set()
      let visibleAgain=false
      for(const s of stations){
        routePoint(s-6,0,camera.position);camera.position.y+=2.32
        routePoint(s+5,0,target);target.y+=.91
        camera.position.applyAxisAngle(up,turn).add(position)
        target.applyAxisAngle(up,turn).add(position)
        camera.lookAt(target)
        camera.updateMatrixWorld()
        draw(camera,downhill,s,anchor)
        scene.updateMatrixWorld(true)
        frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
        for(const chunk of valley.children){
          if(!chunk.visible)continue
          const lamps=chunk.children[1]
          if(lamps.visible){visibleAgain||=omitted.has(lamps);continue}
          box.copy(lamps.geometry.boundingSphere).applyMatrix4(lamps.matrixWorld)
          if(!frustum.intersectsSphere(box))continue
          omitted.add(lamps)
          const a=lamps.geometry.getAttribute('position')
          for(let i=0;i<a.count;i++){
            p.fromBufferAttribute(a,i).applyMatrix4(lamps.matrixWorld)
            assert.ok(p.distanceTo(camera.position)>.92*range,'A submitted glow would still have had colour')
          }
        }
      }
      assert.ok(omitted.size>0,'Expected to elide a whole in-frustum cloud')
      assert.ok(visibleAgain,'An elided cloud must return with the same authored lamps')
    }
  }finally{draw.release();selectPass(past)}
})
