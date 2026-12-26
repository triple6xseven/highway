import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {mountainRoute,routeFromPose,globalPassSuffix,passStorageKey} from '../src/mountain-contract.js'
import {mountainRibbon,tougeCourse,mountainSampler,selectPass,passIndex} from '../src/touge-track.js'
import {eclipseCorridorGap,eclipseCorridorDivider,eclipseForks,eclipseBranchCenter,eclipseBranchBounds,
  eclipseSeparated,eclipseBranchHalfWidth} from '../src/course-design/eclipse-cathedral-contract.js'
import {Drift} from '../src/drift.js'
import {activatePass,encodePass,verifyPass,tougeKey,startPass,passCommand,stepPass} from '../src/touge-run.js'
import {stepSeconds as dt} from '../src/physics/version.js'
import {railContact,railReach} from '../src/physics/collision.js'
import {resetRoadCar,applyContact} from '../src/ride-contact.js'

const near=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,`${a} vs ${b}`)
const route=tougeCourse(1,15),L=2400
test('Eclipse layout3 has its own identity without consuming any old pose or timing namespace',()=>{
  const entry=mountainRoute(15)
  assert.deepEqual([entry.id,entry.name,entry.pose,entry.replay,entry.shared,entry.layout,entry.previousLayout],
    ['ridge15','Eclipse Cathedral',17,20,false,3,2])
  assert.equal(routeFromPose(15)?.id,'ridge16')
  assert.equal(routeFromPose(16)?.id,'ridge14')
  assert.equal(routeFromPose(17)?.id,'ridge15')
  assert.equal(globalPassSuffix('descent2',15),'15/layout3')
  assert.notEqual(tougeKey('attack',1,15),tougeKey('attack',1,14))
  assert.equal(passStorageKey('downhill','clear','sport',15),'highway.downhill.layout3/clear/sport/15')
  for(let i=0;i<17;i++)assert.equal(tougeCourse(1,i).divided,i===15)
})

test('Two actual divergence/merge spans, equal 19m roads, metre-correct offsets and balanced path length',()=>{
  const up=tougeCourse(-1,15),lengths=[0,0,0],previous=[null,null,null]
  const edgePrevious=Array.from({length:6},()=>null)
  let minMetric=Infinity,maxK=0,minGrade=Infinity,maxGrade=-Infinity,maxSlope=0
  for(let s=0;s<=L;s+=.5){
    const bounds=route.corridors(s)
    assert.deepEqual(up.corridors(L-s),bounds)
    assert.equal(bounds.length,eclipseSeparated(s)?3:1)
    const gap=eclipseCorridorGap(s),divider=eclipseCorridorDivider(s)
    const separated=eclipseForks.some(row=>s>row[1]&&s<row[4])
    assert.equal(eclipseSeparated(s),separated)
    maxK=Math.max(maxK,Math.abs(route.curvature(s)))
    minGrade=Math.min(minGrade,route.grade(s));maxGrade=Math.max(maxGrade,route.grade(s))
    for(const lane of [-1,0,1]){
      const i=lane+1,b=eclipseBranchBounds(s,lane),centre=eclipseBranchCenter(s,lane)
      near(centre,(b.min+b.max)*.5)
      const p=mountainSampler(15).point(s,centre,{})
      if(previous[i])lengths[i]+=Math.hypot(p.x-previous[i].x,p.z-previous[i].z)
      previous[i]=p
      if(separated){
        near(b.max-b.min,2*eclipseBranchHalfWidth)
        near(bounds[i][0],b.min);near(bounds[i][1],b.max)
        assert.equal(route.corridorBounds(s,centre).lane,lane)
        if(i>0)near(bounds[i][0]-bounds[i-1][1],2*gap)
      }else{
        assert.equal(route.corridorBounds(s,centre).lane,0)
        if(lane===-1)near(bounds[0][0],b.min)
        if(lane===1)near(bounds[0][1],b.max)
      }
      for(const [j,key,slope] of [[i*2,'min','minSlope'],[i*2+1,'max','maxSlope']]){
        const edge=mountainSampler(15).point(s,b[key],{})
        if(edgePrevious[j])assert(edge.z<edgePrevious[j].z,'road edge folds into another station')
        edgePrevious[j]=edge
        minMetric=Math.min(minMetric,1-route.curvature(s)*b[key])
        maxSlope=Math.max(maxSlope,Math.abs(b[slope]))
        const eps=.0001,d=(eclipseBranchBounds(s+eps,lane)[key]-eclipseBranchBounds(s-eps,lane)[key])/(2*eps)
        near(d,b[slope],1e-6)
      }
    }
    if(separated)near(divider,(eclipseBranchBounds(s,0).max+eclipseBranchBounds(s,1).min)*.5)
  }
  assert(minMetric>.85&&maxK<.002&&maxSlope<.34&&minGrade>-.10&&maxGrade<0)
  assert(lengths.every(length=>length>=L&&length<L*1.012))
  near(lengths[0],lengths[2],1.1)
  near(route.height(0)-route.height(L),152)
  assert.deepEqual(route.corridors(610),[[-74.5,-55.5],[-9.5,9.5],[55.5,74.5]])
  assert.deepEqual(route.corridors(1760),route.corridors(610))
  assert.deepEqual(route.corridors(1170),[[-14,14]])
  assert.deepEqual(route.corridors(0),[[-14,14]])
  for(const row of eclipseForks)for(const edge of row){
    near(eclipseCorridorGap(edge-.001),eclipseCorridorGap(edge+.001))
    for(const lane of [-1,0,1]){
      const a=eclipseBranchBounds(edge-.001,lane),b=eclipseBranchBounds(edge+.001,lane)
      near(a.max,b.max);near(a.min,b.min)
      near(a.minSlope,b.minSlope,1e-6);near(a.maxSlope,b.maxSlope,1e-6)
    }
  }
  console.log('Eclipse separated geometry:',{lengths,minMetric,maxK,maxSlope,minGrade,maxGrade})
})

