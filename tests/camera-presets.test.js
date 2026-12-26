import test from 'node:test'
import assert from 'node:assert/strict'
import {rideCameras} from '../src/cabin.js'
import {DEV_CAMERAS} from '../src/dev-cameras.js'
import {CAMERA_OPTIONS,DEFAULT_CAMERA_ORDER,normalizeCameraOrder,nextCamera,cameraLabel,isAdvancedCamera} from '../src/camera-presets.js'

const stock=['chase','close','bonnet','cockpit','driver']
const advanced=DEV_CAMERAS.map(({id})=>id)

test('cycle catalog reuses actual stock and advanced rig IDs, labels and descriptions',()=>{
  assert.deepEqual(DEFAULT_CAMERA_ORDER,stock)
  assert.deepEqual(CAMERA_OPTIONS.map(c=>c.id),[...Object.keys(rideCameras),...advanced])
  assert.equal(new Set(CAMERA_OPTIONS.map(c=>c.id)).size,CAMERA_OPTIONS.length)
  for(const c of CAMERA_OPTIONS){
    assert.equal(cameraLabel(c.id),rideCameras[c.id]??DEV_CAMERAS.find(m=>m.id===c.id).label)
    assert.equal(c.label,cameraLabel(c.id))
    assert.ok(c.description.trim().length)
    assert.equal(c.advanced,advanced.includes(c.id))
    assert.equal(isAdvancedCamera(c.id),c.advanced)
  }
  for(const mount of DEV_CAMERAS)assert.equal(CAMERA_OPTIONS.find(c=>c.id===mount.id).description,mount.description)
})

test('absent, malformed or entirely retired lists restore fresh copies of the old cycle',()=>{
  for(const source of [undefined,null,0,'chase',{0:'driver',length:1},[],['retired',{},false,'__proto__']]){
    const order=normalizeCameraOrder(source)
    assert.deepEqual(order,stock)
    order.pop()
    assert.deepEqual(DEFAULT_CAMERA_ORDER,stock)
    assert.deepEqual(normalizeCameraOrder(source),stock)
  }
  assert.deepEqual(stock.map(id=>nextCamera(id)),['close','bonnet','cockpit','driver','chase'])
})

test('arbitrary custom orders survive a save round-trip; junk, duplicates and coerced IDs never become mounts',()=>{
  const source=Object.freeze(['axle-study','toString','chase','chase',null,'axle-study','plan-view',new String('close'),{},1])
  const custom=['axle-study','chase','plan-view']
  assert.deepEqual(normalizeCameraOrder(source),custom)
  assert.deepEqual(normalizeCameraOrder(JSON.parse(JSON.stringify(custom))),custom)
  assert.equal(nextCamera('driver',source),'axle-study')
  assert.equal(nextCamera('axle-study',source),'chase')
  assert.equal(nextCamera('plan-view',source),'axle-study')
  for(const unknown of ['__proto__','constructor','missing',undefined,{}]){
    assert.equal(isAdvancedCamera(unknown),false)
    assert.equal(cameraLabel(unknown),'Chase')
  }
})

test('single-mount and all-mount presets wrap and never insert an unselected camera',()=>{
  assert.equal(nextCamera('driver',['wide-sling']),'wide-sling')
  assert.equal(nextCamera('wide-sling',['wide-sling']),'wide-sling')
  const order=[...advanced,...stock].reverse()
  assert.deepEqual(normalizeCameraOrder(order),order)
  let id='not-in-preset'
  for(const expected of [...order,order[0]]){id=nextCamera(id,order);assert.equal(id,expected)}
})
