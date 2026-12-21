import test from 'node:test'
import assert from 'node:assert/strict'
import {dryProfiles,presentation,simulateDryLandscape} from './bench-dry-landscape-cadence.mjs'

test('dry wide Ultra and FXAA dimensions match the three observed pixel loads',()=>{
  assert.deepEqual(presentation,{css:[1194,552],dpr:3,quality:'ultra',aa:'fxaa',weather:'clear'})
  assert.deepEqual(dryProfiles.lastAurora.windows.map(w=>w.observed[0]*w.observed[1]),[1008791,645372,426240])
})

for(const profile of Object.values(dryProfiles)){
  test(profile.name+' dry landscape: sustained scarce callbacks are not discarded and do not change a timed run',()=>{
    const slow=simulateDryLandscape(profile),healthy=simulateDryLandscape(profile,{control:true})
    assert.equal(slow.ticks,slow.elapsed*120)
    assert.equal(healthy.ticks,slow.ticks)
    assert.equal(slow.skip,0)
    assert.equal(slow.frames,slow.windows.reduce((total,x)=>total+x.callbacks,0))
    assert.ok(slow.windows.every(w=>w.syntheticGapP95Ms<=1000/30+.01))
    assert.ok(slow.motion.valid&&slow.motion.station>300)
    assert.equal(slow.motion.hits,0)
    assert.equal(slow.motion.forecast,'clear')
    assert.deepEqual(slow.motion,healthy.motion,'presentation changes must not affect gameplay')
  })
}
