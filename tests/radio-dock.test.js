import test from 'node:test'
import assert from 'node:assert/strict'
import {stationTopDock} from '../src/radio-dock.js'

const rect=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height})

test('the full landscape station aligns just left of the connected Host card',()=>{
  const safe=rect(50,12,796,377), box=rect(697,132,149,43)
  const toolbar=rect(590,12,256,44), host=rect(729,65,117,48)
  assert.deepEqual(stationTopDock(box,safe,[toolbar,host],{height:414,toolbar,host}),[646.5,89])
})

test('portrait docks above the car, below the toolbar or alongside Host',()=>{
  const safe=rect(15,53,383,807),box=rect(272,517,126,43)
  const toolbar=rect(146,53,252,44),host=rect(281,106,117,48)
  assert.deepEqual(stationTopDock(box,safe,[toolbar],{height:896,toolbar}),[335,126.5])
  assert.deepEqual(stationTopDock(box,safe,[toolbar,host],{height:896,toolbar,host}),[210,130])
})

test('a narrow portrait with the left of Host occupied uses the right slot below',()=>{
  const safe=rect(12,12,296,530),box=rect(182,350,126,43)
  const toolbar=rect(100,12,208,36),host=rect(191,65,117,48),map=rect(12,65,164,60)
  assert.deepEqual(stationTopDock(box,safe,[toolbar,host,map],{height:568,toolbar,host}),[245,142.5])
  // A wider map crowds the usual slot. A tighter but still clear gap
  // avoids dropping the dial into the driving area.
  assert.deepEqual(stationTopDock(box,safe,[toolbar,host,rect(12,65,168,60)],{height:568,toolbar,host}),[245,136])
})

test('the mirrored side is respected and a blocked top band never claims a slot',()=>{
  const safe=rect(18,21,332,610), box=rect(182,280,126,43)
  const toolbar=rect(145,21,205,44),host=rect(233,72,117,48)
  assert.deepEqual(stationTopDock(box,safe,[toolbar,host],{height:667,right:false,toolbar,host}),[81,94.5])
  assert.equal(stationTopDock(box,safe,[rect(18,21,332,220)],{height:667,toolbar,host}),null)
})

test('a 43px portrait pill can fit a real 50px opening without overlaying Host or drift',()=>{
  const safe=rect(15.5,53,383,800),box=rect(272.5,228,126,43)
  const toolbar=rect(146,53,252.5,44),host=rect(280.25,106,118.25,48)
  const hint=rect(15.5,106,191,48),drift=rect(135.4,204,143.2,19)
  assert.deepEqual(stationTopDock(box,safe,[toolbar,host,hint,drift],{height:896,toolbar,host}),[335.5,177])
  // A larger band isn't required when the Host is absent; the earlier
  // boundary still gets a rounding margin before actual CSS validation.
  const soloHint=rect(111.5,111,191,36.1875)
  assert.deepEqual(stationTopDock(box,safe,[toolbar,soloHint,drift],{height:896,toolbar}),[335.5,174.1875])
})
