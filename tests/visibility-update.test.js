import test from 'node:test'
import assert from 'node:assert/strict'
import {Visibility} from '../src/visibility.js'

function reference(u){
  let factor=-1,detail=-1
  return (dt,quality,pressure,mode)=>{
    const target=mode==='near'?0:mode==='far'?1:
      Math.max(0,({eco:.08,auto:.69,high:.87,ultra:1}[quality]??.69)-.18*pressure)
    factor=factor<0||!dt?target:factor+(target-factor)*(1-Math.exp(-1.65*dt))
    const material=pressure>=2||quality==='eco'?0:u.detail.value+1
    detail=detail<0||!dt?material:detail+(material-detail)*(1-Math.exp(-2.5*dt))
    const road=284+144*factor
    return [factor,detail,road,213+122*factor,292+172*factor,643+213*factor,Math.min(298,road*.92),road*.78]
  }
}

test('settled landscape visibility does not republish ranges; pressure and mode transitions stay exact',()=>{
  const u={detail:{value:0}},volume=new Visibility(u),expected=reference(u)
  let writes=0,road=0,valley=0
  Object.defineProperty(u.roadRange,'value',{get:()=>road,set:x=>{road=x;writes++}})
  Object.defineProperty(u.valleyRange,'value',{get:()=>valley,set:x=>{valley=x;writes++}})
  const frame=(dt,quality,pressure,mode='auto')=>{
    volume.mode=mode
    volume.update(dt,quality,pressure)
    const {factor,detail,road,valley,city,skyline,traffic,abbey}=volume
    assert.deepEqual([factor,detail,road,valley,city,skyline,traffic,abbey],expected(dt,quality,pressure,mode))
    assert.equal(u.roadRange.value,road)
    assert.equal(u.valleyRange.value,valley)
  }
  frame(0,'eco',0)
  for(let i=0;i<600;i++)frame(1/60,'eco',0)
  assert.equal(writes,2,'only initial range writes instead of two per frame')
  for(const [quality,pressure,mode,material] of [
    ['high',0,'auto',1],['high',3,'auto',1],['ultra',0,'far',2],['eco',0,'near',0],
    ['auto',1,'auto',0],['other',0,'auto',0],['auto',0,'far',1]
  ]){
    u.detail.value=material
    for(let i=0;i<420;i++)frame([1/72,1/30,1/120,.1,1/60][i%5],quality,pressure,mode)
    frame(0,quality,pressure,mode)
  }
  const settled=writes
  u.detail.value=2
  for(let i=0;i<180;i++)frame(1/60,'auto',0,'far')
  assert.equal(writes,settled,'material-only changes do not update distances')
})
