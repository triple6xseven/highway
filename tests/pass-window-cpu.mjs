import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {performance} from 'node:perf_hooks'
import {pathToFileURL} from 'node:url'
import {Frustum,Material,Matrix4,PerspectiveCamera,Scene,Vector3} from 'three'
import {makeRidge} from '../src/city/ridge-view.js'
import {makeTouge} from '../src/touge-scenery.js'
import {climbs,crest} from '../src/city/climbs.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {tougeCourse} from '../src/touge-track.js'
import {drawWindow,drawPassWindow} from '../src/draw-window.js'

// node tests/pass-window-cpu.mjs /path/to/baseline
// Measure only ordered culling work, not the renderer or hardware FPS.
const original=process.argv[2]?(await import(pathToFileURL(resolve(process.argv[2],'src/draw-window.js')))).drawWindow:drawWindow
const u={clock:{value:0},valleyRange:{value:270}}
const scene=new Scene(),material=new Material(),ridge=makeRidge(scene,u,material,material)
const standalone=makeTouge(new Scene(),u),valley=scene.children[0].children[0]
const range=[223,270,335]
const cases=[]
try{
  for(const gate of climbs){
    const bodies=[]
    for(let i=0;i<20;i++){
      const s=i*120+60
      const part=standalone.prepare(s,0,gate.index)
      assert(part)
      bodies.push([part.children[0].geometry.boundingSphere,part.userData.window])
      assert.equal(ridge.resume(ridgePoint(gate,crest-s,0),0),false)
    }
    const connected=valley.children.map(({children:[body,,deck],userData:{window}})=>[
      [body.geometry.boundingSphere,window],[deck.userData.sphere,deck.userData.window]
    ])
    for(const mode of ['standalone','connected'])for(const [w,h] of [[414,896],[896,414]])for(const direction of [1,-1]){
      const course=tougeCourse(direction,gate.index)
      for(let s=20;s<2400;s+=60){
        const distance=range[Math.floor(s/60)%range.length]
        const plane=new Frustum(),pv=new Matrix4()
        const camera=new PerspectiveCamera(w>h?58:82,w/h,.23,915)
        const eye=camera.position,target=new Vector3()
        course.point(course.station(s-7),0,eye);eye.y+=2.32
        course.point(course.station(s+15),0,target);target.y+=.91
        const world=mode==='connected'?connected.flat():bodies
        const delta=new Vector3()
        if(mode==='standalone'&&s>1500){
          // Use a translated lap along the same road, not a different course.
          course.point(2400,0,delta);target.add(delta);eye.add(delta)
        }
        camera.lookAt(target)
        camera.updateMatrixWorld()
        plane.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
        const windows=world.filter(([sphere])=>{
          return sphere.center.clone().add(delta).distanceToSquared(eye)<
            (distance+sphere.radius+4)**2
        }).map(([,window])=>window)
        cases.push({windows,plane,eye,delta,distance})
      }
    }
    ridge.release()
    standalone.release()
  }
}finally{ridge.release();standalone.release();material.dispose()}

const g={start:0,count:0, setDrawRange(start,count){this.start=start;this.count=count}}
let calls=0,before=0,after=0
for(const {windows,plane,eye,delta,distance} of cases){
  const restore=plane.planes.map(p=>{
    const value=p.constant
    Object.defineProperty(p,'constant',{get(){calls++;return value},configurable:true})
    return ()=>{Object.defineProperty(p,'constant',{value,writable:true,configurable:true})}
  })
  for(const w of windows){
    calls=0
    const a=original(g,w,delta,plane,eye,distance),start=g.start,count=g.count
    before+=calls
    calls=0
    assert.equal(drawPassWindow(g,w,delta,plane,eye,distance),a)
    assert.equal(g.start,start)
    assert.equal(g.count,count)
    after+=calls
  }
  restore.forEach(fn=>fn())
}
assert(after<before,'Expected fewer frustum-plane evaluations on the fixed route matrix')
const windows=cases.reduce((a,b)=>a+b.windows.length,0)
function measure(fn){
  let check=0
  const started=performance.now()
  for(let n=0;n<16;n++)for(const {windows,plane,eye,delta,distance} of cases){
    for(const w of windows)if(fn(g,w,delta,plane,eye,distance))check+=g.start+g.count
  }
  return {ms:performance.now()-started,check}
}
for(let n=0;n<3;n++){measure(original);measure(drawPassWindow)}
const a=[],b=[]
for(let n=0;n<7;n++){
  const first=(n%2?measure(original):measure(drawPassWindow))
  const second=(n%2?measure(drawPassWindow):measure(original))
  assert.equal(first.check,second.check)
  a.push(n%2?first.ms:second.ms)
  b.push(n%2?second.ms:first.ms)
}
const median=list=>+(list.sort((a,b)=>a-b)[Math.floor(list.length/2)]).toFixed(2)
console.log(JSON.stringify({cases:cases.length,windows,planeTests:[before,after],
  timedWindows:windows*16,beforeMs:median(a),afterMs:median(b)}))
