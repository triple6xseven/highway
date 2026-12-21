import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {climbs,sideAt,mouthFlareEnd} from '../src/city/climbs.js'
import {elevation,size} from '../src/city/atlas.js'
import {enterRoad,mouthHeight,ridgePoint} from '../src/city/ridge-road.js'
import {deck} from '../src/city/ridge-art.js'
import {stepSeconds as dt} from '../src/physics/version.js'

const yaw=g=>g.dir===1?Math.PI:0
function go(g,pose){
  const game=new City(1,0,'sport')
  assert(game.travel(g.id,0,pose))
  return game
}
test('every connected pass bears tyres from the road or an already-entered apron and releases them on exit',()=>{
  for(const g of climbs){
    for(const start of [-2,2])for(const offset of [0,2]){
      // Positive offset on the driving side keeps this physical run out
      // of the separate shortcut lens. Do not fast-travel onto the pass.
      let x=g.x-offset*g.dir,z=g.z+g.dir*start
      const game=go(g,{x,z,altitude:elevation(x,z),azimuth:yaw(g)}),p=game.player
      p.v=12;p.mz=g.dir*12
      p.dynamics.frontWheel=p.dynamics.rearWheel=p.dynamics.longitudinal=12
      for(let tick=0;tick<800&&(p.z-g.z)*g.dir<57;tick++){
        game.step(dt,{throttle:.65})
        const d=(p.z-g.z)*g.dir
        if(d>3){
          assert.equal(p.ridge,g.pose,g.id+': unowned ascending ramp from '+start)
          assert(Math.abs(p.altitude-mouthHeight(g,d,p.x))<.035,g.id+': tyres at drawn ramp')
        }
      }
      assert(p.climb>=57&&p.climb<59&&p.hits===0,g.id+': uninterrupted climb')
    }
    const pose=ridgePoint(g,55,0)
    pose.azimuth+=Math.PI
    const game=go(g,pose),p=game.player
    p.v=14;p.mz=-g.dir*14
    p.dynamics.frontWheel=p.dynamics.rearWheel=p.dynamics.longitudinal=14
    for(let i=0;i<800&&(p.z-g.z)*g.dir>-4;i++){
      game.step(dt,{throttle:.35})
      const d=(p.z-g.z)*g.dir
      if(d<0){
        assert.equal(p.ridge,0,g.id+': clean outward release')
        assert(Math.abs(p.altitude-elevation(p.x,p.z))<.07)
      }
    }
    assert((p.z-g.z)*g.dir<=-4&&p.hits===0)
  }
})
test('terrain triangles stay below the actual asphalt mesh across the width of all eleven entry tunnels',()=>{
  for(const g of climbs){
    let faces=0
    deck({box(){},quad(a,b,c,d,ink,kind){
      if(kind!==11)return
      faces++
      // Barycentric probes of both rendered triangles, not a second copy
      // of mouthHeight. Includes near-rail edges as well as both lanes.
      for(const [p,q,r] of [[a,b,c],[a,c,d]])for(let j=0;j<=8;j++)for(let k=0;k<=8-j;k++){
        const w=1-(j+k)/8,u=j/8,v=k/8
        const x=p[0]*w+q[0]*u+r[0]*v,y=p[1]*w+q[1]*u+r[1]*v,z=p[2]*w+q[2]*u+r[2]*v
        assert(elevation(x,z)<=y+.001,g.id+': terrain above asphalt at '+x+', '+z)
      }
    }},g,0,58)
    assert.equal(faces,29)
  }
})
test('entry recovery does not claim crossing traffic, departures, airborne or out-of-lane cars',()=>{
  for(const g of climbs){
    const from=g.z+3*g.dir
    const q={x:g.x,z:g.z+4*g.dir,altitude:elevation(g.x,from),mz:10*g.dir,mx:0,ridge:0,climb:0}
    for(const mod of [{mz:-10*g.dir},{mz:.1*g.dir,mx:15},{airborne:true,airY:.3},
      {x:g.x+sideAt(4)+.3},{altitude:q.altitude+15}]){
      assert(!enterRoad({...q,...mod},from),g.id)
    }
  }
})

test('indexed mouths retain inclusive edges in both directions and across wrapped coordinates',()=>{
  for(const g of climbs)for(const d of [0,mouthFlareEnd])for(const axis of [-size,0,size]){
    const p={x:g.x+axis,z:g.z+g.dir*d-axis,altitude:mouthHeight(g,d,g.x),mx:0,mz:g.dir*12}
    assert.equal(enterRoad(p,p.z-g.dir*.2),g)
    assert.equal(p.ridge,g.pose)
    assert(p.climb===d)
  }
  for(const g of climbs){
    const d=mouthFlareEnd+1e-6
    const p={x:g.x,z:g.z+g.dir*d,altitude:mouthHeight(g,d,g.x),mx:0,mz:g.dir*12}
    assert.equal(enterRoad(p,p.z-g.dir*.2),undefined)
  }
})
