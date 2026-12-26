import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {mountainRoute,routeFromPose,globalPassSuffix} from '../src/mountain-contract.js'
import {tougeCourse,passIndex,selectPass,mountainRibbon} from '../src/touge-track.js'
import {basslineRamps} from '../src/course-design/bassline-highway.js'
import {Drift} from '../src/drift.js'
import {startPass,activatePass,encodePass,passCommand,stepPass,verifyPass,tougeKey} from '../src/touge-run.js'
import {railContact} from '../src/physics/collision.js'
import {stepSeconds as dt} from '../src/physics/version.js'
import {followRoad} from './pilot.js'

const index=16,track=tougeCourse(1,index),L=2400
const near=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,`${a} vs ${b}`)

test('Bassline is a distinct wide standalone expressway with an independent record identity',()=>{
  const entry=mountainRoute(index)
  assert.deepEqual([entry.id,entry.name,entry.pose,entry.replay,entry.layout,entry.previousLayout,entry.shared],
    ['ridge16','Bassline Highway',15,18,2,null,false])
  assert.equal(routeFromPose(index)?.id,'ridge14')
  assert.equal(routeFromPose(entry.pose),entry)
  assert.equal(globalPassSuffix('descent2',index),'16/layout2')
  assert.notEqual(tougeKey('attack',1,index),tougeKey('attack',1,11))
  assert.equal(track.halfWidth,12.4)
  assert.equal(track.divided,false)
  assert.equal(track.banked,false)
  near(track.height(0)-track.height(L),104.8)
  near(track.grade(0),track.grade(L))
  near(track.heading(0),track.heading(L))
  near(track.curvature(0),track.curvature(L))
  const sun=tougeCourse(1,11),up=tougeCourse(-1,index)
  let deltaHeading=0,deltaGrade=0,n=0,maxK=0,minGrade=Infinity,maxGrade=-Infinity,previous=track.point(0,0,{})
  for(let s=.5;s<=L;s+=.5){
    const p=track.point(s,0,{})
    assert(p.z<previous.z)
    near(Math.hypot(p.x-previous.x,p.z-previous.z),.5)
    deltaHeading+=Math.abs(track.heading(s)-sun.heading(s))
    deltaGrade+=Math.abs(track.grade(s)-sun.grade(s))
    maxK=Math.max(maxK,Math.abs(track.curvature(s)))
    minGrade=Math.min(minGrade,track.grade(s));maxGrade=Math.max(maxGrade,track.grade(s))
    assert.equal(track.tunnel(s),false);assert.equal(track.bridge(s),false)
    near(track.grade(s),-up.grade(L-s))
    near(track.height(s),up.height(L-s))
    previous=p;n++
  }
  assert(deltaHeading/n>.4&&deltaGrade/n>.03)
  assert(maxK>.004&&maxK<1/160&&minGrade>-.14&&maxGrade<.045)
  console.log('Bassline geometry:',{width:24.8,drop:104.8,minCurveRadius:1/maxK,minGrade,maxGrade,deltaHeading:deltaHeading/n,deltaGrade:deltaGrade/n})
})

test('Both physical pulse ramps have C2 edges, sit on tangents and keep contact at slow speed',()=>{
  for(const [centre,radius] of basslineRamps){
    assert(track.vertical(centre)<-.010)
    for(const s of [centre-radius,centre-radius+1,centre,centre+radius-1,centre+radius]){
      near(track.curvature(s),0)
      const eps=.0001
      near((track.height(s+eps)-track.height(s-eps))/(2*eps),track.grade(s),2e-6)
      near((track.grade(s+eps)-track.grade(s-eps))/(2*eps),track.vertical(s),2e-6)
      near(track.vertical(s+eps),track.vertical(s-eps),2e-6)
    }
  }
  for(const dir of [1,-1]){
    const game=new Drift(668,2)
    assert(startPass(game,'practice',dir,{index,preset:'sport'}))
    for(let ticks=0;game.player.s<L&&ticks<20000;ticks++){
      game.step(dt,followRoad(game,game.course.curvature,20))
      assert.equal(game.player.airborne,false)
    }
    assert(game.player.s>=L)
    assert.equal(game.hits,0)
    assert.equal(game.player.landings,0)
  }
})

