import test from 'node:test'
import assert from 'node:assert/strict'
import {FrameBudget} from '../src/frame-budget.js'
import {detectDevice,normalizeGraphics,renderPlan} from '../src/graphics.js'

const device=detectDevice({userAgent:'Mozilla (iPhone)'})
const plan=target=>renderPlan(device,'auto',normalizeGraphics({target}))
function pressure(b,automatic,updates=200){
  for(let i=0;i<updates;i++){
    b.sample(1/19,automatic,2.52)
    if(!automatic)assert(!b.capped,'explicit FPS target must never acquire the Auto cap')
  }
}

test('explicit 30, 60 and 120 keep their rates through severe adaptive surface pressure',()=>{
  for(const name of ['30','60','120']){
    const b=new FrameBudget(),g=plan(name)
    assert.equal(g.target,Number(name))
    b.reset(g.target,.8,true)
    pressure(b,false)
    assert.equal(b.level,4)
    assert.equal(b.reserve,2)
    assert(b.scale(2.52)<2.52,'adaptive graphics still sheds pixels')
  }
})

test('changing from a capped Auto ride to explicit 60 or 120 immediately drops the inherited cap',()=>{
  for(const name of ['60','120']){
    const b=new FrameBudget()
    b.reset(plan('auto').target,.8,true)
    pressure(b,true)
    assert(b.capped,'negative control: severe pressure can still pace FPS Auto')
    const before=b.scale(2.52)
    b.reconfigure(plan(name).target,.8,2.52,2.52,true,false)
    assert.equal(b.capped,false)
    assert.equal(b.scale(2.52),before,'the FPS choice does not jump to a larger surface')
    pressure(b,false)
  }
})
