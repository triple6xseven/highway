import test from 'node:test'
import assert from 'node:assert/strict'
import {Frustum,Group,Matrix4,PerspectiveCamera,Scene,Sphere,Vector3} from 'three'
import {makeTouge} from '../src/touge-scenery.js'
import {downhill,passIndex,routePoint,selectPass,tougeCourse} from '../src/touge-track.js'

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
      // Partial culling may keep a wholly dark cloud hidden past the old
      // close-enough sphere test. Continue through the route to see it light.
      for(const s of [...stations,...Array.from({length:75},(_,n)=>n*32)]){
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
            assert.ok(p.distanceTo(camera.position)>.92*range||frustum.planes[5].distanceToPoint(p)<0,'A visible glow would still have had colour')
          }
        }
      }
      assert.ok(omitted.size>0,'Expected to elide a whole in-frustum cloud')
      assert.ok(visibleAgain,'An elided cloud must return with the same authored lamps')
    }
  }finally{draw.release();selectPass(past)}
})

test('Saffron and Cloud submit fewer ordered lamp points without omitting any lit point',()=>{
  const range=280,step=16,p=new Vector3(),target=new Vector3(),up=new Vector3(0,1,0)
  const frustum=new Frustum(),pv=new Matrix4(),box=new Sphere()
  for(const index of [1,5])for(const city of [false,true]){
    const scene=new Scene(),u={clock:{value:0},valleyRange:{value:range}}
    const draw=makeTouge(scene,u,city?{section:()=>new Group(),showDeck:()=>{}}:null,index)
    const course=tougeCourse(1,index),valley=scene.children[0]
    const camera=new PerspectiveCamera(55,896/414,.22,city?915:520)
    const anchor=city?{x:430,y:150,z:-640,turn:Math.PI}:null
    const origin=city?new Vector3(anchor.x,anchor.y,anchor.z):null
    let before=0,after=0
    try{
      for(let piece=0;piece<20;piece++)assert(draw.prepare(piece*120+60,0,index))
      for(let s=20;s<2400;s+=step){
        if(city){
          course.point(s-6,0,camera.position);camera.position.y+=2.32
          course.point(s+5,0,target);target.y+=.91
          camera.position.applyAxisAngle(up,anchor.turn).add(origin)
          target.applyAxisAngle(up,anchor.turn).add(origin)
        }else{camera.position.set(0,2.32,6);target.set(0,.91,-9)}
        camera.lookAt(target)
        camera.updateMatrixWorld()
        draw(camera,course,s,anchor)
        scene.updateMatrixWorld(true)
        frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
        for(const chunk of valley.children){
          if(!chunk.visible)continue
          const light=chunk.children[1],g=light.geometry,a=g.attributes.position
          box.copy(g.boundingSphere).applyMatrix4(light.matrixWorld)
          if(box.center.distanceTo(camera.position)>=range*.92+.25+box.radius||!frustum.intersectsSphere(box))continue
          const start=g.drawRange.start,end=light.visible?Math.min(a.count,start+g.drawRange.count):0
          before+=a.count
          after+=light.visible?end-start:0
          for(let i=0;i<a.count;i++){
            if(light.visible&&i>=start&&i<end)continue
            p.fromBufferAttribute(a,i).applyMatrix4(light.matrixWorld)
            assert(p.distanceTo(camera.position)>.92*range||frustum.planes[5].distanceToPoint(p)<0,'A lit point in front of the near plane was lost')
          }
        }
      }
      assert(after<before*.93,JSON.stringify({index,city,before,after}))
    }finally{draw.release()}
  }
})
