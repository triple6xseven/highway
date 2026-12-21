import test from 'node:test'
import assert from 'node:assert/strict'
import route,{lanternRestMarks,lanternTarn} from '../src/course-design/lantern-rest.js'
import {paintLanternRest} from '../src/course-design/lantern-rest-forms.js'
import {tougeLength,tougeHalfWidth} from '../src/touge-track.js'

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
test('mirror tarn is flat, advances seamlessly across streamed sections and stays outside the road',()=>{
  assert.equal(tougeLength,2400)
  const sections=[1440,1560,1680,1800].map(s=>scenery(s))
  const flat=x=>x.vertices.filter(p=>Math.abs(p.y-lanternTarn.height)<1e-10)
  assert(sections.every(x=>flat(x).length>4))
  for(let i=1;i<sections.length;i++){
    const at=1440+120*i
    const cross=x=>flat(x).filter(p=>p.station===at).map(p=>p.x).sort((a,b)=>a-b)
    assert.deepEqual(cross(sections[i-1]),cross(sections[i]))
    assert.equal(cross(sections[i]).length,2)
  }
  let glowCount=0
  for(const {vertices,faces,boxes,halos} of sections){
    for(const {x,y,station} of vertices){
      assert([x,y,station].every(Number.isFinite))
      assert(x>tougeHalfWidth+7,'No lake art on the timed ribbon')
    }
    for(const face of faces)assert(face.every(i=>i>=0&&i<vertices.length))
    for(const {x,w} of boxes)assert(x-w*.5>tougeHalfWidth+7)
    for(const {x,size} of halos)assert(x>tougeHalfWidth+7&&size<1)
    assert(faces.length<230,'Bound static mesh work per section')
    glowCount+=halos.length
  }
  assert.equal(glowCount,3,'Only the three moored lanterns emit sprites')
  assert.deepEqual(scenery(1320),{vertices:[],faces:[],boxes:[],halos:[]})
})

test('Lantern Rest opening has close pine silhouettes and restrained amber lamps',()=>{
  const entry=scenery(0),trees=scenery(240),empty=scenery(1320)
  assert(entry.faces.length>80&&entry.halos.length===1)
  assert(trees.faces.length>100&&trees.halos.length===0)
  assert(trees.vertices.every(({x})=>Math.abs(x)>tougeHalfWidth+7))
  assert(empty.faces.length===0&&empty.halos.length===0,'Leave the quiet approach to the tarn open')
})
