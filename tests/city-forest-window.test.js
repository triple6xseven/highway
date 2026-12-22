import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Plane,Frustum,Sphere,Vector3} from 'three'
import {forestPlaneMask,treeRadius} from '../src/city/forest-window.js'

test('forest groups preserve each original sphere test, including tangent planes, both periodic seams and mixed normal signs',()=>{
  let seed=3819
  const num=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const box=new Box3(),sphere=new Sphere(new Vector3(),treeRadius),pt=new Vector3()
  const f=new Frustum();let full=0,partial=0,empty=0
  for(let i=0;i<800;i++){
    const ax=(num()-.5)*2100,ay=num()*33,az=(num()-.5)*2100
    box.min.set(ax,ay,az);box.max.set(ax+90*num(),ay+12*num(),az+115*num())
    const sx=(i%3-1)*2160,sz=(i%5-2)*2160
    box.getCenter(pt);pt.x-=sx;pt.z-=sz
    for(const plane of f.planes){
      const n=plane.normal.set(num()-.5,num()-.5,num()-.5).normalize()
      plane.constant=-n.dot(pt)-treeRadius+((i%5-1)*48+10*(num()-.5))
    }
    const mask=forestPlaneMask(box,sx,sz,f.planes)
    if(!mask)full++;else if(mask===-1)empty++;else partial++
    for(let n=0;n<28;n++){
      const c=sphere.center.set(ax+(box.max.x-ax)*(n<8?n&1:num())-sx,
        ay+(box.max.y-ay)*(n<8?n>>1&1:num()),az+(box.max.z-az)*(n<8?n>>2&1:num())-sz)
      const candidate=mask!==-1&&f.planes.every((p,j)=>!(mask&(1<<j))||p.distanceToPoint(c)>=-treeRadius)
      assert.equal(candidate,f.intersectsSphere(sphere))
    }
  }
  assert(full>0&&partial>0&&empty>0)
  sphere.center.set(90,-15,74)
  box.set(sphere.center,sphere.center)
  const plane=new Plane(new Vector3(-1,0,0),sphere.center.x-treeRadius)
  for(const p of f.planes)p.copy(plane)
  assert.equal(forestPlaneMask(box,0,0,f.planes),63,'near-tangent tests must defer to the old exact test')
  assert.equal(f.intersectsSphere(sphere),true)
})
