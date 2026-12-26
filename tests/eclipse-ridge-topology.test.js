import test from 'node:test'
import assert from 'node:assert/strict'
import {eclipseRidgeTopology as t,eclipseRidgeLayout as layout,eclipseRidgePoseTolerance as round} from '../src/city/eclipse-ridge-topology.js'
import {eclipseForks,eclipseBranchBounds,eclipseCorridorBounds,eclipseCorridors,eclipseCorridorGap,eclipseHalfWidth,eclipseSharedHalfWidth} from '../src/course-design/eclipse-cathedral-contract.js'
import {mountainSampler,tougeHalfWidth} from '../src/touge-track.js'
import {approach,crest,end,mouthFlareEnd,mouthFlareSlope,returnGate} from '../src/city/climbs.js'

const near=(a,b,eps=1e-10)=>assert(Math.abs(a-b)<=eps,`${a} != ${b} (epsilon ${eps})`)
const linked=d=>crest-d
const intervals=(...rows)=>rows.map(({min,max})=>[min,max])
const sampler=mountainSampler(15)

test('Native endpoint contract is continuous, bounded and cannot wrap the authored panorama into a City terminal',()=>{
  assert.deepEqual([layout.approach,layout.crest,layout.end,layout.streetHalfWidth,layout.flareEnd,layout.flareSlope],
    [approach,crest,end,tougeHalfWidth,mouthFlareEnd,mouthFlareSlope])
  assert.equal(t.index,15);assert.equal(t.stripCount,3);assert(Object.isFrozen(t))
  const {flareEnd,tunnelEnd,capWidenLength,capHalfWidth}=layout
  near(t.outerWidth(0),tougeHalfWidth+mouthFlareEnd*mouthFlareSlope)
  for(const d of [flareEnd,flareEnd+1,60,tunnelEnd])near(t.outerWidth(d),tougeHalfWidth)
  near(t.outerWidth(approach),eclipseSharedHalfWidth)
  near(t.outerWidth(crest),eclipseSharedHalfWidth)
  near(t.outerWidth(crest+capWidenLength),capHalfWidth)
  near(t.outerWidth(end),capHalfWidth)
  const start=t.bounds(approach,0),finish=t.bounds(crest,0)
  assert.equal(start.station,2400);assert.equal(finish.station,0)
  assert.equal(t.bounds(approach-.01,0).station,null)
  assert.equal(t.bounds(crest+.01,0).station,null)
  for(const d of [tunnelEnd,approach,crest,crest+capWidenLength]){
    const a=t.bounds(d-.001,0),b=t.bounds(d+.001,0)
    near(a.min,b.min,1e-8);near(a.max,b.max,1e-8)
    near(a.minSlope,b.minSlope,1e-6);near(a.maxSlope,b.maxSlope,1e-6)
  }
  // The old left return lens and its 2.4m parked clearance fit beyond
  // the timed line; Retry's 9m run-up is on the terminal, not a new lap.
  const off=Math.abs(returnGate.side)+returnGate.radius+2.4
  assert(t.contains(returnGate.d,off));assert(t.contains(returnGate.d,-off))
  for(const side of [-7.35,-2.45,2.45,7.35])assert(t.contains(crest+9,side,2.4))
  for(const d of [-1,NaN,Infinity,end+.001]){
    const out={sentinel:1}
    assert.equal(t.bounds(d,0,out),undefined);assert.equal(t.strip(d,0,out),undefined)
    assert.equal(t.outerWidth(d),undefined);assert.equal(t.safeOffset(d,0),undefined)
    assert.equal(t.contains(d,0),false);assert.deepEqual(out,{sentinel:1})
  }
})

