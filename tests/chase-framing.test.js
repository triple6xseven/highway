import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {ChaseMount,cityChaseBearing} from '../src/chase-mount.js'
import {elevation,meetSpots} from '../src/city/atlas.js'
import {boomLength} from '../src/city/walls.js'
import {insideSolid} from '../src/city/blocks.js'
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x))

test('at 198 km/h the body stays in frame on phone through a flick, a full spin, and a direction wrap',t=>{
  const dt=1/60,yawLimit=.31-.15*.90
  for(const [w,h] of [[896,414],[390,844]]){
    const c=new PerspectiveCamera(56,w/h,.23,915),rig=new ChaseMount(),g={time:0,city:true,player:{x:0,z:0,s:0,v:55,roll:0,dynamics:{ax:0,ay:0}}}
    const p=g.player,q=new Vector3(),target=new Vector3();let maxLag=0,lo=1,hi=0,top=1,bottom=0
    for(let i=0;i<300;i++){
      const sec=i*dt;p.heading=angle(2.85+.36*Math.sin(2.4*sec));p.slip=angle(2.8*sec);p.azimuth=angle(p.heading+p.slip)
      p.dynamics.ay=10*Math.sin(4*sec);p.dynamics.ax=7*Math.cos(3*sec);g.time+=dt
      const native=p.azimuth-.44*Math.sin(p.slip),guide=cityChaseBearing(p,native)
      rig.update(g,dt,guide,0,w,h);maxLag=Math.max(maxLag,Math.abs(angle(rig.yaw-guide)))
      const bearing=rig.yaw+rig.shoulder/7,sn=Math.sin(bearing),cs=Math.cos(bearing),length=(w<h?7.53:6.14)-.32+rig.distance+rig.portraitReach
      const height=(w<h?2.78:2.32)-.28+rig.height,ahead=5+1.6*rig.pace.value
      c.fov=(w<h?64:53)+2.5+rig.lens;c.position.set(-length*sn,height,length*cs);c.lookAt(target.set(ahead*sn,.91,-ahead*cs));c.rotateZ(rig.horizon);c.updateProjectionMatrix();c.updateMatrixWorld()
      // Conservative 2.0 × 4.5 m car box, tip of bumper to rear spoiler.
      const sy=Math.sin(p.azimuth),cy=Math.cos(p.azimuth)
      for(const x of [-1,1])for(const z of [-2.25,2.25])for(const y of [.15,1.35]){
        q.set(x*cy-z*sy,y,x*sy+z*cy).project(c);const u=(1+q.x)/2,v=(1-q.y)/2;lo=Math.min(lo,u);hi=Math.max(hi,u);top=Math.min(top,v);bottom=Math.max(bottom,v)
      }
    }
    t.diagnostic(`${w}×${h}: car x=[${lo.toFixed(3)},${hi.toFixed(3)}], y=[${top.toFixed(3)},${bottom.toFixed(3)}], lag ${(maxLag*180/Math.PI).toFixed(2)}°`)
    assert(maxLag<=yawLimit);assert(lo>.035&&hi<.965&&top>.2&&bottom<.95)
  }
})

test('extended and shifted cinematic boom still stops outside both real Solar Court gateposts',()=>{
  const m=meetSpots.find(s=>s.id==='solar-court'),z=m.z-16.5,y=elevation(m.x,z)
  const p={x:m.x,z:z-3,s:0,v:55,roll:0,dynamics:{ax:9,ay:11}},g={time:0,player:p},rig=new ChaseMount()
  for(let i=0;i<120;i++){g.time+=1/60;rig.update(g,1/60,0,0,896,414)}
  const bearing=rig.yaw+rig.shoulder/7,sn=Math.sin(bearing),cs=Math.cos(bearing),desired=6.14-.32+rig.distance+rig.portraitReach
  assert(desired>6.8);assert(Math.abs(sn)>.03)
  for(const sign of [-1,1]){
    p.x=m.x+sign*5.9;const reach=boomLength(p,sn,cs,y+1.12,1.40,desired)
    assert(reach>1.8&&reach<3);assert(!insideSolid(p.x-reach*sn,y+1.12+reach/desired*1.40,p.z+reach*cs));assert(insideSolid(p.x-3*sn,y+1.5,p.z+3*cs),'the unclipped ray enters the actual post')
  }
  p.x=m.x;assert.equal(boomLength(p,sn,cs,y+1.12,1.40,desired),desired)
})
