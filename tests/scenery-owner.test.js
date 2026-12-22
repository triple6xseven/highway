import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sceneryOwner} from '../src/scenery-owner.js'

function route(parts){
  return {parts,steps:0,releases:0,trim(){this.steps++;if(this.parts){this.parts--;return true}return false},release(){this.releases++;this.parts=0}}
}
test('parked scenery drains only after a menu painted; one bounded step, not a catch-up batch',()=>{
  const owner=sceneryOwner(),pass=route(3)
  owner.select(pass)
  owner.staticFrame(9900)
  assert.equal(pass.steps,0)
  assert.equal(owner.current,pass)
  owner.menuPaint(10000)
  owner.staticFrame(15999)
  assert.equal(pass.parts,3)
  owner.staticFrame(66000)
  owner.staticFrame(66099)
  assert.equal(pass.parts,2)
  owner.staticFrame(66100)
  owner.staticFrame(66200)
  owner.staticFrame(66300)
  owner.staticFrame(99000)
  assert.equal(owner.current,null)
  owner.select(null)
  assert.deepEqual([pass.parts,pass.steps,pass.releases],[0,4,0])
})
test('retry and in-flight City preparation revoke the parked visit; a new owner releases only the old one',()=>{
  const owner=sceneryOwner(),pass=route(7),city=route(2)
  owner.select(pass)
  owner.menuPaint(1)
  owner.select(pass)
  owner.staticFrame(9000)
  assert.equal(pass.parts,7)
  owner.menuPaint(10000)
  owner.menuPaint(16000)
  owner.menuPaint(16016)
  assert.equal(pass.parts,5)
  owner.select(city)
  assert.equal(pass.releases,1)
  owner.staticFrame(99999)
  assert.equal(city.parts,2)
  owner.select(null)
  owner.select(null)
  assert.equal(city.releases,1)
})