test('The native ribbon spans 24.8m and rail contact shares its measured edges',async()=>{
  const {instance}=await WebAssembly.instantiate(await readFile(new URL('../public/road.wasm',import.meta.url)))
  const w=instance.exports,cols=w.columns(),rows=w.rows(),stride=cols*3
  const src=new Float32Array(w.memory.buffer,w.update(0,0,0),rows*cols*5)
  const ribbon=mountainRibbon(src,cols,rows,true)
  const width=()=>ribbon.vertices[16*stride+(cols/2)*3]-ribbon.vertices[16*stride+(cols/2-1)*3]
  for(const dir of [1,-1])for(const rear of [false,true]){
    assert(ribbon.update(400,tougeCourse(dir,index),rear))
    near(width(),24.8,1e-5)
    const game=new Drift(668,2)
    assert(startPass(game,'practice',dir,{index,preset:'sport'}))
    for(const sign of [-1,1]){
      Object.assign(game.player,{x:sign*11.12,v:20,yaw:0,vx:sign*2})
      assert.equal(railContact(game),false)
      game.player.x=sign*11.4
      assert(railContact(game))
      near(game.player.x,sign*(12.4-.36-.9))
    }
  }
  assert(ribbon.update(400,tougeCourse(1,11)))
  near(width(),17.8,1e-5)
})

// A real input-only driver. It holds 30 m/s on the bends, then accelerates
// smoothly along each authored tangent. It does not set speed/pose/grip.
function command(game){
  const q=game.course.station(game.player.s)
  let target=30
  for(const [a,b] of [[370,515],[705,835],[1355,1525],[1715,1905]])
    if(q>a&&q<b)target+=6*Math.sin(Math.PI*(q-a)/(b-a))**2
  const input=followRoad(game,game.course.curvature,target)
  input.brake=Math.min(.12,input.brake)
  return input
}
test('Five stock models complete both timed directions at express speed with 20 actual landings, all zero rail contacts',t=>{
  const prior=passIndex;t.after(()=>selectPass(prior));selectPass(index)
  const runs=[]
  for(const dir of [1,-1])for(const car of [0,2,7,31,32]){
    const game=new Drift(668,car)
    assert(startPass(game,'attack',dir))
    assert.equal(game.course.index,index)
    assert(activatePass(game,{throttle:1}))
    let flight=null,maxAir=0,maxSpeed=0,maxX=0
    const landed=[]
    for(let tick=0;tick<16000&&!game.pass.finished;tick++){
      game.step(dt,passCommand(game,command(game)));stepPass(game)
      const p=game.player
      assert(Number.isFinite(p.airY)&&Number.isFinite(p.pitch)&&Number.isFinite(p.roll))
      maxSpeed=Math.max(maxSpeed,p.v);maxAir=Math.max(maxAir,p.airY);maxX=Math.max(maxX,Math.abs(p.x))
      if(p.airborne&&flight===null)flight=game.course.station(p.s)
      else if(!p.airborne&&flight!==null){
        landed.push([flight,game.course.station(p.s)])
        flight=null
      }
    }
    assert(game.pass.finished&&!game.pass.invalid&&game.player.s>=L&&game.player.s<L+1)
    assert.equal(game.hits,0)
    assert.equal(landed.length,2)
    assert.equal(game.player.landings,2)
    assert(maxSpeed>34&&maxSpeed<37&&maxAir>.18&&maxAir<.75&&maxX<1)
    for(const [i,[start,end]] of landed.entries()){
      const [centre,radius]=basslineRamps[dir===1?i:1-i]
      assert(Math.abs(start-centre)<radius&&Math.abs(end-centre)<radius+5)
    }
    if(car===2){
      const tape=encodePass(game,{paint:0,rim:0,stripe:false})
      assert(tape&&verifyPass(tape,dir,index))
      assert(!verifyPass(tape,dir,11))
    }
    runs.push({dir,car,ticks:game.pass.ticks,maxSpeed,maxAir,maxX,landed})
  }
  console.log('Bassline timed runs:',JSON.stringify(runs))
})
