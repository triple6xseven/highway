import assert from 'node:assert/strict'
import {Frustum,Group,Matrix4,PerspectiveCamera,Scene,Sphere,Vector3} from 'three'
import {makeTouge} from '../src/touge-scenery.js'
import {trimHalo} from '../src/touge-halo-window.js'
import {passes,tougeCourse} from '../src/touge-track.js'

// GPU-independent structural receipt. Count actual renderable lamp vertices
// and draws against the previous distance-only window. Same geometry, lens,
// pose and shader. This measures submissions, not iPhone render time.
for(const connected of [false,true]){
  const rows=[]
  for(let index=0;index<passes.length;index++){
    const range=280,scene=new Scene(),u={clock:{value:0},valleyRange:{value:range}}
    const draw=makeTouge(scene,u,connected?{section:()=>new Group(),showDeck:()=>{}}:null,index)
    const course=tougeCourse(1,index),valley=scene.children[0]
    const anchor=connected?{x:-1430,y:150,z:2640,turn:index%2?Math.PI:0}:null
    const origin=anchor&&new Vector3(anchor.x,anchor.y,anchor.z)
    const camera=new PerspectiveCamera(55,896/414,.22,connected?915:520)
    const planes=new Frustum(),pv=new Matrix4(),ball=new Sphere(),aim=new Vector3(),local=new Vector3(),up=new Vector3(0,1,0)
    const before=[0,0],after=[0,0]
    let poses=0
    try{
      for(let piece=0;piece<20;piece++)draw.prepare(piece*120+60,0,index)
      for(let s=0;s<2400;s+=30)for(const rear of [false,true]){
        if(connected){
          course.point(s-6,0,camera.position);camera.position.y+=2.32
          course.point(s+5,0,aim);aim.y+=.91
          camera.position.applyAxisAngle(up,anchor.turn).add(origin)
          aim.applyAxisAngle(up,anchor.turn).add(origin)
        }else{camera.position.set(0,2.32,6);aim.set(0,.91,-9)}
        camera.lookAt(aim)
        if(rear)camera.rotateY(Math.PI)
        camera.updateMatrixWorld()
        planes.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
        draw(camera,course,s,anchor)
        scene.updateMatrixWorld(true)
        for(const chunk of valley.children){
          if(!chunk.visible)continue
          const light=chunk.children[1],g=light.geometry,positions=g.attributes.position
          ball.copy(g.boundingSphere).applyMatrix4(light.matrixWorld)
          if(!planes.intersectsSphere(ball)||ball.center.distanceTo(camera.position)>=range*.92+.25+ball.radius)continue
          const n=light.visible?g.drawRange.count:0,start=g.drawRange.start
          after[0]+=n;after[1]+=Number(n>0)
          local.copy(camera.position)
          light.worldToLocal(local)
          const b=trimHalo(g,g.userData.haloBounds,local,range*.92+.25)?g.drawRange.count:0
          before[0]+=b;before[1]+=Number(b>0)
          assert(n<=b)
          for(let i=g.drawRange.start;i<g.drawRange.start+b;i++){
            if(n&&i>=start&&i<start+n)continue
            local.fromBufferAttribute(positions,i).applyMatrix4(light.matrixWorld)
            assert(planes.planes[5].distanceToPoint(local)<0,'Lost a point in front of camera')
          }
        }
        poses++
      }
    }finally{draw.release()}
    rows.push({route:index,poses,points:[before[0],after[0]],draws:[before[1],after[1]]})
  }
  console.log(JSON.stringify({connected,rows}))
}
