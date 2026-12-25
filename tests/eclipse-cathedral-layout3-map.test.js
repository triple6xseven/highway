import test from 'node:test'
import assert from 'node:assert/strict'
import {cathedralDiagram} from '../src/eclipse-cathedral-map.js'
import {mountainCard} from '../src/mountain-cards.js'
import {mountainSampler,passes,tougeLength} from '../src/touge-track.js'
import {eclipseIndex,eclipseForks,eclipseBranchCenter} from '../src/course-design/eclipse-cathedral-contract.js'
const xy=text=>text.split(',').map(Number)
const points=text=>text.split(' ').map(xy)

test('both route-map sizes show two real forks, six bounded branch paths and connected plazas',()=>{
  const sizes=[[480,130,16,17,5],[120,32,4,3,20]]
  for(const [w,h,px,py,step] of sizes){
    const map=cathedralDiagram(w,h,px,py,step)
    assert.equal(map.branches.length,6)
    assert.equal(map.markers.length,5)
    assert.equal(new Set(map.branches.map(b=>b.color)).size,3)
    const paths=[map.line,...map.branches.map(b=>b.points)].map(points)
    for(const chain of paths)for(const [x,y] of chain){
      assert(Number.isFinite(x+y));assert(x>=px-.01&&x<=w-px+.01&&y>=py-.01&&y<=h-py+.01)
    }
    const route=mountainSampler(eclipseIndex)
    // Recover the common affine map from the centreline samples and then
    // independently project the actual left/right world centres at the
    // prescribed full-separation station. The branch shapes are not
    // guessed coordinates and cannot silently turn into parallel stripes.
    const S=[...new Set([0,tougeLength,600,1200,1800,...Array.from({length:Math.ceil(tougeLength/step)},(_,i)=>i*step)])].sort((a,b)=>a-b)
    const line=paths[0],world=S.map(s=>route.point(s,0,{}))
    const extreme=axis=>world.reduce((i,p,j)=>Math.abs(p[axis]-world[0][axis])>Math.abs(world[i][axis]-world[0][axis])?j:i,0)
    const iz=extreme('z'),ix=extreme('x')
    const zx=(line[iz][0]-line[0][0])/(world[iz].z-world[0].z)
    const xyScale=(line[ix][1]-line[0][1])/(world[ix].x-world[0].x)
    const project=p=>[line[0][0]+zx*(p.z-world[0].z),line[0][1]+xyScale*(p.x-world[0].x)]
    for(let i=0;i<eclipseForks.length;i++){
      const group=paths.slice(1+i*3,1+i*3+3),[widen,split,full,merge,join,narrow]=eclipseForks[i]
      for(const path of group){assert.deepEqual(path[0],group[1][0]);assert.deepEqual(path.at(-1),group[1].at(-1))}
      const stations=[...new Set([widen,narrow,split,full,merge,join,...Array.from({length:Math.ceil((narrow-widen)/step)},(_,n)=>widen+n*step)])].sort((a,b)=>a-b)
      const k=stations.indexOf(full),coords=[]
      for(let lane=-1;lane<=1;lane++){
        const expected=project(route.point(full,eclipseBranchCenter(full,lane),{})),actual=group[lane+1][k]
        assert(Math.hypot(expected[0]-actual[0],expected[1]-actual[1])<.08)
        coords.push(actual)
      }
      assert(Math.hypot(coords[0][0]-coords[2][0],coords[0][1]-coords[2][1])>2,'Even the small card must show distinctly separated roads')
    }
    assert.equal(cathedralDiagram(w,h,px,py,step),map)
  }
  const card=mountainCard(eclipseIndex,passes[eclipseIndex][1],'unused')
  assert.equal(card.branches.length,6)
  assert.equal(card.line,cathedralDiagram(120,32,4,3,20).line)
  assert.throws(()=>cathedralDiagram(120,32,4,3,0),RangeError)
})