test('All 5133 half-metre native rows retain three independent strips, exact handedness, rail joins and outer envelope',()=>{
  const strips=[{},{},{}],out={},expected={}
  for(let d=0;d<=end;d+=.5){
    const s=d>=approach&&d<=crest?linked(d):null
    for(let i=0;i<3;i++){
      const lane=i-1,row=t.strip(d,lane,strips[i])
      assert.equal(row,strips[i]);assert.equal(row.lane,lane);assert.equal(row.station,s)
      assert(row.min<row.max)
      if(s!==null){
        eclipseBranchBounds(s,-lane,expected)
        near(row.min,-expected.max);near(row.max,-expected.min)
        near(row.minSlope,expected.maxSlope);near(row.maxSlope,expected.minSlope)
        near(row.gap,eclipseCorridorGap(s))
      }else{
        near(row.gap,0);assert.equal(row.splitId,-1)
      }
      near(row.minRailScale,i===0?1:Math.min(1,row.gap/.9))
      near(row.maxRailScale,i===2?1:Math.min(1,row.gap/.9))
      if(i)near(row.min-strips[i-1].max,2*row.gap)
      assert(t.contains(d,(row.min+row.max)*.5))
    }
    near(t.outerWidth(d),strips[2].max);near(-t.outerWidth(d),strips[0].min)
    if(s!==null){
      const physical=eclipseCorridors(s).map(([min,max])=>[-max,-min]).reverse()
      const city=strips[1].gap>0?intervals(...strips):[[strips[0].min,strips[2].max]]
      assert.equal(city.length,physical.length)
      for(let i=0;i<city.length;i++){near(city[i][0],physical[i][0]);near(city[i][1],physical[i][1])}
    }
    assert(t.outerWidth(d)<=eclipseHalfWidth+1e-10)
    if(strips[1].gap>0){
      for(let i=0;i<2;i++){
        const a=strips[i].max,b=strips[i+1].min,x=(a+b)*.5
        if(b>a+1e-10)assert(!t.contains(d,x),'gap must not be a road at '+d)
      }
      for(const row of strips){
        const select=t.bounds(d,(row.min+row.max)*.5,out)
        assert.equal(select,out);assert.equal(select.lane,row.lane)
        assert.deepEqual(intervals(select),intervals(row))
        const source=eclipseCorridorBounds(s,-(row.min+row.max)*.5,expected)
        near(select.min,-source.max);near(select.max,-source.min)
      }
    }else{
      const shared=t.bounds(d,(strips[2].min+strips[2].max)*.5,out)
      near(shared.min,strips[0].min);near(shared.max,strips[2].max)
      assert.equal(shared.lane,0);assert.equal(shared.splitId,-1)
      assert.equal(shared.minRailScale,1);assert.equal(shared.maxRailScale,1)
      assert(t.contains(d,strips[0].max));assert(t.contains(d,strips[1].max))
    }
  }
  // Counterexample formerly accepted by sideAt/validLocation/deckSteps.
  const d=linked(599)
  assert.deepEqual([-1,0,1].map(lane=>{const {min,max}=t.strip(d,lane);return [min,max]}),
    [[-74.5,-55.5],[-9.5,9.5],[55.5,74.5]])
  assert.equal(t.outerWidth(d),74.5)
  assert.equal(t.contains(d,32.5),false);assert.equal(t.contains(d,-32.5),false)
  assert.equal(t.safeOffset(d,32.5),undefined);assert.equal(t.safeOffset(d,-32.5),undefined)
})

test('Every fork and join is continuous in native d; split IDs and derivatives do not depend on direction or global route selection',()=>{
  const eps=.0001
  for(const [id,fork] of eclipseForks.entries()){
    for(const s of fork){
      const d=linked(s)
      for(const lane of [-1,0,1]){
        const a=t.strip(d-eps,lane),b=t.strip(d+eps,lane),center=t.strip(d,lane)
        near(a.min,b.min,1e-7);near(a.max,b.max,1e-7)
        near(a.minSlope,b.minSlope,1e-6);near(a.maxSlope,b.maxSlope,1e-6)
        near((b.min-a.min)/(2*eps),center.minSlope,1e-7)
        near((b.max-a.max)/(2*eps),center.maxSlope,1e-7)
      }
    }
    const [widen,split,full,merge,join,narrow]=fork
    for(const s of [widen,split,join,narrow])assert.equal(t.bounds(linked(s),0).splitId,-1)
    for(const s of [split+1,full,merge,join-1])assert.equal(t.bounds(linked(s),0).splitId,id)
    for(const s of [(split+full)/2,(merge+join)/2]){
      const d=linked(s)
      for(const lane of [-1,0,1]){
        const a=t.strip(d-eps,lane),b=t.strip(d+eps,lane),center=t.strip(d,lane)
        near((b.min-a.min)/(2*eps),center.minSlope,1e-7)
        near((b.max-a.max)/(2*eps),center.maxSlope,1e-7)
      }
    }
  }
  for(let d=0;d<=end;d+=.25){
    const r=t.strip(d,1),l=t.strip(d,-1)
    near(l.min,-r.max);near(l.max,-r.min)
    near(l.minSlope,-r.maxSlope);near(l.maxSlope,-r.minSlope)
  }
})

test('Motion bounds select a previous occupied branch and permit re-selection only on a shared plaza',()=>{
  // At the immediately subsequent wide slice, the old absolute side is
  // nearer the middle branch. Holding a branch is derived from the previous
  // row; no persistent lane enum or post-displacement selection is needed.
  for(const lane of [-1,1])for(const [id,[,split,full,merge,join]] of eclipseForks.entries()){
    for(const [a,b] of [[split+1,full],[join-1,merge]]){
      const d0=linked(a),d1=linked(b),r=t.strip(d0,lane),side=(r.min+r.max)*.5
      assert.equal(t.bounds(d0,side).lane,lane)
      const naive=t.bounds(d1,side)
      assert.equal(naive.lane,0,'old absolute side would choose middle')
      const next=t.motionBounds(d0,side,d1)
      assert.equal(next.splitId,id);assert.equal(next.lane,lane)
      assert.deepEqual(intervals(next),intervals(t.strip(d1,lane)))
      const row=t.motionBounds(d1,(next.min+next.max)*.5,linked(join))
      assert.equal(row.splitId,-1);assert.equal(row.lane,0)
      assert(t.contains(linked(join),0))
    }
  }
  assert.equal(t.motionBounds(NaN,0,approach),undefined)
  assert.equal(t.motionBounds(approach,NaN,crest),undefined)
})

