import {test} from 'node:test'
import assert from 'node:assert/strict'
import {driveReadouts} from '../src/drive-readouts.js'
import {formatTime} from '../src/touge-run.js'

class NodeCounter{
  label='';reads=0;writes=0
  get textContent(){this.reads++;return this.label}
  set textContent(v){this.writes++;this.label=String(v)}
}
function rig(){
  const nodes=Array.from({length:3},()=>new NodeCounter())
  let numbers=0
  const out=driveReadouts(...nodes,{number:n=>{numbers++;return n.toLocaleString('en-US')},
    distance:n=>n.toLocaleString('en-US')+' m',formatTime})
  return {nodes,...out,labels:()=>nodes.map(n=>n.label),numbers:()=>numbers}
}
const road=()=>({course:{length:2400},hits:2,pass:{event:'practice',ticks:127},
  score:1824.7,player:{s:1200,v:25,reverseSpeed:0},bots:[]})

test('steady downhill HUD skips formatting and DOM work without losing a changed frame',()=>{
  const ui=rig(),g=road(),p=g.player
  for(let i=0;i<60;i++){
    p.s=1200+i/4
    ui.draw(g,true,false,0,0)
    assert.deepEqual(ui.labels(),['1,824','50%','90'])
  }
  assert.equal(ui.numbers(),1)
  assert.deepEqual(ui.nodes.map(n=>[n.reads,n.writes]),[[1,1],[1,1],[1,1]])
  g.score=1825.1;p.s=1224;p.v+=1
  ui.draw(g,true,false,0,0)
  assert.deepEqual(ui.labels(),['1,825','51%','94'])
  assert.deepEqual(ui.nodes.map(n=>[n.reads,n.writes]),[[1,2],[1,2],[1,2]])
})
test('lap, subsecond clock, hit penalty, role and score keep their full HUD cadence',()=>{
  const ui=rig(),g=road()
  g.pass.event='attack'
  ui.draw(g,true,false,0,0)
  assert.deepEqual(ui.labels(),['0:01.058','2','90'])
  g.pass.ticks++
  ui.draw(g,true,false,0,0)
  assert.equal(ui.labels()[0],'0:01.067')
  g.match={versus:true,local:13}
  ui.draw(g,true,false,0,0)
  assert.deepEqual(ui.labels().slice(0,2),['0:04.108','2'])
  g.match={tandem:true,lead:true,team:{score:1600}}
  ui.draw(g,true,false,0,0)
  assert.deepEqual(ui.labels().slice(0,2),['1,600','Lead'])
  g.match.lead=false
  ui.draw(g,true,false,0,0)
  assert.equal(ui.labels()[1],'Chase')
  g.match={versus:true,practice:true}
  g.pass.event='practice'
  ui.draw(g,true,false,0,0)
  assert.deepEqual(ui.labels().slice(0,2),['1,600','50%'])
})
test('formats cannot leak across equal numeric keys in arcade, highway, city and drift',()=>{
  const ui=rig(),g=road()
  delete g.course
  g.score=g.player.s=1234
  ui.draw(g,true,false,0,0)
  assert.deepEqual(ui.labels(),['1,234','1','90'])
  ui.draw(g,false,true,0,3)
  assert.deepEqual(ui.labels(),['1,234 m','1,234','0'])
  g.bots=[{s:12},{s:3300},{s:1600}]
  ui.draw(g,false,false,0,0)
  assert.deepEqual(ui.labels(),['1,234 m','3 / 4','90'])
  g.match={rules:{length:3200}}
  ui.draw(g,false,false,0,0)
  assert.equal(ui.labels()[1],'3.2 km')
  g.match.rules.length=0
  ui.draw(g,false,false,0,0)
  assert.equal(ui.labels()[1],'Last')
  g.city=true;g.player.reverseSpeed=2
  ui.draw(g,false,false,0,0)
  assert.deepEqual(ui.labels(),['1,234 m','Last','7'])
})
test('formatting retains the sign at a zero-distance boundary',()=>{
  const ui=rig(),g=road()
  delete g.course
  for(const s of [-0,0,-0]){
    g.player.s=s
    ui.draw(g,false,false,0,0)
    assert.equal(ui.labels()[0],s.toLocaleString('en-US')+' m')
  }
})
test('screen sync and a new drive reconcile same-value fields with the actual DOM',()=>{
  const ui=rig(),g=road()
  ui.draw(g,true,false,0,0)
  const expected=ui.labels()
  for(const restart of [false,true]){
    ui.nodes.forEach(n=>{n.textContent='Other screen'})
    if(!restart)ui.reset()
    ui.draw(restart?{...g}:g,true,false,0,0)
    assert.deepEqual(ui.labels(),expected)
  }
  const writes=ui.nodes.map(n=>n.writes)
  ui.reset()
  ui.draw(g,true,false,0,0)
  assert.deepEqual(ui.nodes.map(n=>n.writes),writes,'identical accessible text is not rewritten')
})
