import test from 'node:test'
import assert from 'node:assert/strict'
import {Color,DataUtils} from 'three'
import {makeCar} from '../src/cars.js'
import {fitPart} from '../src/body-kit.js'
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

test('RAMANCHIK keeps its checked flanks and two roof-lamp faces in either hero finish',()=>{
  const solar=makeCar(0xffb521,'hero',ramanchikId,{},true)
  const pearl=makeCar(0xf7f7ff,'hero',ramanchikId,{},false)
  const sedan=makeCar(0xffb521,'hero',21,{},true)
  const {geometry}=body(solar)
  assert.equal(geometry,body(pearl).geometry)
  assert.equal(meshCount(solar),meshCount(sedan))
  assert(geometry.index.count-body(sedan).geometry.index.count<=96*3)
  for(const s of [-1,1]){
    const checker=(x,y,z)=>s*x>.8&&y>.66&&y<.85&&Math.abs(z)<.89
    assert.equal(countEnamel(geometry,0xf8e8cb,checker),44,'11 ivory checks per side')
    assert.equal(countEnamel(geometry,0x171323,checker),44,'11 dark checks per side')
    const face=(x,y,z)=>s*(z-.3)>.12&&y>1.54&&Math.abs(x)<.4
    assert(countEnamel(geometry,0xffe6a2,face)>=4,'fixed warm panel on each roof-lamp face')
    assert.equal(countEnamel(geometry,0x211425,face),40,'10 lettering strokes on each face')
  }
  assert.deepEqual(optics[ramanchikId],optics[21])
})

test('RAMANCHIK body kit wings stay finite and do not remove the fixed taxi roof-lamp',()=>{
  const car=makeCar(0xffb521,'hero',ramanchikId)
  for(const wing of [1,2,3,0]){
    car.userData.customize(0xffb521,false,0x343055,'',fitPart(0,4,wing))
    const {geometry}=body(car)
    assert(geometry.attributes.position.array.every(Number.isFinite))
    const roof=(x,y,z)=>Math.abs(x)<.47&&y>1.53&&Math.abs(z-.3)<.2
    assert(countEnamel(geometry,0xffe6a2,roof)>=12)
  }
})
