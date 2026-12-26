import assert from 'node:assert/strict'
import test from 'node:test'
import {Arcade} from '../src/arcade.js'
import {City} from '../src/city/drive.js'
import {setWeather} from '../src/conditions.js'
import {chooseDrive} from '../src/physics/session.js'
import {FrameBudget} from '../src/frame-budget.js'
import {detectDevice,normalizeGraphics,renderPlan,renderCeiling,wetRoadRelief} from '../src/graphics.js'
const ios=detectDevice({userAgent:'Mozilla (iPhone)'}),stock=renderPlan(ios,'auto',normalizeGraphics({}))
const stage=[3,896,414,true],max=renderCeiling(stock,'auto',...stage)
const size=b=>[896,414].map(n=>Math.round(n*b.scale(max)))
function simulate(game,eligible=true){
  const b=new FrameBudget();b.reset(0,.8);b.level=4;b.reserve=1
  const tick=(hz)=>{b.setWidePass(eligible&&wetRoadRelief(stock,ios,...stage,game.weather?.rain??0,b.wideRelief));return b.sample(1/hz,true,max,true,hz)}
  const run=(hz,sec)=>{for(let i=0;i<sec*hz;i++)tick(hz)}
  return {b,run,tick}
}
for(const [name,ride] of [['City',()=>new City(668,31,'sport')],['Highway',()=>{const ride=new Arcade(668,31);assert(chooseDrive(ride,'sport'));return ride}]])test('rainy landscape '+name+' unlocks one last surface only after sustained pressure',()=>{
  const game=ride();setWeather(game,'rain');const wet=simulate(game),old=simulate(game,false),initial=size(wet.b)
  assert.deepEqual(initial,[717,331]);wet.run(60,4);assert(!wet.b.wideRelief);assert.deepEqual(size(wet.b),initial)
  wet.tick(4);wet.run(60,1);assert(!wet.b.wideRelief,'a screenshot interruption is not a slow run')
  // Timings are a controlled rendering workload, not device measurements.
  wet.run(25,4.2);old.run(25,4.2)
  assert(wet.b.wideRelief&&!wet.b.capped);assert(old.b.capped&&!old.b.wideRelief)
  assert.deepEqual(size(wet.b),[616,285]);assert.deepEqual(size(old.b),initial)
  const smaller=size(wet.b);assert(smaller[0]*smaller[1]<.75*initial[0]*initial[1]);assert.equal(game.surface.grip,.795)
  setWeather(game,'clear');wet.run(36,5);assert(wet.b.wideRelief,'no expensive jump immediately after the shower')
  wet.run(60,10);assert(!wet.b.wideRelief);wet.tick(60);assert(!wet.b.widePass)
})
test('dry or healthy rides, portrait, other devices, manual quality, split and filming keep their normal limits',()=>{
  assert(wetRoadRelief(stock,ios,...stage,1,false));assert(!wetRoadRelief(stock,ios,...stage,0,false))
  assert(!wetRoadRelief(stock,ios,3,414,896,true,1,true));assert(!wetRoadRelief(stock,ios,3,896,414,false,1,true))
  for(const [quality,g] of [['eco',{}],['high',{adaptiveQuality:false}],['ultra',{adaptiveQuality:false}],['auto',{target:'60'}],['auto',{adaptiveQuality:false}],['auto',{saver:true}],['auto',{resolution:85}]])
    assert(!wetRoadRelief(renderPlan(ios,quality,normalizeGraphics(g)),ios,...stage,1,true))
  for(const quality of ['high','ultra'])assert(wetRoadRelief(renderPlan(ios,quality,normalizeGraphics({})),ios,...stage,1,true))
  assert(!wetRoadRelief(stock,detectDevice({userAgent:'Android'}),...stage,1,true))
})
