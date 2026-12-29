import test from 'node:test'
import assert from 'node:assert/strict'
import {cleanHudLayout,readHudLayout,saveHudLayoutRow,hudLayoutLabel,hudLayoutItems} from '../src/hud-layout-registry.js'
import {hudCopyAction,hudCopyIDs,nextHudCopyID,duplicableHudItems,hudControlAction,hudActionSelector} from '../src/hud-control-instances.js'

test('stable copies preserve independent positions and scales; malformed rows cannot create controls',()=>{
  const row=cleanHudLayout({
    gas:[.8,.9],'gas--copy-1':[.12,.8],'gas--copy-2':[.3,1.3],'gas--copy-4':[.4,.4],
    'brake--copy-1':[.3,.7],'left--copy-1':[-.1,.2],'__proto__--copy-1':[.1,.1],
    'thumbGuide--copy-1':[.2,.3],'cityStop--copy-1':[.3,.4],'nitro--copy-1':[NaN,2],
    _sizes:{gas:120,'gas--copy-1':130,'gas--copy-2':100,'brake--copy-1':110,'nitro--copy-1':150}
  },'highway','touch')
  assert.deepEqual(row,{
    gas:[.8,.9],'gas--copy-1':[.12,.8],'gas--copy-2':[.3,1],
    'brake--copy-1':[.3,.7],'left--copy-1':[0,.2],_sizes:{gas:120,'gas--copy-1':130,'brake--copy-1':110}
  })
  assert.equal(nextHudCopyID(row,'gas'),'gas--copy-3')
  assert.equal(nextHudCopyID({...row,'gas--copy-3':[.1,.1]},'gas'),null)
  assert.equal(nextHudCopyID(row,'fake'),null)
  assert.equal(hudCopyAction('brake--copy-1'),'brake')
  assert.equal(hudCopyAction('brake--copy-01'),null)
  assert.equal(hudLayoutLabel('gas--copy-2'),'Gas 3')
})
test('legacy saves keep original behavior, shared road rows and reset do not leak copies between orientations',()=>{
  const saved={touchLayouts:{'touch-wide':{gas:[.8,.9]}}}
  assert.deepEqual(readHudLayout(saved,'highway','touch','wide'),{gas:[.8,.9]})
  const draft=readHudLayout(saved,'highway','touch','wide')
  draft['gas--copy-1']=[.2,.6]
  assert.deepEqual(readHudLayout(saved,'highway','touch','wide'),{gas:[.8,.9]})
  saveHudLayoutRow(saved,'highway/touch-wide',draft)
  assert.deepEqual(readHudLayout(saved,'online-highway','touch','wide'),draft)
  assert.deepEqual(readHudLayout(saved,'highway','touch','tall'),{})
  assert.deepEqual(readHudLayout(saved,'highway','thumb','wide'),{})
  saveHudLayoutRow(saved,'highway/touch-wide',{})
  assert.deepEqual(readHudLayout(saved,'highway','touch','wide'),{})
  assert.deepEqual(saved.touchLayouts['touch-wide'],{gas:[.8,.9]})
})
test('the inventory returns copies for real button actions only; device and road constraints remain authoritative',()=>{
  const row=Object.fromEntries(duplicableHudItems.map(id=>[id+'--copy-1',[.4,.5]]))
  for(const layer of ['highway','city','city-pass','downhill','academy','city-light'])for(const device of ['touch','thumb','motion','wheel','desktop']){
    const ids=hudLayoutItems(layer,device).filter(id=>duplicableHudItems.includes(id))
    assert.deepEqual(hudCopyIDs(cleanHudLayout(row,layer,device)).sort(),ids.map(id=>id+'--copy-1').sort())
  }
  assert.equal(hudControlAction({id:'gas--copy-1',dataset:{hudAction:'gas'}}),'gas')
  assert.equal(hudControlAction({id:'gas'}),'gas')
  assert.equal(hudActionSelector('gas'),':is(#gas,[data-hud-action="gas"])')
})
test('a malicious oversized save cannot produce unbounded DOM aliases',()=>{
  const noisy=Object.fromEntries(duplicableHudItems.flatMap(id=>[1,2,3].map(n=>[id+'--copy-'+n,[.2,.3]])))
  const clean=cleanHudLayout(noisy,'city','touch')
  assert.equal(hudCopyIDs(clean).length,24)
  assert.equal(nextHudCopyID(clean,'gas'),null)
})