test('The actual three-strip mesh has no triangles across 46m voids and closes to a seamless common deck twice',async()=>{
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
  const stations=[0,1170,2400,...eclipseForks.flatMap(row=>[...row,...row.slice(0,-1).map((s,i)=>(s+row[i+1])*.5)])]
  for(const dir of [1,-1])for(const rear of [false,true])for(const s of stations){
    const course=tougeCourse(dir,15),station=dir===1?s:L-s
    road.update(station,course,rear)
    const row=16,base=row*road.columns*3
    const xyz=(index,axis)=>road.vertices[base+index*3+axis]
    const g=eclipseCorridorGap(s),rail=Math.min(1,g/.9)
    for(let i=0;i<3;i++){
      const left=i*cols+cols/2-1,right=left+1,b=eclipseBranchBounds(s,i-1)
      near(xyz(left,0),b.min,3e-5);near(xyz(right,0),b.max,3e-5)
      near(xyz(left,1),0);near(xyz(right,1),0)
      near(xyz(left,2),0);near(xyz(right,2),0)
    }
    for(const c of [cols,cols*2]){
      // No triangle overlaps another strip. Lips terminate well before the
      // next deck; the 46m void remains 44.9m between actual full rail lips.
      near(xyz(c,0)-xyz(c-1,0),2*g-1.10*rail,3e-5)
      near(xyz(c,1),.79*rail,1e-6);near(xyz(c-1,1),.79*rail,1e-6)
    }
  }
})

