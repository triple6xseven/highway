import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {setWeather} from '../src/conditions.js'
import {stepSeconds as dt} from '../src/physics/version.js'

// A long powered arc, not a spin recovered only after it has ceased scoring.
// All driver inputs go through City.step; observe the direction of the actual
// planar velocity rather than a dashboard effect, score or commanded slip.
for(const sign of [-1,1])test('ZXC Pro holds a rolling slide through a throttle lift and countersteer '+sign,()=>{
  const game=new City(8274,31,'pro'),p=game.player
  assert(game.travel('drift',0,{x:-480,z:190,azimuth:0}))
  setWeather(game,'clear')
  for(let i=0;p.v<12&&i<600;i++)game.step(dt,{throttle:1})
  assert(p.v>=12)
  let streak=0,longest=0,opposite=0,peak=0,entry=-1
  for(let i=0;i<510;i++){
    const t=i*dt
    if(entry<0&&p.slip*sign>22*Math.PI/180)entry=i
    const release=entry>=0&&i>entry+285,correct=t>=2.1&&t<2.7
    const steering=correct?-.20:entry<0?.48:release?(p.slip*sign>.18?-.42:0):.65
    game.step(dt,{throttle:correct?.8:release?.27:1,steer:sign*steering,
      handbrake:+(entry<0&&t>.09&&t<.34),nitro:false})
    assert(p.alive&&!p.airborne&&p.nitro===0&&!game.hits)
    const raw=p.azimuth-Math.atan2(p.mx,-p.mz)
    const angle=Math.atan2(Math.sin(raw),Math.cos(raw))*180/Math.PI*sign
    peak=Math.max(peak,Math.abs(angle))
    if(angle>=25&&angle<=45&&p.v>7){
      longest=Math.max(longest,++streak)
      if(correct&&steering<0)opposite++
    }else streak=0
  }
  assert(peak<50,'did not rotate into a spin')
  assert(longest*dt>=1.50,'hold 25–45 degrees continuously under power')
  assert(opposite*dt>=.40,'the arc responds to actual opposite steering and does not instantly vanish')
  assert(Math.abs(p.slip)<.04&&p.v>10,'exits forwards, not through an impact or reset')
})
