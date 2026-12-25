import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {mountainRoute,routeFromPose,globalPassSuffix,passStorageKey} from '../src/mountain-contract.js'
import {mountainRibbon,tougeCourse,mountainSampler,selectPass,passIndex} from '../src/touge-track.js'
import {eclipseCorridorGap,eclipseCorridorDivider,eclipseFork} from '../src/course-design/eclipse-cathedral.js'
import {Drift} from '../src/drift.js'
import {activatePass,encodePass,verifyPass,tougeKey,startPass,passCommand,stepPass} from '../src/touge-run.js'
import {stepSeconds as dt} from '../src/physics/version.js'
import {railContact,railReach} from '../src/physics/collision.js'
import {resetRoadCar,applyContact} from '../src/ride-contact.js'

const near=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,`${a} vs ${b}`)
const route=tougeCourse(1,15)
test('Eclipse preserves identities, distinct local ghosts and score keys; the old City remains untouched',()=>{
  const entry=mountainRoute(15)
  assert.deepEqual([entry.id,entry.name,entry.pose,entry.replay,entry.shared,entry.layout,entry.previousLayout],
    ['ridge15','Eclipse Cathedral',null,null,false,2,null])
  assert.equal(routeFromPose(15),undefined)
  assert.equal(globalPassSuffix('descent2',15),'15/layout2')
  assert.notEqual(tougeKey('attack',1,15),tougeKey('attack',1,14))
  assert.equal(passStorageKey('downhill','clear','sport',15),'highway.downhill.layout2/clear/sport/15')
  for(let i=0;i<15;i++)assert.equal(tougeCourse(1,i).divided,false)
})

test('All corridors have equal width, no crossing, continuous taper and identical station length',()=>{
  const [from,full,merge,to]=eclipseFork
  const up=tougeCourse(-1,15)
  const lengths=[0,0,0],previous=[null,null,null]
  let maxCurve=0,maxSlope=0
  for(let s=0;s<=2400;s+=.5){
    const bounds=route.corridors(s)
    assert.deepEqual(up.corridors(2400-s),bounds)
    assert.equal(bounds.length,s<=from||s>=to?1:3)
    const gap=eclipseCorridorGap(s)
    maxCurve=Math.max(maxCurve,Math.abs(route.curvature(s)))
    maxSlope=Math.max(maxSlope,Math.abs(route.grade(s)))
    if(bounds.length===1)assert.deepEqual(bounds,[[-15,15]])
    else {
      for(const [a,b] of bounds)near(b-a,10-4*gap/3)
      near(bounds[1][0]-bounds[0][1],2*gap)
      near(bounds[2][0]-bounds[1][1],2*gap)
      near(eclipseCorridorDivider(s),5+gap/3)
      for(let i=0;i<3;i++){
        const [min,max]=bounds[i],centre=(min+max)*.5
        assert.equal(route.corridorBounds(s,centre).lane,i-1)
        if(s>=full&&s<=merge){
          const p=mountainSampler(15).point(s,centre,{})
          if(previous[i])lengths[i]+=Math.hypot(p.x-previous[i].x,p.z-previous[i].z)
          previous[i]=p
        }
      }
    }
  }
  assert(maxCurve<.009&&maxSlope<.09)
  for(const length of lengths)near(length,merge-full,.05)
  for(const edge of [from,full,merge,to]){
    near(eclipseCorridorGap(edge-.001),eclipseCorridorGap(edge+.001))
    const slope=(eclipseCorridorGap(edge+.001)-eclipseCorridorGap(edge-.001))/.002
    near(slope,0,1e-6)
  }
  console.log('Eclipse geometry:',{maxCurve,maxSlope,corridorLengths:lengths})
})

test('The actual three-strip mesh has no triangles across openings and closes without a seam',async()=>{
  const {instance}=await WebAssembly.instantiate(await readFile(new URL('../public/road.wasm',import.meta.url)))
  const w=instance.exports,cols=w.columns(),rows=w.rows()
  const src=new Float32Array(w.memory.buffer,w.update(0,0,0),rows*cols*5)
  const road=mountainRibbon(src,cols,rows,true,true)
  assert.equal(road.columns,42);assert.equal(road.rowIndexCount,234)
  assert.equal(road.indices.length,(rows-1)*road.rowIndexCount)
  assert(road.indices instanceof Uint16Array&&road.vertices.length/3<65535)
  for(let at=0;at<road.indices.length;at+=3){
    const branch=i=>Math.floor(i%road.columns/cols)
    assert.equal(branch(road.indices[at]),branch(road.indices[at+1]))
    assert.equal(branch(road.indices[at]),branch(road.indices[at+2]))
  }
  for(const dir of [1,-1])for(const rear of [false,true])for(const s of [0,320,400,480,1000,1870,1950,2030]){
    const course=tougeCourse(dir,15),station=dir===1?s:2400-s
    road.update(station,course,rear)
    const row=16,base=row*road.columns*3
    const xyz=(index,axis)=>road.vertices[base+index*3+axis]
    const g=eclipseCorridorGap(s)
    const bounds=course.corridors(station)
    for(let i=0;i<3;i++){
      const left=i*cols+cols/2-1,right=left+1
      near(xyz(left,0),g?bounds[i][0]:-15+i*10,3e-5)
      near(xyz(right,0),g?bounds[i][1]:-5+i*10,3e-5)
      near(xyz(left,1),0);near(xyz(right,1),0)
      near(xyz(left,2),0);near(xyz(right,2),0)
    }
    for(const c of [cols,cols*2]){
      // Bare open air remains between the two inner rail lips, even at
      // the full separation. At g=0 both supplied meshes share exactly
      // one zero-height seam, not overlapping strips on top of each other.
      near(xyz(c,0)-xyz(c-1,0),g*2*(1-.55/.9),3e-5)
      near(xyz(c,1),.79*g/.9,1e-6)
      near(xyz(c-1,1),.79*g/.9,1e-6)
    }
  }
})

