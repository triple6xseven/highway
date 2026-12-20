import test from 'node:test'
import assert from 'node:assert/strict'
import {BiomeAir} from '../src/city/biome-air.js'
import {biomes,influence} from '../src/city/biomes.js'

const worldDelta=(b,a)=>(b-a+36)%24-12
function state(air,x,z,time){
  air.begin()
  air.add(influence(x,z,900,-660,238,270),.9,.96,1,-2.2,0)
  const {x:cx,z:cz}=biomes[0]
  air.add(influence(x,z,cx,cz),1,.67,.47,.34,1)
  air.update(time)
  return [air.fade,air.drift,air.flicker,...air.color,air.phase]
}

test('Snow and fen particles pass through their real shared edge without a velocity or tint jump',()=>{
  const air=new BiomeAir()
  let previous,sawMix=false
  for(let i=0;i<70;i++){
    const [fade,drift,flicker,r,g,b,phase]=state(air,-1070+i*.5,-688,920+i/60)
    if(flicker>.15&&flicker<.85)sawMix=true
    if(fade>.03&&previous?.[0]>.03){
      assert(Math.abs(drift-previous[1])<.15)
      assert(Math.abs(b-previous[5])<.035)
      assert(Math.abs(worldDelta(phase,previous[6]))<2.2/60+.00001)
    }
    previous=[fade,drift,flicker,r,g,b,phase]
  }
  assert(sawMix,'the fixture must cross the actual shared edge')
})

test('Pure biome intensity stays the same and a long absence cannot teleport live particles',()=>{
  const air=new BiomeAir()
  air.begin();air.add(.8,.9,.96,1,-2.2,0);air.update(1)
  assert.equal(air.fade,.8)
  assert(Math.abs(air.color[0]-.9)<1e-14)
  assert.equal(air.flicker,0)
  const before=air.phase
  air.begin();air.add(.8,.9,.96,1,-2.2,0);air.update(500)
  assert(Math.abs(worldDelta(air.phase,before))<=.22+1e-10)
  air.begin();air.update(800)
  assert.equal(air.fade,0)
})
