import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createHash} from 'node:crypto'
import sunline from '../src/course-design/sunline.js'
import {paintSunline} from '../src/course-design/sunline-forms.js'
import {sunlineScenes} from '../src/course-design/sunline-coast.js'
import {mountainRoute,tougeLength} from '../src/mountain-contract.js'
import {mountainSampler,tougeCourse,mountainRibbon,selectPass} from '../src/touge-track.js'
import {Drift} from '../src/drift.js'
import {startPass,activatePass,passCommand,stepPass,encodePass,verifyPass,tougeKey} from '../src/touge-run.js'
import {followRoad} from './pilot.js'
import {railContact} from '../src/physics/collision.js'
import {stepSeconds} from '../src/physics/version.js'

const index=11
const route=mountainRoute(index)
const down=tougeCourse(1,index)
const salt=tougeCourse(1,8)
const digest=x=>createHash('sha256').update(x).digest('hex')

test('Sunline is a new bounded open 2.4 km solo layout',()=>{
  assert.equal(route.id,'ridge11')
  assert.equal(route.shared,false)
  assert.equal(route.layout,sunline.revision)
  assert(tougeKey('attack',1,index)!==tougeKey('attack',1,8))
  assert.equal(down.length,tougeLength)
  assert.equal(down.halfWidth,8.9)
  assert.equal(salt.halfWidth,6.4)
  assert.equal(down.height(0)-down.height(down.length),43.2)
  assert.equal(down.grade(0),down.grade(down.length))
  assert.equal(down.heading(0),down.heading(down.length))
  assert.equal(down.curvature(0),down.curvature(down.length))
  let maxCurvature=0,minGrade=Infinity,maxGrade=-Infinity,maxRise=0,minSegment=Infinity,difference=0
  let before=down.point(0,0,{})
  const reached=new Set()
  for(let s=.5;s<=down.length;s+=.5){
    const c=down.curvature(s),g=down.grade(s),here=down.point(s,0,{})
    const d=Math.hypot(here.x-before.x,here.z-before.z)
    minSegment=Math.min(minSegment,d)
    maxRise=Math.max(maxRise,Math.abs(here.y-before.y))
    maxCurvature=Math.max(maxCurvature,Math.abs(c))
    minGrade=Math.min(minGrade,g)
    maxGrade=Math.max(maxGrade,g)
    difference+=Math.abs(down.heading(s)-salt.heading(s))
    if(s<down.length)reached.add(down.section(s).name)
    assert(here.z<before.z,'one coherent forward route without self-crossing folds')
    assert(!down.tunnel(s))
    before=here
  }
  assert.equal(reached.size,8)
  assert(maxCurvature<.0061&&minGrade>-.052&&maxGrade<.014&&maxRise<.027&&minSegment>.4998)
  assert(difference/(2*tougeLength)>.22,'not the existing coastal route with new colours')
  assert((1/maxCurvature)>110,'salt sea ribbon should not fold around the inside of a bend')
  console.log(JSON.stringify({profile:{radiusM:1/maxCurvature,minGrade,maxGrade,sections:[...reached],minSegment}}))
})

test('Sunline native position ribbon and collision keep the 17.8 m footprint',()=>{
  const strips=18,across=2
  const template=new Float32Array(strips*across*5)
  for(let row=0;row<strips;row++)for(let j=0;j<across;j++)template[5*(row*across+j)+3]=j?8.4:-8.4
  const ribbon=mountainRibbon(template,across,strips,true)
  const span=()=>Math.abs(ribbon.vertices[16*across*3]-ribbon.vertices[(16*across+1)*3])
  const close=(x,y)=>assert(Math.abs(x-y)<1e-5,`${x} vs ${y}`)
  assert(ribbon.update(400,down))
  close(span(),17.8)
  assert(ribbon.update(400,tougeCourse(-1,index)))
  close(span(),17.8)
  assert(ribbon.update(400,salt))
  close(span(),12.8)
  const game=new Drift(668,1)
  assert(startPass(game,'practice',1,{index}))
  Object.assign(game.player,{x:7.55,yaw:0,v:11,vx:0})
  assert.equal(railContact(game),false)
  game.player.x=7.72
  assert(railContact(game))
  close(game.player.x,8.9-(.36+.90))
})

