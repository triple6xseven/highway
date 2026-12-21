import test from 'node:test'
import assert from 'node:assert/strict'
import route,{lanternRestMarks} from '../src/course-design/lantern-rest.js'
import {paintLanternRestAssets} from '../src/touge-lantern-assets.js'

test('Lantern Rest stands and landmark platforms are grounded outside the driving ribbon',()=>{
  const width=route.halfWidth/5.2,footings=[],lampStations=[],keeper=[]
  let station
  const tunnel=s=>route.tunnels.some(([a,b])=>a<=s&&s<b)
  const bridge=s=>route.bridges.some(([a,b])=>a<=s&&s<b)
  const referenceGround=x=>{
    const inner=7.23*width,bank=13*width,outside=21*width
    if(x<=inner)return -.33
    if(x<=bank)return -.33-3.27*(x-inner)/(bank-inner)
    return -3.60-16*(x-bank)/(outside-bank)
  }
  const api={
    anchor:s=>{station=s},
    v(){},
    box(x,y,z,w,h,d,c){
      if(station===43)keeper.push({x,y,z,w,h,d,c})
      if(c===0x33394c&&h>1&&y+h*.5<.1)footings.push({station,x:Math.abs(x)*width,y,z,w:w*width,h,d})
    },
    glow(){lampStations.push(station)},tri(){},isTunnel:tunnel
  }
  for(let first=0;first<2400;first+=120)paintLanternRestAssets(first,first+120,width,api,lanternRestMarks)
  assert.equal(footings.length,27)
  assert.deepEqual([...new Set(footings.map(v=>v.station))],lanternRestMarks.map(([s])=>s))
  assert(keeper.some(({y,z,h,c})=>z<0&&y>2&&h>1&&c===0xffbb79),'Warm gable wall faces approaching drivers')
  assert(lampStations.filter(s=>s===43).length===2,'Close porch is lit without adding street lamps')
  for(const {station,x,y,z,w,h,d} of footings){
    assert(!bridge(station)&&!tunnel(station))
    assert(x-w*.5>route.halfWidth+3)
    assert(y-h*.5<referenceGround(x+w*.5)-.074*(Math.abs(z)+d*.5),'Base reaches the bank even at the downhill corner')
  }
  assert(footings.every(({y,h})=>y+h*.5>-.5),'Footings meet the platform, not just the bank')
})