test('Separated rail contact cannot tunnel; angled rails have a physical normal; recovery preserves the selected branch',()=>{
  for(const dir of [1,-1]){
    const game=new Drift(5,2)
    assert(startPass(game,'practice',dir,{index:15,preset:'sport'}))
    const p=game.player,s=dir===1?610:L-610
    for(const [from,x,want,side] of [[-65,-3,-55.5,-1],[0,70,9.5,-1],[65,2,55.5,1]]){
      Object.assign(p,{s,x,v:20,vx:x-from,yaw:0})
      game.curvature=game.course.curvature(s);game.cooldown=0
      assert(railContact(game,from))
      assert.equal(game.course.corridorBounds(p.s,p.x).lane,from===0?0:Math.sign(from))
      near(p.x,want+railReach(1,0)*side)
      const hits=game.hits
      resetRoadCar(game)
      assert.equal(p.s,s);assert.equal(game.hits,hits)
      near(p.x,from===0?0:Math.sign(from)*65)
    }
    const before=game.hits
    Object.assign(p,{s,x:8.3,yaw:0,v:20,vx:0})
    applyContact(game,{dv:0,dvx:1,dx:.58})
    assert(p.x<9.5-.94+1e-8);assert.equal(game.hits,before)
  }
  // Heading directly forward into an expanding inner wall (vx=0) used to
  // report zero approach and move the car without a real normal impulse.
  // The actual angled wall now changes BOTH velocity components without
  // changing the earned longitudinal station or injecting kinetic energy.
  for(const dir of [1,-1]){
    const game=new Drift(5,2)
    assert(startPass(game,'practice',dir,{index:15,preset:'sport'}))
    const s=dir===1?330:L-2030,p=game.player,b=game.course.corridorBounds(s,40)
    assert(b.minSlope>0)
    Object.assign(p,{s,x:b.min+1.3,v:20,vx:0,yaw:0})
    game.curvature=game.course.curvature(s)
    assert(railContact(game))
    assert.equal(p.s,s);assert.equal(game.hits,1)
    assert(p.v<20&&p.vx>0&&p.impactSpeed>4)
    assert(Math.hypot(p.v,p.vx)<20)
    assert.equal(game.course.corridorBounds(p.s,p.x).lane,1)
  }
})

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const ease=t=>{t=clamp(t,0,1);return t*t*t*(10+t*(-15+6*t))}
const forks=dir=>dir===1?eclipseForks:[...eclipseForks].reverse().map(f=>[...f].reverse().map(q=>L-q))
function target(s,dir,a,b){
  const fork=forks(dir),merge=fork[0][4]+15,split=fork[1][1]-45
  const blend=ease((s-merge)/(split-merge)),lane=(a+(b-a)*blend)*ease(s/(fork[0][1]-40))
  return eclipseBranchCenter(dir===1?s:L-s,lane)
}
// A driver supplies steering, throttle and brake only. No lane selection
// command, pose injection, dynamic width override, teleport or forced path.
function driveLane(g,dir,a,b){
  const p=g.player,d=p.dynamics,t=s=>target(s,dir,a,b)
  const k=g.course.curvature(p.s+5),factor=Math.max(.5,1-k*p.x),along=p.v/factor
  const x=t(p.s),dx=(t(p.s+.25)-t(p.s-.25))/.5,dd=(t(p.s+.25)-2*x+t(p.s-.25))/.0625
  const turn=k*p.v*p.v/factor+dd*along*along-1.10*(p.x-x)-3.4*(p.vx-dx*along)
  const angle=turn*g.setup.wheelbase/Math.max(100,p.v**2),scale=.86*(1-.91*p.v**2/(135+p.v**2))
  return {steer:clamp((angle+(p.slip+.13*d.yawRate)*.65)/(g.setup.lock*scale),-1,1),
    throttle:clamp(.13+.5*(24-p.v),0,1),brake:clamp(.3*(p.v-24-.25),0,.5)}
}
test('All nine real branch combinations in both directions drive legally and remain reproducible in recorded input',t=>{
  const prior=passIndex;t.after(()=>selectPass(prior));selectPass(15)
  const runs=[]
  for(const dir of [1,-1])for(const a of [-1,0,1])for(const b of [-1,0,1]){
    const game=new Drift(668,2)
    assert(startPass(game,'attack',dir))
    assert(activatePass(game,{throttle:.6}))
    const fork=forks(dir),visited=[0,0],maximum=[0,0]
    let maxError=0
    for(let tick=0;tick<20000&&!game.pass.finished;tick++){
      game.step(dt,passCommand(game,driveLane(game,dir,a,b)));stepPass(game)
      const p=game.player,physical=game.course.station(p.s)
      const road=game.course.corridorBounds(p.s,p.x)
      assert(p.x>=road.min&&p.x<=road.max)
      maxError=Math.max(maxError,Math.abs(p.x-target(p.s,dir,a,b)))
      for(const [i,row] of fork.entries())if(p.s>row[2]+10&&p.s<row[3]-10){
        assert(eclipseSeparated(physical))
        assert.equal(road.lane,i?b:a)
        visited[i]++
        maximum[i]=Math.max(maximum[i],Math.abs(p.x))
      }
    }
    assert(game.pass.finished&&!game.pass.invalid&&game.player.s>=L&&game.player.s<L+1)
    assert.equal(game.hits,0)
    assert(maxError<5&&visited.every(n=>n>800))
    assert((a===0?maximum[0]<1:maximum[0]>63)&&(b===0?maximum[1]<1:maximum[1]>63))
    if(a===-1&&b===1){
      const tape=encodePass(game,{paint:0,rim:0,stripe:false})
      assert(tape&&verifyPass(tape,dir,15))
      assert(!verifyPass(tape,dir,14))
    }
    runs.push({dir,choice:[a,b],ticks:game.pass.ticks,maxError,maximum})
  }
  for(const dir of [1,-1]){
    const times=runs.filter(r=>r.dir===dir).map(r=>r.ticks)
    assert(Math.max(...times)-Math.min(...times)<120,'choice creates no meaningful timing advantage')
  }
  console.log('Eclipse real choice runs:',JSON.stringify(runs))
})
