import test from 'node:test'
import assert from 'node:assert/strict'
import {size} from '../src/city/atlas.js'
import {City} from '../src/city/drive.js'
import {sites,contactsAt} from '../src/city/street-plan.js'
import {fenceQueryRange,streetTouches} from '../src/city/street-footprints.js'
import {StreetState} from '../src/city/street.js'

const rails=sites.filter(o=>o.kind==='railing'||o.kind==='timber'),edge=sites[9492]
const sq=x=>x*x
// Independent oracle: squared distance to the local box is convex along
// the swept centreline. Minimise numerically, not with production SAT.
function distance(o,X,Z,F,C,t){
  const x=X-F*t,z=Z+C*t
  return sq(Math.max(0,Math.abs(x*o.cs-z*o.sn)-o.w))+sq(Math.max(0,Math.abs(x*o.sn+z*o.cs)-o.d))
}
function reference(o,x,z,f,c,reach){
  let a=-reach,b=1.4
  for(let i=0;i<50;i++){
    const u=a+(b-a)/3,v=b-(b-a)/3
    if(distance(o,x,z,f,c,u)<distance(o,x,z,f,c,v))b=v
    else a=u
  }
  return distance(o,x,z,f,c,(a+b)*.5)<=.88
}
test('oblique bumper at either timber or metal fence end matches the occupied footprint, not its bounding circle',()=>{
  let state=53,inside=0,outside=0
  function r(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/2**32}
  for(let i=0;i<24000;i++){
    const o=rails[Math.floor(r()*rails.length)],a=2*Math.PI*r(),f=Math.sin(a),c=Math.cos(a)
    const x=(r()-.5)*11,z=(r()-.5)*11,reach=1.41+.65*r(),want=reference(o,x,z,f,c,reach)
    assert.equal(streetTouches(o,x,z,f,c,reach),want,[o.id,x,z,a,reach].join(','))
    if(want)inside++;else outside++
  }
  assert(inside>1000&&outside>10000)
})
test('all populated fence query cells include the far end of the fast sweep, even in wrapped coordinates',()=>{
  assert.equal(rails.length,706)
  for(const o of rails)for(const x of [-fenceQueryRange,0,fenceQueryRange])for(const z of [-fenceQueryRange,0,fenceQueryRange]){
    assert(contactsAt(o.x+x,o.z+z).includes(o))
    assert(contactsAt(o.x+x+size,o.z+z-size).includes(o))
  }
  // 5.15 m lies outside the old 5 m hard filter, but inside the high-speed
  // swept bumper at the end of the rail (not a larger static collision radius).
  const o=edge,dx=-5.15,dz=0,f=1,c=0,s=new StreetState(),t=12
  const p={x:o.x-dx,z:o.z,altitude:o.y,airY:0,v:100,mx:100,mz:0,vx:0,azimuth:Math.PI/2,
    pitchRate:0,rollRate:0,dynamics:{yawRate:0}}
  assert(reference(o,dx,dz,f,c,2.06))
  s.tick({player:p,time:t,setup:{mass:1300}},1/60)
  assert.equal(s.active.get(o.id)?.at,t)
  assert.equal(s.outgoing(t).filter(row=>row[0]===o.id).length,1)
  s.tick({player:p,time:t+.01,setup:{mass:1300}},1/60)
  assert.equal(s.active.get(o.id)?.at,t,'one wire event for the impact')
})
test('Helios drive catches the painted fence end on first contact; near-miss drive clears it',()=>{
  assert.equal(edge.kind,'railing')
  const s=Math.SQRT1_2,c=s
  for(const [offset,wantHit] of [[2.10,true],[2.40,true],[2.63,true],[2.90,false]]){
    const game=new City(1),X=edge.x+offset*c,Z=edge.z+offset*s
    assert(game.travel('solar-court',0,{x:X-6*s,z:Z+6*c,azimuth:Math.PI/4,altitude:edge.y}))
    const p=game.player
    Object.assign(p,{mx:10*s,mz:-10*c,v:10})
    Object.assign(p.dynamics,{frontWheel:10,rearWheel:10,longitudinal:10})
    let contact
    for(let i=0;i<160;i++){
      game.step(1/120,{throttle:.3})
      const progress=(p.x-X)*s-(p.z-Z)*c
      if(game.streets.active.has(edge.id)){contact=progress;break}
      if(progress>3.7)break
    }
    assert.equal(contact!==undefined,wantHit)
    if(wantHit)assert(contact<0,'bumper must reach the end before the axle passes it')
  }
})
