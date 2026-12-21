import test from 'node:test'
import assert from 'node:assert/strict'
import {connectionDock,steeringDock} from '../src/drive-docks.js'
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
