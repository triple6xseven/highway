import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {runInNewContext} from 'node:vm'

const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
const start=source.indexOf('function setHudHidden('),end=source.indexOf('let lastCityHudLayer=',start)
assert(start>=0&&end>start)

function fixture(){
  const calls={text:0,formats:0,styles:0,classes:0,visibility:0},visible={hidden:false,live:false,progress:null}
  const flowDisplay={
    get hidden(){return visible.hidden},set hidden(v){calls.visibility++;visible.hidden=v},
    classList:{toggle(name,v){assert.equal(name,'live');calls.classes++;visible.live=!!v}},
    style:{setProperty(name,x){assert.equal(name,'--comboTime');calls.styles++;visible.progress=x}}
  }
  const race={city:false,lesson:false,multiplier:3,chain:888888,drifting:true,combo:3,comboTime:2,
    trafficFlow:{until:10,clock:3.5},line:{points:1275,links:3}}
  const saved={hideCityDrift:false},flowTitle={textContent:'Flow'},streak={textContent:''}
  const env={flowDisplay,flowTitle,streak,race,saved,combo:0,
    number(n){calls.formats++;return n.toLocaleString('en-US')},
    text(node,v){calls.text++;if(node.textContent!==v)node.textContent=v}}
  const draw=runInNewContext(source.slice(start,end)+'\ndrawFlowHud',env)
  return {calls,visible,flowTitle,streak,race,saved,env,draw}
}

test('hidden standalone and City pass HUD never rebuilds a second score, even as the score rises',()=>{
  for(const city of [false,true]){
    const f=fixture()
    f.race.city=city
    for(let i=0;i<360;i++){
      f.race.chain++
      f.draw(null,!city,false,true,false,city?2:0)
    }
    assert.deepEqual(f.calls,{text:0,formats:0,styles:0,classes:0,visibility:1})
    assert(f.visible.hidden)
    if(city){
      f.draw(null,false,false,false,false,2)
      assert.equal(f.streak.textContent,'TRAFFIC ×2')
      assert.equal(f.visible.progress,1)
    }else{
      f.draw(null,true,false,false,false,0)
      assert.equal(f.streak.textContent,'×3  +889,248')
    }
    assert(!f.visible.hidden)
    assert(f.visible.live)
  }
})

test('visible street drift, Free Roam, tandem and ordinary chain keep their own text and status',()=>{
  const f=fixture()
  f.race.city=true
  f.draw(null,false,false,false,true,0)
  assert.equal(f.flowTitle.textContent,'Drift')
  assert.equal(f.streak.textContent,'×1.75  +1,275')
  f.draw(null,false,false,false,false,5)
  assert.equal(f.flowTitle.textContent,'Flow')
  assert.equal(f.streak.textContent,'TRAFFIC ×5')
  assert.equal(f.visible.progress,1)
  f.race.city=false
  f.draw(null,false,true,false,false,0)
  assert.equal(f.streak.textContent,'3  ×3')
  assert.equal(f.visible.progress,.4)
  const m={tandem:true,team:{chain:1200,streak:1}}
  f.draw(m,true,false,false,false,0)
  assert.equal(f.streak.textContent,'+1,200')
  m.team.chain=0
  f.draw(m,true,false,false,false,0)
  assert(f.visible.hidden)
  f.env.combo=8
  f.draw(null,false,false,false,false,0)
  assert(!f.visible.hidden)
  assert(!f.visible.live)
  assert.equal(f.streak.textContent,'×8')
})
