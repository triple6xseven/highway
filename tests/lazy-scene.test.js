import test from 'node:test'
import assert from 'node:assert/strict'
import {lazyScene} from '../src/lazy-scene.js'

const next=()=>new Promise(resolve=>setImmediate(resolve))
test('menu does not import the City, concurrent warmers share one request',async()=>{
  let calls=0,resolve
  const scene={draw(){}}
  const deferred=new Promise(r=>{resolve=r})
  const loader=lazyScene(()=>{calls++;return deferred})
  assert.equal(loader.state,'idle')
  assert.equal(loader.value,undefined)
  await next()
  assert.equal(calls,0)
  assert.equal(loader.request(),'pending')
  assert.equal(loader.request(),'pending')
  await next()
  assert.equal(calls,1)
  resolve(scene)
  await next()
  assert.equal(loader.request(),'ready')
  assert.equal(loader.value,scene)
  assert.equal(calls,1)
})
test('a failed import settles once and can be handled without a pending load loop',async()=>{
  let calls=0
  const loader=lazyScene(()=>{calls++;throw Error('missing scene')})
  assert.equal(loader.request(),'pending')
  await next()
  assert.equal(loader.state,'failed')
  for(let i=0;i<20;i++)assert.equal(loader.request(),'failed')
  assert.equal(calls,1)
})
