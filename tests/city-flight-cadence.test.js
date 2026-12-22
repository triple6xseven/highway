import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {LocalFlightPose} from '../src/local-flight-pose.js'
import {TickClock,stepSeconds as dt} from '../src/physics/version.js'

function flight(rate){
  const reference=new City(101,0,'sport'),game=new City(101,0,'sport')
  reference.travel('roofs');game.travel('roofs')
  const pose=g=>[g.time,g.player.altitude,g.player.airY,g.player.airPitch,g.player.tumbleRoll??0,g.player.flight,g.player.airborne,g.player.landings,g.player.hits]
  const tape=[pose(reference)],command={throttle:1}
  for(let i=0;i<1651;i++){reference.step(dt,command);tape.push(pose(reference))}
  const clock=new TickClock(),predictor=new LocalFlightPose()
  let raw=0,forecast=0,n=0,nonzero=0
  for(let frame=0;frame<Math.floor(1650*rate/120);frame++){
    const ticks=clock.add(1/rate)
    for(let i=0;i<ticks;i++){
      if(i===ticks-1)predictor.previous(game)
      game.step(dt,command)
    }
    const p=game.player,before=pose(game),next=tape[clock.ticks+1]
    assert.deepEqual(before,tape[clock.ticks])
    const est=predictor.sample(game,clock.remainder)
    assert.deepEqual(pose(game),before,'display cannot advance a City car or change its contacts')
    if(!p.airborne||!next?.[6]||p.flight<.12||p.airY<1.6||next[7]!==p.landings||next[8]!==p.hits)continue
    // City altitude is world-space; airY alone jumps as the terrain below
    // changes from roof deck to the street. Measure the actual vertical path.
    const y=p.altitude+(next[1]-p.altitude)*clock.remainder
    raw=Math.max(raw,Math.abs(y-p.altitude));forecast=Math.max(forecast,Math.abs(y-p.altitude-est.rise))
    if(est.rise)nonzero++
    n++
  }
  return {raw,forecast,n,nonzero}
}

test('real City roof jumps stay exact at 120 Hz and smooth the world altitude on 90 Hz display frames',t=>{
  const sixty=flight(60),ninety=flight(90)
  assert(sixty.n>20&&ninety.n>20)
  assert.equal(sixty.raw,0);assert.equal(sixty.forecast,0);assert.equal(sixty.nonzero,0)
  assert(ninety.raw>.02&&ninety.nonzero>20)
  assert(ninety.forecast<.003,'fractional altitude follows actual ballistic motion, not the changing roof underneath')
  t.diagnostic('City 90 Hz: maximum height disagreement '+(100*ninety.raw).toFixed(2)+' → '+(100*ninety.forecast).toFixed(2)+' cm, '+ninety.n+' airborne frames')
})
