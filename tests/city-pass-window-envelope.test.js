import assert from 'node:assert/strict'
import test from 'node:test'
import {Scene,Material,Matrix4,Frustum,PerspectiveCamera,Vector3} from 'three'
import {climbs,crest} from '../src/city/climbs.js'
import {makeRidge} from '../src/city/ridge-view.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {tougeCourse} from '../src/touge-track.js'
import {drawWindow} from '../src/draw-window.js'

// Real terrain and City decks, including bends, both view directions,
// and three distance presets. Suppressing the envelope uses the original
// coarse-then-leaf scan; geometry and camera math are shared exactly.
test('whole-piece pass culling preserves every draw range and reduces frustum work',()=>{
  const u={clock:{value:0},valleyRange:{value:280}},scene=new Scene(),material=new Material()
  const connected=makeRidge(scene,u,material,material)
  const valley=scene.children[0].children[0]
  const camera=new PerspectiveCamera(55,717/331,.23,915),projection=new Matrix4()
  const eye=camera.position,target=new Vector3(),offset=new Vector3(),frustum=new Frustum()
  let calls=0,totalBefore=0,totalAfter=0
  const probe={intersectsBox(box){calls++;return frustum.intersectsBox(box)}}
  try{
    for(const gate of climbs){
      const course=tougeCourse(1,gate.index)
      for(let piece=0;piece<20;piece++)assert.equal(connected.resume(ridgePoint(gate,crest-piece*120-60),0),false)
      const parts=valley.children.map(({children:[body,,deck],userData:{window}})=>({
        sphere:body.geometry.boundingSphere,
        windows:[[body.geometry,window],[deck.geometry,deck.userData.window]].map(([g,w])=>[g,w,{...w,envelope:null}])
      }))
      let before=0,after=0
      for(const range of [223,290,335])for(const rear of [-1,1])for(let s=5;s<=2400;s+=23){
        course.point(s-6*rear,0,eye);eye.y+=2.32
        course.point(s+9*rear,0,target);target.y+=.91
        camera.lookAt(target);camera.updateMatrixWorld()
        frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
        for(const {sphere,windows} of parts){
          if(eye.distanceToSquared(sphere.center)>=(range+sphere.radius+4)**2)continue
          for(const [g,w,original] of windows){
            calls=0
            const old=drawWindow(g,original,offset,probe,eye,range),{start,count}=g.drawRange
            before+=calls
            calls=0
            assert.equal(drawWindow(g,w,offset,probe,eye,range),old)
            assert.equal(g.drawRange.start,start)
            assert.equal(g.drawRange.count,count)
            after+=calls
          }
        }
      }
      assert(after<before,gate.name)
      totalBefore+=before;totalAfter+=after
      connected.release()
    }
  }finally{connected.release()}
  assert(totalAfter<totalBefore*.8,{totalBefore,totalAfter})
})
