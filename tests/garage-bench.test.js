import test from 'node:test'
import assert from 'node:assert/strict'
import { streetBench } from '../src/garage.js'
import { measureFleet, measureCar } from '../src/physics/bench.js'
import { selectPreset } from '../src/physics/profiles.js'

test('garage Street measurements agree with a fresh Sport launch, stop and top speed test', () => {
  const measured=measureFleet()
  assert.equal(measured.length,streetBench.length)
  for(const [i,run] of measured.entries()){
    const snapshot=streetBench[i]
    assert.equal(run.name,snapshot.name)
    assert.ok(Math.abs(run.secondsTo100-snapshot.secondsTo100)<=.011,run.name+' launch')
    assert.ok(Math.abs(run.peakKmh-snapshot.peakKmh)<=1,run.name+' top speed')
    assert.ok(Math.abs(run.stopMetres-snapshot.stopMetres)<=.11,run.name+' stop')
  }
})

test('custom gearing changes a simulated run without mutating its Street baseline', () => {
  const before=measureCar(1)
  const drift=measureCar(1,selectPreset(null,'drift'))
  assert.ok(drift.peakKmh<before.peakKmh)
  assert.deepEqual(measureCar(1),before)
})
