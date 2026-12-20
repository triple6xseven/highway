import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {City} from '../src/city/drive.js'
import {eventById,zones} from '../src/city/atlas.js'
import {climbs} from '../src/city/climbs.js'
import {rideNames,plane,strip} from '../src/city/test-rides.js'

import {cityParkMatchesLayout} from '../src/mountain-contract.js'

const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
function entry(saved){
  const opens=[],chords=[]
  const ui={cityParkMatchesLayout,world:{},lost:false,saved,race:new City(13,0,'sport'),City,crypto:{
    getRandomValues(a){a[0]=13;return a}
  },zones,eventById,rideNames,restoreMotion(){},setWeather(){},handlingFor:()=> 'sport',linkedSpot:()=>null,
    cityMap:{attach(g){g.events={enabled:true,reset(){}}}},
    parkCity(){},clock:{reset(){}},notify(){},showAssist(){},radio:{unlock(){},chord(note){chords.push(note)}},
    screenChange(next){opens.push([next,ui.race.player.prototype,ui.race.lastStop])}}
  for(const key of ['combo','flow','splashUntil','countdown','zone','lastLanding','lastHits','soloNitroBoost'])
    ui[key]=null
  runInNewContext([
    main.slice(main.indexOf('function afterCityTravel('),main.indexOf('function enterPass(')),
    main.slice(main.indexOf('function enterHangarRide('),main.indexOf('function quickDrive(')),
    'globalThis.enterHangarRide=enterHangarRide;globalThis.beginCity=beginCity;'
  ].join('\n'),ui)
  return {ui,opens,chords}
}

test('Garage Comet builds only the final drive UI and Return to car preserves the old parked pose',()=>{
  const parked=new City(1,0,'sport')
  const park={...parked.player,spot:parked.lastStop}
  const {ui,opens}=entry({variant:0,quickMode:'solo',cityPark:park})
  ui.enterHangarRide(plane,'garage')
  assert.deepEqual(opens,[['drive',plane,'orbital']])
  assert.deepEqual([ui.race.player.x,ui.race.player.z],[strip(plane,0).x,strip(plane,0).z])
  ui.enterHangarRide(0,'city')
  assert.equal(opens.length,2)
  assert.deepEqual([ui.race.player.x,ui.race.player.z,ui.race.player.azimuth],[park.x,park.z,park.azimuth])
})

test('Events Comet still falls back from a saved pass to Orbital, without invisible intermediate drive UIs',()=>{
  const parked=new City(1,0,'sport')
  assert.ok(parked.startRidge(climbs[1],1))
  const park={...parked.player,spot:parked.lastStop}
  assert.ok(park.ridge)
  const {ui,opens}=entry({variant:0,quickMode:'solo',cityPark:park})
  ui.enterHangarRide(plane,'events')
  assert.deepEqual(opens,[['drive',plane,'orbital']])
  ui.enterHangarRide(0,'city')
  assert.equal(ui.race.player.ridge,0)
  assert.equal(ui.race.lastStop,'orbital')
  assert.equal(opens.length,2)
})

test('ordinary City still opens the drive UI during its standard startup',()=>{
  const {ui,opens}=entry({variant:0,quickMode:'solo'})
  ui.beginCity()
  assert.deepEqual(opens,[['drive',0,'glass']])
})
