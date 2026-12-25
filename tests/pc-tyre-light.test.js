import test from 'node:test'
import assert from 'node:assert/strict'
import {tyreVolumeFragment,tyreVolumeLitFragment,tyreVolumeVertex} from '../src/pc-tyre-volume.js'

test('secondary light transport is a separate full-tier shader with a bounded shared density field',()=>{
  assert(tyreVolumeVertex.includes('proxyEye'))
  assert(!tyreVolumeFragment.includes('smokeSun'))
  assert(!tyreVolumeFragment.includes('lightTransmission'))
  assert(tyreVolumeLitFragment.includes('uniform vec3 smokeSun'))
  const primary=shader=>+shader.match(/const int steps=(\d+);/)[1]
  assert.equal(primary(tyreVolumeFragment),6)
  assert.equal(primary(tyreVolumeLitFragment),6)
  const secondary=+tyreVolumeLitFragment.match(/const int lightSteps=(\d+);/)[1]
  assert.equal(secondary,3)
  assert.equal(primary(tyreVolumeLitFragment)*(1+secondary),24)
  const field='float density=max(0.,1.-dot(p,p))*billow;'
  assert.equal(tyreVolumeFragment.split(field).length-1,1)
  assert.equal(tyreVolumeLitFragment.split(field).length-1,2)
  assert(tyreVolumeLitFragment.includes('return exp(-2.15*mist.x*dl*opticalDepth)'))
  for(const shader of [tyreVolumeFragment,tyreVolumeLitFragment]){
    assert(shader.includes('float absorption=1.-exp(-2.15*density*mist.x*ds)'))
    assert(shader.includes('transmittance*=1.-absorption'))
    assert(shader.includes('float alpha=1.-transmittance'))
  }
})