test('Strict union and bounded wire tolerance never admit the gap or recover into another branch',()=>{
  for(const s of [599,1760]){
    const d=linked(s)
    for(const lane of [-1,0,1]){
      const {min,max}=t.strip(d,lane),centre=(min+max)*.5
      assert(t.contains(d,min));assert(t.contains(d,max))
      const outward=lane<0?min-1e-3:max+1e-3
      assert(!t.contains(d,outward))
      assert(t.contains(d,outward,0,round))
      assert(!t.contains(d,lane<0?min-round-.001:max+round+.001,0,round))
      assert(!t.contains(d,outward,0,round+.001),'caller may not enlarge rounding authority')
      assert(!t.contains(d,min,2.4));assert(t.contains(d,centre,2.4))
      near(t.safeOffset(d,centre),centre)
      near(t.safeOffset(d,centre,-100),min+2.4)
      near(t.safeOffset(d,centre,100),max-2.4)
      assert(t.contains(d,t.safeOffset(d,centre,100),2.4))
      assert.equal(t.safeOffset(d,outward),undefined)
      near(t.safeOffset(d,outward,0,2.4,round),centre)
      assert.equal(t.safeOffset(d,centre,0,(max-min)*.5+.01),undefined)
      assert.equal(t.safeOffset(d,centre,NaN),undefined)
    }
    for(const side of [-32.5,32.5]){
      assert(!t.contains(d,side,0,round));assert.equal(t.safeOffset(d,side,1.65,2.4,round),undefined)
    }
  }
  for(const side of [NaN,Infinity,-Infinity]){
    assert(!t.contains(approach,side));assert.equal(t.bounds(approach,side),undefined)
    assert.equal(t.safeOffset(approach,side),undefined)
  }
  assert.equal(t.strip(approach,2),undefined)
  assert.equal(t.contains(approach,0,-1),false)
  assert.equal(t.contains(approach,0,0,NaN),false)
  assert.equal(t.safeOffset(approach,0,0,-1),undefined)
})

test('Edge normals include the real longitudinal component and remain orthogonal to both mirrored City world tangents',()=>{
  let minMetric=Infinity,maxLong=0,maxDot=0
  for(const [,split,full,merge,join] of eclipseForks){
    for(const s of [split+13,(split+full)/2,full+20,merge-20,(merge+join)/2,join-13]){
      const d=linked(s),k=sampler.curvature(s),theta=sampler.heading(s)
      for(const lane of [-1,0,1])for(const sign of [-1,1]){
        const row=t.strip(d,lane),centre=(row.min+row.max)*.5,normal=t.edge(d,centre,sign,k)
        assert.deepEqual(normal,t.edgeForBounds(row,sign,k))
        near(Math.hypot(normal.normalSide,normal.normalForward),1)
        near(normal.normalForward*normal.metric+normal.normalSide*normal.slope,0)
        minMetric=Math.min(normal.metric,minMetric);maxLong=Math.max(Math.abs(normal.normalForward),maxLong)
        for(const dir of [-1,1]){
          const T=[-dir*Math.sin(theta),dir*Math.cos(theta)],U=[-T[1],T[0]]
          const N=[U[0]*normal.normalSide+T[0]*normal.normalForward,U[1]*normal.normalSide+T[1]*normal.normalForward]
          const pos=d=>{
            const edge=t.strip(d,lane),x=sign<0?edge.min:edge.max,q=sampler.point(linked(d),-x,{})
            // Mirror the same real authored centerline/offset geometry into
            // City coordinates. Origin translation is irrelevant to normal.
            return [dir*q.x,dir*q.z]
          }
          const a=pos(d-.01),b=pos(d+.01),dx=(b[0]-a[0])/.02,dz=(b[1]-a[1])/.02
          const dot=Math.abs(N[0]*dx+N[1]*dz)
          maxDot=Math.max(dot,maxDot);assert(dot<.002)
        }
      }
    }
  }
  assert(minMetric>.85);assert(maxLong>.29)
  // Exact negative control from the generic City strip audit.
  const d=linked(330),row=t.bounds(d,42),normal=t.edgeForBounds(row,-1,sampler.curvature(330))
  near(row.min,32.5);near(row.max,51.5);near(row.minSlope,-.3317307692307692)
  near(normal.metric,1.046875);near(normal.normalForward,-.3317307692307692/Math.hypot(1.046875,.3317307692307692))
  assert.equal(t.edge(approach,0,0,0),undefined)
  assert.equal(t.edge(d,42,1,-1),undefined,'self-folding edge rejected')
  assert.equal(t.edge(d,42,1,NaN),undefined)
  // No phantom authored curvature in either straight City terminal.
  near(t.edge(110,0,1,10).metric,1);near(t.edge(crest+8,0,-1,10).metric,1)
  console.log('Eclipse native topology edge proof',JSON.stringify({minMetric,maxLong,maxDot}))
})
