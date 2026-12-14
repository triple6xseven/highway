import test from 'node:test'
import assert from 'node:assert/strict'
import {Arcade} from '../src/arcade.js'
import {chooseDrive} from '../src/physics/session.js'
import {setWeather,sampleWeather} from '../src/conditions.js'
import {checkpoint,restoreCheckpoint} from '../src/checkpoint.js'

test('Wet brakes, shared weather phase and a resumable forecast',()=>{
  function stop(mode){
    const game=new Arcade(17,0)
    chooseDrive(game,'sport')
    setWeather(game,mode)
    game.player.v=100/3.6
    for(let i=0;i<1200&&game.player.v>.14;i++)game.step(1/120,{brake:1})
    assert(game.player.v<=.14&&!game.hits)
    return game.player.s
  }
  assert(stop('rain')>stop('clear')*1.1)
  const host=new Arcade(23),guest=new Arcade(23)
  for(const g of [host,guest])setWeather(g,'cycle')
  for(let i=0;i<1900;i++)host.step(1/120,{})
  const save=checkpoint(host)
  const copy=restoreCheckpoint(save)
  assert.deepEqual(copy.race.weather,host.weather)
  for(const t of [0,41,97,135,180,634]){
    assert.equal(sampleWeather(host.weather,t),sampleWeather(guest.weather,t))
    assert.deepEqual(guest.weather,host.weather)
  }
  const bad=JSON.parse(save)
  bad.sky.v++
  assert.equal(restoreCheckpoint(JSON.stringify(bad)),null)
})
