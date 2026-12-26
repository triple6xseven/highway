import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {City} from '../src/city/drive.js'
import {CityMatch} from '../src/city/session.js'
import {DailyAttempt} from '../src/city/daily.js'
import {orbitArrival,orbitEntryBlock,orbitalDescentIndex} from '../src/city/orbit-gate.js'
import {cityStandaloneDescent,cityDescentBlock} from '../src/city/descent-entry.js'
import {cityParkingPose,createCityParkingSave} from '../src/city/parking-save.js'
import {soloNitroBoost} from '../src/physics/nitro.js'
import {mountainRoutes} from '../src/mountain-contract.js'
import {eventById} from '../src/city/atlas.js'

const ordinary=()=>({city:true,player:{x:486,z:225,altitude:0,azimuth:0,ridge:0,climb:0},lastStop:'glass'})
test('pause, pagehide and Home share one receipt for an unchanged City position',()=>{
  const saved={},positions=[]
  const remember=createCityParkingSave(saved,()=>{positions.push({...saved.cityPark});return true})
  const ride=ordinary()
  assert.equal(remember(ride),true)
  assert.equal(remember(ride),false)
  assert.equal(remember(ride),false)
  ride.player.x+=4
  assert.equal(remember(ride),true,'backgrounding after a peer move saves the new pose')
  assert.deepEqual(positions.map(v=>v.x),[486,490])
  assert.equal(saved.cityPark.spot,'glass')
})
test('unavailable storage is retried and an uncommitted parking object never suppresses a write',()=>{
  const saved={};let writes=0,available=false
  const remember=createCityParkingSave(saved,()=>{writes++;return available})
  const ride=ordinary()
  assert(remember(ride))
  assert(remember(ride))
  available=true
  assert(remember(ride))
  assert(!remember(ride))
  saved.cityPark={...saved.cityPark}
  assert(remember(ride),'an outside writer changed the owned parking object')
  assert.equal(writes,4)
})
test('park eligibility and vista/pass metadata survive separation from the UI lifecycle',()=>{
  const ride=ordinary()
  const changed=[{...ride,city:false},{...ride,daily:{}},{...ride,arena:{active:true}},
    {...ride,nitroRule:soloNitroBoost},{...ride,player:{...ride.player,altitude:NaN}},
    {...ride,player:{...ride.player,airborne:true}},{...ride,player:{...ride.player,prototype:1}}]
  for(const entry of changed)assert.equal(cityParkingPose(entry),null)
  assert.equal(cityParkingPose({...ride,lastStop:'solstice',lastVista:'windglass'}).vista,'windglass')
  assert.equal(cityParkingPose({...ride,lastStop:'glass',lastVista:'windglass'}).vista,undefined)
  const extra=mountainRoutes.find(route=>route.layout>1)
  assert.ok(extra)
  const entered={...ride,lastStop:eventById[extra.id]?.id,player:{...ride.player,ridge:extra.pose,climb:75}}
  assert.equal(cityParkingPose(entered).layout,extra.layout)
  assert.equal(cityParkingPose(entered).vista,undefined)
  assert.equal(cityParkingPose(new City(77)).spot,'orbital')
})

// Exercise the real map action with real City/parking/day-attempt owners.
// Stop at the boundary that constructs the standalone Downhill ride.
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
function source(from,to){
  const first=main.indexOf(from),last=main.indexOf(to,first+from.length)
  assert(first>=0&&last>first,'Find production City handoff '+from)
  return main.slice(first,last)
}
function descent(race){
  const launches=[],notices=[],writes=[],saved={}
  const enter=runInNewContext([
    source('const saveCityParking=','function recoverCity('),
    source('function standaloneCityBlock(','function wireCity('),
    '()=>enterStandaloneDescent(orbitalDescentIndex)'
  ].join('\n'),{race,saved,createCityParkingSave,cityParkingPose,cityStandaloneDescent,cityDescentBlock,orbitalDescentIndex,
    save:()=>{writes.push(saved.cityPark);return true},
    phase:'drive',world:{},lost:false,document:{hidden:false},pair:null,
    notify:label=>notices.push(label),begin:options=>launches.push(options)})
  return {enter,launches,notices,writes,saved}
}
function sprint(game,status){
  const attempt=game.daily=new DailyAttempt({gates:[{x:0,z:13,width:10},{x:0,z:0,width:10}]},
    game,{record:()=>true})
  if(status==='failed'){attempt.fail(game.time,'Missed gate');return}
  if(status==='ready')return
  // Feed one normal gate crossing to arm the real clock, and a second one
  // to settle it if this fixture represents a completed challenge.
  const simulation={hits:game.hits,warps:game.warps,time:1,player:{x:0,z:12,airY:0,v:10}}
  attempt.tick(simulation,0,14,.2)
  if(status==='done'){
    simulation.player.z=-1
    simulation.time=2
    attempt.tick(simulation,0,1,.2)
  }
  assert.equal(attempt.status,status)
}

test('Orbital Descent saves the real City position after a settled sprint or when explicitly leaving an unstarted one',()=>{
  for(const status of ['done','failed','ready']){
    const city=new City(77)
    assert(city.travel('orbital',0,orbitArrival))
    const expected=cityParkingPose(city)
    sprint(city,status)
    assert.equal(orbitEntryBlock(city),'')
    assert.deepEqual(cityParkingPose(city),status==='ready'?null:expected,
      'Ordinary parking still leaves the unstarted sprint alone')
    const attempt=city.daily,{enter,launches,notices,writes,saved}=descent(city)
    assert(enter(),`Opening Orbital Descent after Daily status ${status}`)
    assert.equal(launches.length,1)
    assert.equal(launches[0].route.pass,orbitalDescentIndex)
    assert.deepEqual(launches[0].route.returnCity,expected)
    assert.deepEqual(notices,[])
    assert.deepEqual(writes,[expected])
    assert.deepEqual(saved.cityPark,expected)
    // The parking receipt is a pose, not a lingering Daily owner.
    assert.equal(city.daily,attempt)
    const returned=new City(77)
    assert(returned.travel(saved.cityPark.spot,0,saved.cityPark))
    assert.deepEqual(cityParkingPose(returned),expected)
    assert.equal(returned.daily,undefined)
  }
})

test('an active sprint, open host or attached guest cannot hand off City to the standalone descent',()=>{
  const active=new City(77),host=new City(77),guest=new City(77)
  sprint(active,'running')
  assert.equal(cityParkingPose(active,{leaveUnstartedDaily:true}),null)
  host.openLAN={host:true,instant:true}
  guest.match=new CityMatch(77,{},false,{nick:'Host'},0,{send:()=>true},new Map(),true)
  for(const city of [active,host,guest]){
    const {enter,launches,writes}=descent(city)
    assert.equal(enter(),false)
    assert.deepEqual(launches,[])
    assert.deepEqual(writes,[])
  }
})