test('A rail impact is physical, cannot jump into another lane after a step; recovery preserves the lane',()=>{
  for(const dir of [1,-1]){
    const game=new Drift(5,2)
    assert(startPass(game,'practice',dir,{index:15,preset:'sport'}))
    const p=game.player
    for(const [from,x,want,side] of [[-10,-3,-6.2,-1],[0,9,4.4,1],[10,2,6.2,1]]){
      Object.assign(p,{s:1000,x,v:20,vx:x-from,yaw:0})
      game.cooldown=0
      assert(railContact(game,from))
      assert.equal(game.course.corridorBounds(p.s,p.x).lane,from===0?0:Math.sign(from))
      near(p.x,want+railReach(1,0)*(want===4.4||want===-6.2?-1:1))
      const hits=game.hits,s=p.s
      resetRoadCar(game)
      assert.equal(p.s,s);assert.equal(game.hits,hits)
      near(p.x,from===0?0:Math.sign(from)*10.6)
    }
    const before=game.hits
    Object.assign(p,{s:1000,x:3.3,yaw:0,v:20,vx:0})
    applyContact(game,{dv:0,dvx:1,dx:.58})
    assert(p.x<4.4-.94+1e-8)
    assert.equal(game.hits,before)
  }
})

// Drive the route exclusively by sending pedals and steering, no pose,
// game-clock, tuning, traction or score edits. Seek each corridor before
// the fork. The target follows its own arc rather than snapping at a sign.
function driveLane(game,lane){
  const p=game.player,d=p.dynamics
  const ramp=Math.min(1,Math.max(0,(p.s-20)/225))
  const u=ramp*ramp*(3-2*ramp)
  const target=lane*10.6*u
  const k=game.course.curvature(p.s+5)
  const turn=k*p.v*p.v/Math.max(.5,1-k*p.x)-.92*(p.x-target)-2.9*p.vx
  const angle=turn*game.setup.wheelbase/Math.max(100,p.v**2)
  const scale=.86*(1-.91*p.v**2/(135+p.v**2))
  return {steer:Math.max(-1,Math.min(1,(angle+(p.slip+.13*d.yawRate)*.65)/(game.setup.lock*scale))),
    throttle:Math.min(1,Math.max(0,.13+.5*(17-p.v))),
    brake:Math.min(.5,Math.max(0,.3*(p.v-17-.25)))}
}

test('All six direction/lane drives and one fresh replay arrive legally at the same finish',t=>{
  const prior=passIndex;t.after(()=>selectPass(prior));selectPass(15)
  const runs=[]
  for(const dir of [1,-1])for(const lane of [-1,0,1]){
    const game=new Drift(668,2)
    assert(startPass(game,'attack',dir))
    assert.equal(game.course.index,15)
    assert(activatePass(game,{throttle:.6}))
    let mid=false
    for(let tick=0;tick<28000&&!game.pass.finished;tick++){
      game.step(dt,passCommand(game,driveLane(game,lane)))
      stepPass(game)
      const p=game.player
      if(p.s>510&&p.s<1830){
        assert.equal(game.course.corridorBounds(p.s,p.x).lane,lane)
        mid=true
      }
    }
    assert(mid&&game.pass.finished&&!game.pass.invalid)
    assert.equal(game.hits,0)
    assert(game.player.s>=2400&&game.player.s<2401)
    if(dir===1&&lane===1){
      const tape=encodePass(game,{paint:0,rim:0,stripe:false})
      assert(tape&&verifyPass(tape,dir,15))
      assert(!verifyPass(tape,dir,14))
    }
    runs.push({dir,lane,ticks:game.pass.ticks,hits:game.hits,finish:game.player.s})
  }
  console.log('Eclipse runs:',runs)
})
