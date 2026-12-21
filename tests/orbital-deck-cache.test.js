import test from 'node:test'
import assert from 'node:assert/strict'
import {orbitalContact,orbitalAir} from '../src/physics/orbital-contact.js'
import {tougeCourse} from '../src/touge-track.js'
import {stepSeconds} from '../src/physics/version.js'

// Exercise the departure/arrival pair just as driveCourse does, including a
// rail separation or teleport between consecutive ticks. Each read is checked
// against the full, uncached sampler (not another cached simulation).
test('banked physics reuses only identical contact coordinates from its own course',()=>{
  let reads=0,route=tougeCourse(1,14),index=14
  const wrapper=()=>({get index(){return index},surface(s,x,out){reads++;return route.surface(s,x,out)}})
  const one=wrapper(),two=wrapper()
  const ride=()=>({p:{s:1800,x:.81,v:8,vx:.42,yaw:.13,airborne:false,airPitch:0,dynamics:{}},road:{}})
  const a=ride(),b=ride()
  function departure(r,course,count){
    const was=reads;orbitalContact(course,r.p,r.road)
    assert.equal(reads-was,count)
    assert.deepEqual(r.road.deck,route.surface(r.p.s,r.p.x,{}))
  }
  function arrive(r,course,count){
    const was=reads;orbitalAir(r.p,course,r.road,stepSeconds)
    assert.equal(reads-was,count)
  }
  departure(a,one,1)
  a.p.s+=.26
  arrive(a,one,1);departure(a,one,0)
  arrive(a,one,0) // motionless on precisely the same plane
  departure(b,one,1)
  b.p.s+=.52;arrive(b,one,1)
  departure(a,one,0)
  a.p.x+=.001;departure(a,one,1) // rail moved only the lateral contact
  a.p.s=0;departure(a,one,1) // restart
  a.p.x=-0;departure(a,one,1)
  a.p.x=0;departure(a,one,1) // preserve even signed zero in normals
  route=tougeCourse(-1,14)
  departure(a,two,1)
  route=tougeCourse(-1,0);index=0
  departure(a,two,1) // mutable selected-course facade, same identity
})
