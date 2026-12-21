import test from 'node:test'
import assert from 'node:assert/strict'
import {eventById} from '../src/city/atlas.js'
import {CityChallenges} from '../src/city/challenges.js'
import {localFront} from '../src/city/climate.js'
import {City} from '../src/city/drive.js'
import {localBook} from '../src/city/records.js'
import {ramanchikId} from '../src/collection.js'
import {setWeather,stepWeather} from '../src/conditions.js'

function setSky(game,sky){
  if(typeof sky==='string')setWeather(game,sky)
  else{
    localFront(game,sky)
    game.time=5
    stepWeather(game)
  }
}
const cases=[
  ['sport','rain',20],['sport',[0,100,0,0],20],['pro','rain',20],
  ['sport',[100,100,0,0],45],['pro',[100,100,0,0],45],
  ['downhill','clear',20],['downhill','rain',45],['downhill',[100,100,0,0],65]
]
for(const [handling,sky,extension] of cases)
  test(`RAMANCHIK Roof Runner, ${handling} / ${sky}: extra run-up preserves an ordinary three-roof clear`,()=>{
    const game=new City(101,ramanchikId,handling),p=game.player
    setSky(game,sky)
    const forecast=game.weather&&JSON.stringify(game.weather)
    game.events=new CityChallenges(localBook(),'Nori',true,()=>{})
    assert.ok(game.travel('roofs'))
    assert.deepEqual([p.x,p.z,p.azimuth],[eventById.roofs.x,eventById.roofs.z+extension,0])
    assert.equal(game.weather&&JSON.stringify(game.weather),forecast,'planning does not advance the actual weather')
    assert.equal(game.events.book.found.has('roofs'),false)
    for(let i=0;i<3200&&!game.hits&&!game.events.book.found.has('roofs')&&p.z>=-250;i++)
      game.step(1/120,{throttle:1})
    assert.ok(game.events.book.found.has('roofs'),'drive from a stop through all three original landing checks')
    assert.deepEqual([game.hits,p.landings,game.warps],[0,3,1])
  })

test('ordinary dry taxi starts, other models, other pins and explicit park positions are unchanged',()=>{
  for(const [variant,handling,sky] of [[ramanchikId,'sport','clear'],[ramanchikId,'pro','mist'],
    [ramanchikId,'adrenaline','rain'],[1,'downhill','rain']]){
    const game=new City(101,variant,handling)
    setSky(game,sky)
    assert.ok(game.travel('roofs'))
    assert.equal(game.player.z,eventById.roofs.z)
  }
  const game=new City(101,ramanchikId,'downhill')
  setSky(game,'rain')
  assert.ok(game.travel('glass'))
  assert.deepEqual([game.player.x,game.player.z],[eventById.glass.x,eventById.glass.z])
  const z=eventById.roofs.z+5
  assert.ok(game.travel('roofs',0,{x:eventById.roofs.x,z,azimuth:0}))
  assert.equal(game.player.z,z)
})
