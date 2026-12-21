import test from 'node:test'
import assert from 'node:assert/strict'
import route,{lanternRestMarks} from '../src/course-design/lantern-rest.js'
import {paintLanternRest} from '../src/course-design/lantern-rest-forms.js'
import {paintLanternRestAssets} from '../src/touge-lantern-assets.js'

test('Lantern Rest stands and landmark platforms are grounded outside the driving ribbon',()=>{
  const width=route.halfWidth/5.2,roots=[],footings=[]
  let station,forms=false,closestTreeVertex=Infinity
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
    v(x){if(forms&&(station<1440||station>=1920))closestTreeVertex=Math.min(closestTreeVertex,Math.abs(x*width))},
    box(x,y,z,w,h,d,c){
      const target=c===0x353c3d?roots:c===0x33394c&&h>1?footings:null
      target?.push({station,x:Math.abs(x)*width,y,z,w:w*width,h,d})
    },
    routePoint(s,x,out){out.y=-.047*s;return out},
    glow(){},tri(){},isTunnel:tunnel
  }
  for(let first=0;first<2400;first+=120){
    forms=true
    paintLanternRest(first,first+120,width,api)
    forms=false
    paintLanternRestAssets(first,first+120,width,api,lanternRestMarks)
  }
  assert.equal(roots.length,24)
  assert.equal(footings.length,23)
  assert.deepEqual([...new Set(footings.map(v=>v.station))],lanternRestMarks.map(([s])=>s))
  assert(closestTreeVertex>route.halfWidth+7,'No branches over the lane or guardrail')
  for(const {station,x,y,z,w,h,d} of [...roots,...footings]){
    assert(!bridge(station)&&!tunnel(station))
    assert(x-w*.5>route.halfWidth+3)
    assert(y-h*.5<referenceGround(x+w*.5)-.074*(Math.abs(z)+d*.5),'Base reaches the bank even at the downhill corner')
  }
  assert(footings.every(({y,h})=>y+h*.5>-.5),'Footings meet the platform, not just the bank')
})
