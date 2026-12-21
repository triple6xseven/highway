import test from 'node:test'
import assert from 'node:assert/strict'
import route,{lanternRestMarks,lanternTarn} from '../src/course-design/lantern-rest.js'
import {paintLanternRest} from '../src/course-design/lantern-rest-forms.js'
import {tougeLength} from '../src/touge-track.js'

test('Lantern Rest is a continuous downhill with settled parallel entry and exit',()=>{
  const length=2400
  assert.deepEqual(route.headings.slice(0,2),[[0,0],[72,0]])
  assert.deepEqual(route.headings.slice(-2),[[2330,0],[length,0]])
  let extremeTurn=0
  for(let i=1;i<route.headings.length;i++){
    const [a,p]=route.headings[i-1],[b,q]=route.headings[i]
    assert(b>a)
    assert(Math.max(Math.abs(p),Math.abs(q))<Math.PI/2,'Near-deck station stays monotonic down the valley')
    const curvature=1.5*Math.abs(q-p)/(b-a)
    assert(curvature*route.halfWidth<.075,'Curve does not fold the guardrail into the road')
    extremeTurn=Math.max(curvature,extremeTurn)
  }
  assert(extremeTurn>.007,'Keep the signature bends, not a straight reskin')
  assert.equal(route.halfWidth,6.4)
  assert.equal(route.vertical.drop,111)
  assert(route.vertical.crests.every(([at,span,h])=>at>=span&&at+span<length&&h<=.60))
  assert(route.sections.every(([s,title],i)=>title&&s<length&&(!i||s>route.sections[i-1][0])))
  assert(lanternRestMarks.every(([s,k])=>Math.abs(k)===1&&!route.tunnels.some(([a,b])=>a<=s&&s<b)))
  assert(route.bridges.every(([a,b])=>a%8===0&&b%8===0))
  assert(lanternTarn.from<route.bridges[0][0]&&lanternTarn.to>route.bridges[0][1])
})

function scenery(first,width=6.4/5.2){
  const vertices=[],faces=[],boxes=[],halos=[]
  let s,originY
  const roadY=s=>-.047*s+.17*Math.sin(s*.01)
  function anchor(a){s=a;originY=roadY(a)}
  paintLanternRest(first,first+120,width,{
    anchor,v(x,y,z,color,shade){
      return vertices.push({x:x*width,y:y+originY,station:s+z,color,shade})-1
    },
    tri(a,b,c){faces.push([a,b,c])},
    box(x,y,z,w,h,d,color){boxes.push({x:x*width,y:y+originY,z:s+z,w:w*width,h,d,color})},
    glow(x,y,z,color,size){halos.push({x:x*width,y:y+originY,z:s+z,color,size})},
    routePoint(s,x,out){out.y=roadY(s);return out},
    isTunnel:s=>route.tunnels.some(([a,b])=>a<=s&&s<b)
  })
  return {vertices,faces,boxes,halos}
}
const painting=Array.from({length:20},(_,i)=>scenery(i*120))

test('mirror tarn stays flat and shares exact water and bank contours across stream boundaries',()=>{
  assert.equal(tougeLength,2400)
  const sections=painting.slice(12,16)
  const flat=x=>x.vertices.filter(p=>Math.abs(p.y-lanternTarn.height)<1e-10)
  assert(sections.every(x=>flat(x).length>4))
  const boundary=(data,s,paint)=>data.vertices.filter(v=>v.station===s&&paint(v))
    .map(({x,y,color,shade})=>[x,y,color,shade]).sort((a,b)=>a[0]-b[0])
  const isFlat=p=>Math.abs(p.y-lanternTarn.height)<1e-10
  const bankInk=new Set([0x323d38,0x424e42,0x4b594b,0x344946,0x203636])
  for(let i=1;i<sections.length;i++){
    const at=1440+120*i
    const rear=sections[i-1],front=sections[i]
    assert.deepEqual(boundary(rear,at,isFlat),boundary(front,at,isFlat))
    assert.equal(boundary(rear,at,isFlat).length,2)
    const trace=p=>bankInk.has(p.color)
    assert.deepEqual(boundary(rear,at,trace),boundary(front,at,trace))
    assert.equal(boundary(rear,at,trace).length,9)
  }
  assert.equal(sections.reduce((sum,c)=>sum+c.halos.length,0),3,'The three moored lanterns, not glowing terrain')
  assert(sections[1].vertices.some(v=>v.x>32&&v.x<56&&v.y>lanternTarn.height+5),'Tree silhouettes on the mid-water islands')
  assert(sections[1].vertices.some(v=>v.x>75&&v.y>lanternTarn.height+8),'Distinct far bank silhouettes')
})

test('entry wetlands put flat water and broken branches in the actual shoulder foreground',()=>{
  const paint=new Set([0x516a60,0x304c52,0x425f60])
  const trace=(chunk,s)=>chunk.vertices.filter(v=>v.station===s&&paint.has(v.color))
    .map(({x,y,color,shade})=>[x,y,color,shade])
  const before=trace(painting[0],120),after=trace(painting[1],120)
  assert.deepEqual(before,after,'The two shallow bowls meet exactly across 120 m')
  assert.equal(after.length,6)
  assert(after.filter(([x,y])=>x<-17&&Math.abs(y+10)<1e-10).length===3)
  assert(after.filter(([x,y])=>x>17&&Math.abs(y+9.6)<1e-10).length===3)
  assert(trace(painting[0],40).some(([x,y])=>x<0&&Math.abs(y+5.7)<1e-10),'Water shows on the left first')
  assert(painting[0].vertices.some(v=>v.color===0x5a554a&&v.x<0),'Bare stems interrupt the near pine profile')
})

test('Lantern landscape puts depth on both sides of the entry and beyond the final bend',()=>{
  for(const first of [0,120,2160]){
    const detail=painting[first/120].vertices.filter(v=>v.y>-.047*v.station+3)
    for(const side of [-1,1]){
      const silhouette=detail.map(v=>v.x*side)
      assert(silhouette.some(x=>x>12&&x<25),'A shoulder tree is visible without moving the default camera')
      assert(silhouette.some(x=>x>28&&x<46),'The second row separates the near canopy and skyline')
      assert(silhouette.some(x=>x>52),'There is physical scenery beyond near shoulders')
    }
  }
  const quiet=painting[1320/120]
  assert.equal(quiet.halos.length,0,'Leave the quiet approach to the tarn free of lamps')
  assert(painting[840/120].faces.length===0,'No new scenery inside the cut')
})

test('Lantern scenic mesh is bounded, finite, indexed and clear of the active lane',()=>{
  let faces=0
  for(const {vertices,faces:section,boxes,halos} of painting){
    for(const {x,y,station} of vertices){
      assert([x,y,station].every(Number.isFinite))
      assert(Math.abs(x)>route.halfWidth+2.5,'No landscape triangles on the timed ribbon')
    }
    for(const face of section)assert(face.every(i=>i>=0&&i<vertices.length))
    for(const {x,w} of boxes)assert(Math.abs(x)-w*.5>route.halfWidth+2.5)
    for(const {x,size} of halos)assert(Math.abs(x)>route.halfWidth+2.5&&size<1)
    assert(section.length<2700,'Keep new art within a fixed streaming budget')
    faces+=section.length
  }
  assert(faces>22000&&faces<35500)
})