test('Sunline roadside artwork is finite, streamed, world-flat and lane-clear',()=>{
  const w=down.halfWidth/5.2
  const {point,heading,grade}=mountainSampler(index)
  const edgeVertices=new Map()
  let maxFaces=0,maxChunkFaces=0,maxChunkVertices=0,maxLights=0,totalFaces=0,entryAboveRoad=0
  for(let first=0;first<tougeLength;first+=120){
    let origin={},angle=0,g=0
    const xyz=[],water=[],faces=[],lights=[]
    const near=[false,false]
    let chunkFaces=0,chunkVertices=0
    function anchor(s,out){
      assert(s>=first&&s<=first+120)
      angle=heading(s);g=grade(s);point(s,0,origin)
      if(out)Object.assign(out,origin)
      return g
    }
    const here=(x,y,z)=>[origin.x+x*w*Math.cos(angle)+z*Math.sin(angle),origin.y+y+g*z,
      origin.z+x*w*Math.sin(angle)-z*Math.cos(angle)]
    function v(x,y,z,c,m){
      assert(Math.abs(x*w)>8.88||y<-1.55||y>5.8,'scenery vertex inside the driving envelope')
      assert(Number.isInteger(c)&&(m===undefined||Number.isFinite(m)))
      if(!first&&Math.abs(x*w)<35&&y>5)near[x<0?0:1]=true
      return xyz.push(here(x,y,z))-1
    }
    function tri(a,b,c){faces.push([a,b,c])}
    function box(x,y,z,b,h,d,c){
      assert(Number.isFinite(x)&&Number.isFinite(y))
      for(const a of [-1,1])for(const v of [-1,1])for(const k of [-1,1]){
        const xx=(x+a*b*.5)*w,yy=y+v*h*.5
        assert(Math.abs(xx)>8.88||yy<-1.55||yy>5.8,'scenery inside the driving envelope')
        if(!first&&Math.abs(xx)<35&&yy>5)near[xx<0?0:1]=true
        assert(here(xx/w,yy,z+k*d*.5).every(Number.isFinite))
      }
      assert(Number.isInteger(c))
      chunkFaces+=12;chunkVertices+=8
    }
    function band(a,b,x,y,X,Y){
      assert(a===first&&b===first+120&&y<0&&Y<0)
      for(const l of [x,X])assert(Math.abs(l*w)>8.87)
      chunkFaces+=12;chunkVertices+=80
    }
    paintSunline(first,first+120,w,{anchor,band,box,v,tri,glow:(x,y,z,c,r)=>lights.push([...here(x,y,z),c,r]),
      isTunnel:down.tunnel})
    assert(xyz.flat().every(Number.isFinite)&&lights.flat().every(Number.isFinite))
    assert(faces.every(x=>x.every(i=>i>=0&&i<xyz.length)))
    // The leading 160 vertices are the shared samples of an opaque sea.
    for(let i=0;i<160;i++)assert(Math.abs(xyz[i][1]+49)<1e-8)
    water.push(xyz.slice(0,10),xyz.slice(150,160))
    if(edgeVertices.has(first))assert.deepEqual(water[0],edgeVertices.get(first))
    edgeVertices.set(first+120,water[1])
    maxFaces=Math.max(maxFaces,faces.length)
    maxLights=Math.max(maxLights,lights.length)
    chunkFaces+=faces.length;chunkVertices+=xyz.length
    totalFaces+=chunkFaces
    maxChunkFaces=Math.max(maxChunkFaces,chunkFaces)
    maxChunkVertices=Math.max(maxChunkVertices,chunkVertices)
    if(!first)entryAboveRoad=near.filter(Boolean).length
  }
  assert.equal(entryAboveRoad,2,'opening has tall foreground landmarks on both banks')
  assert.equal(sunlineScenes.length,6)
  assert(sunlineScenes.every((s,i)=>s.station>=0&&s.station<tougeLength&&s.identity&&(!i||s.station>sunlineScenes[i-1].station)))
  console.log(JSON.stringify({geometry:{maxIndexedFaces:maxFaces,maxChunkFaces,maxChunkVertices,maxLights,totalFaces,entryAboveRoad}}))
  assert(maxChunkFaces<6000&&maxChunkVertices<8000&&maxLights<48,'one bounded batch per 120m section')
})

test('Stock Sunline times and replays verify both ways on three cars, no rail hits',()=>{
  const runs=[]
  selectPass(index)
  for(const direction of [1,-1])for(const variant of [0,1,29]){
    const game=new Drift(668,variant)
    assert(startPass(game,'attack',direction,{index}))
    assert(activatePass(game,{throttle:.6}))
    let lateral=0,air=0
    let command
    while(!game.pass.finished){
      const p=game.player
      if(game.pass.ticks%2===0)command=followRoad(game,game.course.curvature,19)
      game.step(stepSeconds,passCommand(game,command))
      stepPass(game)
      assert([p.s,p.x,p.v,p.airY,p.vx,p.yaw].every(Number.isFinite))
      lateral=Math.max(lateral,Math.abs(p.x));if(p.airY>1e-5)air++
      assert(game.pass.ticks<17000)
    }
    assert.equal(game.hits,0)
    assert.equal(game.warps??0,0)
    assert.equal(air,0)
    const tape=encodePass(game)
    assert(verifyPass(tape,direction,index))
    assert(!verifyPass(tape,direction,8))
    runs.push({direction,variant,ticks:game.pass.ticks,maxOffsetM:lateral,air,score:game.score,sha256:digest(tape)})
  }
  console.log(JSON.stringify({runs}))
})
