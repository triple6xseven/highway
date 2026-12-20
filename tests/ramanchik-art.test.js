import test from 'node:test'
import assert from 'node:assert/strict'
import {Color,DataUtils} from 'three'
import {makeCar} from '../src/cars.js'
import {bodySlots,fitPart} from '../src/body-kit.js'
import {ramanchikId} from '../src/collection.js'
import {optics} from '../src/illumination.js'

const body=car=>car.children[0].children[0]
const meshCount=car=>{
  let count=0
  car.traverse(object=>{if(object.isMesh)count++})
  return count
}
function countEnamel(geometry,color,inside){
  const rgb=new Color(color).toArray().map(DataUtils.toHalfFloat)
  const {position,finish}=geometry.attributes
  let count=0
  for(const i of new Set(geometry.index.array)){
    const offset=i*4
    if(inside(position.getX(i),position.getY(i),position.getZ(i))&&
      rgb.every((value,ch)=>finish.array[offset+ch]===value)&&finish.array[offset+3]===0)count++
  }
  return count
}
const face=(s,upper)=>(x,y,z)=>{
  const flatY=y-.013*x
  return s*(z-.08)>.107&&flatY>1.606&&Math.abs(x)<.72&&(flatY>1.714)===upper
}

test('RAMANCHIK has unique upright coachwork, a blue right-hand repair and checked flanks',()=>{
  const solar=makeCar(0xffb521,'hero',ramanchikId,{},true)
  const pearl=makeCar(0xf7f7ff,'hero',ramanchikId,{},false)
  const sedan=makeCar(0xffb521,'hero',21,{},true)
  const {geometry}=body(solar)
  assert.equal(geometry,body(pearl).geometry)
  assert.equal(meshCount(solar),meshCount(sedan), 'No new render meshes or passes')
  assert(geometry.index.count/3<=2600,'Dedicated geometry stays below the previous taxi body (3,538 triangles)')
  assert.deepEqual(solar.userData.wheels.map(w=>w.position.toArray()),sedan.userData.wheels.map(w=>w.position.toArray()))
  const highRoof=(x,y,z)=>y>=1.56&&y<=1.59&&Math.abs(x)>.68&&Math.abs(z)>.71
  const p=geometry.attributes.position
  assert(p.array.some((x,i)=>i%3===0&&highRoof(x,p.array[i+1],p.array[i+2])),'Actual roof, not just its sign, has upright coachwork')
  assert(!body(sedan).geometry.attributes.position.array.some((x,i,a)=>i%3===0&&highRoof(x,a[i+1],a[i+2])))
  for(const s of [-1,1]){
    const checker=(x,y,z)=>s*x>.98&&y>.63&&y<.812&&Math.abs(z)<.89
    assert.equal(countEnamel(geometry,0xf8e8cb,checker),44,'11 ivory checks per side')
    assert.equal(countEnamel(geometry,0x171323,checker),44,'11 dark checks per side')
  }
  const finish=geometry.attributes.finish.array,repair=new Color(0x398ba9).toArray().map(DataUtils.toHalfFloat)
  const door=[0,0]
  for(let i=0;i<p.count;i++)if(p.getY(i)>.34&&p.getY(i)<.85&&p.getZ(i)>.15&&Math.abs(p.getX(i))>.98&&
    repair.every((v,ch)=>v===finish[i*4+ch]))door[+(p.getX(i)>0)]++
  assert.deepEqual(door,[0,4],'The unmatched blue door is only on its right flank')
  assert.deepEqual(optics[ramanchikId][0].slice(0,3),[.660,.728,2.295])
})

test('both fixed two-line roof faces stay intact with any garage kit',()=>{
  const car=makeCar(0xffb521,'hero',ramanchikId)
  for(const [slot,parts] of bodySlots.entries())for(let part=0;part<parts.length-1;part++){
    car.userData.customize(0xffb521,false,0x343055,'RAM',fitPart(0,slot,part))
    const {geometry}=body(car)
    assert(geometry.attributes.position.array.every(Number.isFinite))
    if(!slot){
      geometry.computeBoundingBox()
      assert(geometry.boundingBox.max.y<1.84,'Roof sign stays out of the Chase sightline')
    }
    for(const s of [-1,1]){
      assert.equal(countEnamel(geometry,0x211425,face(s,true)),40,'10 TAXI strokes')
      assert.equal(countEnamel(geometry,0x211425,face(s,false)),128,'32 RAMANCHIK strokes')
      assert(countEnamel(geometry,0xffedb5,(x,y,z)=>s*(z-.08)>.107&&y-.013*x>1.59)>=4,'fixed high-contrast face')
    }
  }
})
