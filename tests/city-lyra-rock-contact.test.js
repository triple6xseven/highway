import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {elevation} from '../src/city/atlas.js'
import {obstacles} from '../src/city/blocks.js'
import {carved} from '../src/city/monuments.js'
import {rockContact,rockProfile} from '../src/city/rock-footprints.js'

// Independent oracle: intersect the actual painted side quads with the
// horizontal plane at the chassis underside; do not read the wall profile.
function ringsAt(b,y){
  const rings=new Map()
  carved({quad(a,c,d,e){
    if(y<a[1]||y>d[1]||a[1]===d[1])return
    const t=(y-a[1])/(d[1]-a[1])
    // Cone flanks share one apex; the central band's faces share a top level.
    const key=d[0]===e[0]&&d[2]===e[2]?d.join(':'):String(d[1])
    if(!rings.has(key))rings.set(key,[])
    rings.get(key).push([a[0]+t*(e[0]-a[0]),a[2]+t*(e[2]-a[2])])
  }},b)
  return [...rings.values()]
}

// Separating plane clearance from the painted rings to the stock bumper.
function bodyGap(b,p){
  const s=Math.sin(p.azimuth),c=Math.cos(p.azimuth)
  return Math.min(...ringsAt(b,p.altitude).map(points=>{
    const axes=[[s,-c],[c,s]]
    for(let i=0;i<points.length;i++){
      const [x,z]=points[i],[X,Z]=points[(i+1)%points.length]
      const len=Math.hypot(X-x,Z-z)
      if(len>1e-8)axes.push([(Z-z)/len,(x-X)/len])
    }
    return Math.max(...axes.map(([nx,nz])=>{
      const dots=points.map(([x,z])=>(x-p.x)*nx+(z-p.z)*nz)
      const reach=2.245*Math.abs(nx*s-nz*c)+1.005*Math.abs(nx*c+nz*s)+.135
      return Math.max(Math.min(...dots),-Math.max(...dots))-reach
    }))
  }))
}

for(const id of [543,571])for(const speed of [8,50]){
  test('Lyra rock '+id+' contacts the painted face at '+speed+' m/s',()=>{
    const b=obstacles[id],game=new City(173,0,'sport'),p=game.player
    assert.deepEqual([b.area,b.kind],[6,'rock'])
    const azimuth=.8,s=Math.sin(azimuth),c=Math.cos(azimuth),x=b.x-s*18,z=b.z+c*18
    assert.ok(game.travel('orbital',0,{x,z,azimuth,altitude:elevation(x,z)}))
    Object.assign(p,{v:speed,mx:s*speed,mz:-c*speed})
    Object.assign(p.dynamics,{frontWheel:speed,rearWheel:speed,longitudinal:speed})
    const warps=game.warps
    for(let i=0;i<150&&!game.hits;i++){
      game.step(1/120,{throttle:speed===8?Math.max(0,Math.min(1,(8-p.v)*.41)):0})
    }
    assert.equal(game.hits,1,'must not tunnel through the rock')
    assert.equal(game.streets.total,0,'no intervening street object')
    assert.equal(game.warps,warps)
    assert.ok(p.impactSpeed>speed*.85)
    const gap=bodyGap(b,p)
    assert.ok(Math.abs(gap)<.04,'distance from the painted contact planes: '+gap+' m')
  })
}

test('A projecting five-sided Lyra spur stays solid outside the central rock',()=>{
  const b=obstacles[563],y=b.y+b.h*.98
  const [core,...spurs]=ringsAt(b,y)
  assert.equal(core.length,8)
  const p=rockProfile(b),coreOnly={...p,spurs:null}
  const out={}
  assert.ok(spurs.some(ring=>{
    const x=ring.reduce((sum,v)=>sum+v[0]-b.x,0)/ring.length
    const z=ring.reduce((sum,v)=>sum+v[1]-b.z,0)/ring.length
    return !rockContact(out,coreOnly,b,y,x,z,0,1,.05,.05,.01)&&
      rockContact(out,p,b,y,x,z,0,1,.05,.05,.01)
  }),'an elevated painted spur must still catch a body')
})
