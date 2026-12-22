import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Scene} from 'three'
import {readFile} from 'node:fs/promises'
import {surface} from '../src/surface.js'

test('startup yields before completing the cold road grain; a cancelled bake is never reused',async()=>{
  const {prepareAsphalt}=await import('../src/asphalt.js?abort')
  const reason=new Error('suspended world cancelled')
  await assert.rejects(prepareAsphalt(()=>{throw reason},(()=>{let t=0;return ()=>t+=1})()),e=>e===reason)
  let calls=0,t=0
  const next=await prepareAsphalt(()=>{calls++},()=>t++)
  assert(calls>20)
  const pixels=next.image.data
  assert.equal(pixels.byteLength,1048576)
  assert.equal(createHash('sha256').update(pixels).digest('hex'),'23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3')
  const other=await prepareAsphalt(()=>{throw Error('repeated bake')})
  assert.notEqual(other,next);assert.notEqual(other.source,next.source)
  assert.equal(other.image.data,pixels)
  other.anisotropy=4;next.anisotropy=2
  next.dispose()
  assert.equal(other.anisotropy,4);assert.equal(other.image.data,pixels)
  const {instance}=await WebAssembly.instantiate(await readFile(new URL('../public/road.wasm',import.meta.url)))
  assert.equal(surface(new Scene(),instance.exports,other).u.rough.value,other)
})
