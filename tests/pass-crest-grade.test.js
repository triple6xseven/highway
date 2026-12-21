import test from 'node:test'
import assert from 'node:assert/strict'
import {Drift} from '../src/drift.js'
import {setupPass} from '../src/touge-run.js'
import {stepSeconds} from '../src/physics/version.js'
import {tougeCourse,tougeLength} from '../src/touge-track.js'
import saltglass from '../src/course-design/saltglass.js'
import kestrel from '../src/course-design/kestrel.js'
import vesper from '../src/course-design/vesper.js'

test('grounded Downhill ticks sample the departure grade only; takeoff through touchdown also sample the arrival',()=>{
  const game=new Drift(668,1)
  setupPass(game,1,{index:9})
  const p=game.player,base=game.course
  const grades=[]
  let vertical=0
  game.course={...base,grade(s){grades.push(s);return -.05},height:s=>-.05*s,vertical:()=>vertical}
  p.v=p.dynamics.frontWheel=p.dynamics.rearWheel=40
  const advance=()=>{
    grades.length=0
    const from=p.s
    game.step(stepSeconds,{throttle:.4})
    assert(p.s>from)
    return from
  }
  let from=advance()
  assert.equal(p.airborne,false)
  assert.deepEqual(grades,[from])
  vertical=-.12
  from=advance()
  assert.equal(p.airborne,true)
  assert.deepEqual(grades,[from,p.s])
  vertical=0
  // Force a late-flight descent, so the first touchdown step is covered too.
  p.airV=-6;p.airY=.001
  from=advance()
  assert.equal(p.airborne,false)
  assert.deepEqual(grades,[from,p.s])
  from=advance()
  assert.deepEqual(grades,[from])
})

test('prepared grade coefficients preserve the authored profiles bit for bit',()=>{
  const L=tougeLength,radians=2*Math.PI/L
  for(const [i,{vertical:{drop,harmonics,crests}}] of [saltglass,kestrel,vesper].entries()){
    const stations=[]
    for(let s=-48;s<=2*L+48;s+=2.625)stations.push(s)
    for(const seam of [0,L,2*L])for(const offset of [-1e-8,0,1e-8]){
      stations.push(seam+offset)
      for(const [centre,w] of crests)stations.push(seam+centre-w+offset,seam+centre+offset,seam+centre+w+offset)
    }
    for(const direction of [1,-1]){
      const course=tougeCourse(direction,8+i)
      for(const s of stations){
        const d=direction===1?s:L-s,phase=d-L*Math.floor(d/L),q=phase*radians
        let height=-drop/L*d,slope=-drop/L,curve=0,rise=0,grade=0,vertical=0
        for(const [cycles,a] of harmonics){
          const w=cycles*radians
          height+=a*Math.sin(cycles*q)
          slope+=a*w*Math.cos(cycles*q)
          curve+=-a*w*w*Math.sin(cycles*q)
        }
        for(const [centre,w,a] of crests){
          const dx=phase-centre
          if(Math.abs(dx)>=w)continue
          const x=dx/w,b=1-x*x
          rise=a*b*b*b
          grade=-6*a*x*b*b/w
          vertical=-6*a*b*(1-5*x*x)/(w*w)
          break
        }
        assert.equal(course.height(s),height+rise)
        assert.equal(course.grade(s),direction*(slope+grade))
        assert.equal(course.vertical(s),curve+vertical)
      }
    }
  }
})
