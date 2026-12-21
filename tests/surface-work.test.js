import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {Scene,Vector3} from 'three'
import {surface} from '../src/surface.js'
import {tougeCourse} from '../src/touge-track.js'

const bytes=await readFile(new URL('../public/road.wasm',import.meta.url))
const make=async()=>{
  const {instance}=await WebAssembly.instantiate(bytes),scene=new Scene()
  const road=surface(scene,instance.exports),mesh=scene.children[0]
  return {road,mesh}
}
test('the asphalt generator preserves the original uploaded RGBA bytes',async()=>{
  const {road}=await make(),image=road.u.rough.value.image
  assert.deepEqual([image.width,image.height,image.data.length],[512,512,512*512*4])
  assert.equal(createHash('sha256').update(image.data).digest('hex'),
    '23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3')
})
test('resting road geometry stays resident; moving, turning, mode and seed changes invalidate it',async()=>{
  const {road,mesh}=await make()
  const stream=()=>mesh.geometry.attributes.position.data
  const sample=()=>road.at(48,2,new Vector3())
  const poses=[
    [783.25,79,false,true,false], // eight-lane
    [783.25,79,false,true,true],
    [783.25,79,false,false,true], // narrow
    [783.25,80,false,false,true],
    [783.26,80,false,false,true],
    [783.26,80,true,false,true], // drift circuit
    [783.26,80,true,false,false],
  ]
  const comparePose=(side,pose)=>{
    side.road.update(...pose)
    assert.deepEqual(stream().array,side.mesh.geometry.attributes.position.data.array)
    assert.deepEqual(sample(),side.road.at(48,2,new Vector3()))
  }
  const other=await make()
  let version=stream().version
  for(const pose of poses){
    road.update(...pose)
    assert.equal(stream().version,++version)
    const here=sample()
    for(let i=0;i<3;i++)road.update(...pose)
    assert.equal(stream().version,version)
    assert.deepEqual(sample(),here)
    // Force a different pose on the independent surface before comparing.
    other.road.update(pose[0]+37,90)
    comparePose(other,pose)
  }
  const final=poses.at(-1)
  road.update(final[0],80,true,false,false,tougeCourse(1,5))
  assert.equal(mesh.geometry.attributes.position.data,undefined)
  road.update(...final)
  assert.equal(stream().version,version+1)
  comparePose(other,final)
})
