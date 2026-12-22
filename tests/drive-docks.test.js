import test from 'node:test'
import assert from 'node:assert/strict'
import {passReadoutDock,connectionDock,gasLockDock,quickChatDock,steeringDock,steeringPair} from '../src/drive-docks.js'
import {stationTopDock} from '../src/radio-dock.js'
// DOMRect properties live on the prototype, not on the object.
const rect=(left,top,width,height)=>Object.create({left,top,width,height,right:left+width,bottom:top+height})

test('fresh recover stays above steering and clear of horn on short notched screens',()=>{
  const area=rect(38,10,610,340),arrow=rect(40,290,74,54),box=rect(0,0,44,44)
  const horn=rect(38,180,52,46),[x,y]=steeringDock(box,area,[horn,arrow],arrow)
  assert(x>=area.left&&x+box.width<area.left+area.width/2)
  assert(y>=area.top&&y+box.height<=arrow.top-7)
  assert(x>=horn.right+7||x+box.width<=horn.left-7||y>=horn.bottom+7||y+box.height<=horn.top-7)
  assert.equal(steeringDock(box,area,[area],arrow),null)
  assert.equal(steeringDock(box,area,[],undefined),null)
})

test('mirror steers Recover to the opposite thumb lane rather than the pedals',()=>{
  const area=rect(12,40,360,760),arrow=rect(276,696,80,74)
  const [x,y]=steeringDock(rect(0,0,46,46),area,[arrow],arrow)
  assert(x>=area.left+area.width/2&&x+46<=area.right)
  assert(y+46<arrow.top)
})

test('the status card takes the top slot before tools, using a clear second row when cramped',()=>{
  const area=rect(46,8,740,370),tools=rect(636,8,150,44),box=rect(0,0,118,48)
  assert.deepEqual(connectionDock(box,area,[tools],tools),[510,8])
  const narrow=rect(10,12,355,710),toolbar=rect(205,12,160,44),map=rect(10,12,183,44)
  const [x,y]=connectionDock(box,narrow,[toolbar,map],toolbar)
  assert(y>=toolbar.bottom+5&&y+48<=narrow.top+170)
  assert(x>=narrow.left&&x+118<=narrow.right)
})

test('under-toolbar radio is nearer the edge than beside Host and respects the measured overlay',()=>{
  const safe=rect(34,12,736,348),tools=rect(620,12,150,44),host=rect(494,12,118,48),box=rect(0,0,124,44)
  const options={height:390,toolbar:tools,host,belowTools:true}
  assert.deepEqual(stationTopDock(box,safe,[tools,host],options),[708,86])
  assert.notDeepEqual(stationTopDock(box,safe,[tools,host,rect(640,62,130,52)],options),[708,86])
})

test('notched landscape keeps the two stock arrows separated at the artwork threshold',()=>{
  const area=rect(50,12,630,283),left=rect(50,229,66,66),right=rect(107.2,229,66,66)
  assert.deepEqual(steeringPair(left,right,area),[50,123])
  assert.equal(steeringPair(left,rect(125,229,66,66),area),null)
})

test('fixed Thumb Recover leaves space for the active gesture indicator',()=>{
  const safe=rect(50,12,744,353),pad=rect(589,203,104,92),toolbar=rect(645,12,149,44)
  const [x,y]=steeringDock(rect(0,0,44,44),safe,[pad,toolbar],pad,{indicator:28})
  assert(x>safe.left+safe.width/2)
  assert(y>toolbar.bottom)
  assert(y+44<=pad.top-28-7)
})

test('optional Gas Lock avoids the map, toolbar and lower horn on compact HUDs',()=>{
  const safe=rect(12,53,296,472),box=rect(12,406,79,45)
  const map=rect(12,53,123,44),tools=rect(186,53,122,36),horn=rect(12,267,52,46)
  const occupied=[map,tools,horn]
  const [x,y]=gasLockDock(box,safe,occupied,map,35)
  assert.deepEqual([x,y],[12,104])
  assert(y+box.height<horn.top)
})

test('paired City chat leaves the stock Nitro hitbox clear on a short notched screen',()=>{
  const safe=rect(50,12,630,283),chat=rect(636,128,44,42),boost=rect(572,166,108,45)
  const status=rect(509,61,157,48),occupied=[boost,status]
  const [x,y]=quickChatDock(chat,safe,occupied)
  assert(x>=safe.left+safe.width/2)
  assert(y>=status.bottom+5&&y+chat.height<=boost.top-5)
})

test('pass geometry moves the whole gauge only when it or its otherwise-outside badge collides',()=>{
  const area=rect(16,53,382,800),gauge=rect(135,135,144,24),badge=rect(135,111,144,20)
  const retry=rect(188,63,86,52),empty=rect(0,0,0,0)
  assert.equal(passReadoutDock(gauge,empty,area,[retry]),null)
  assert.equal(passReadoutDock(empty,badge,area,[retry]),null)
  assert.deepEqual(passReadoutDock(gauge,badge,area,[retry]),[0,8])
  assert.equal(passReadoutDock(gauge,badge,area,[area]),null,'No guessed position on a full screen')
})
