import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {wrap,size} from '../src/city/atlas.js'

test('All five stock cars clear Glassline and the three rooftops at full throttle',()=>{
  for(let i=0;i<5;i++)for(const id of ['glass','roofs']){
    const race=new City(101,i)
    race.travel(id)
    assert.equal(race.handling,'sport')
    const p=race.player
    for(let n=0;n<2400&&p.z> -170;n++)race.step(1/120,{throttle:1})
    assert(p.z<=-170&&p.hits===0)
    if(id==='roofs')assert.equal(p.landings,3)
    assert(Math.abs(wrap(p.z+size)-p.z)<1e-8)
  }
})
