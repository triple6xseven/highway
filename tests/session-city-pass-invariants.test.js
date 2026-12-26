import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {createRidePreparation} from '../src/ride-preparation.js'
import {createHandoffOwner} from '../src/handoff-owner.js'
import {City} from '../src/city/drive.js'
import {climbs} from '../src/city/climbs.js'
import {eventById,zones} from '../src/city/atlas.js'
import {cityParkingPose,createCityParkingSave} from '../src/city/parking-save.js'
import {cityDescentBlock,cityStandaloneDescent,cityStandaloneDescents} from '../src/city/descent-entry.js'
import {orbitEntryBlock,orbitalDescentIndex} from '../src/city/orbit-gate.js'
import {cityParkMatchesLayout,mountainRoute,mountainRoutes,passIndexFromPose,tougeLength} from '../src/mountain-contract.js'
import {handlingFor} from '../src/drive-profile.js'
import {setWeather} from '../src/conditions.js'
import {TickClock,stepSeconds} from '../src/physics/version.js'
import {recordStore} from '../src/physics/session.js'
import {Race} from '../src/race.js'
import {Drift} from '../src/drift.js'
import {courseLength} from '../src/drift-track.js'
import {PassRun,passEnabled} from '../src/pass-run.js'
import {PassRecorder} from '../src/leader-recorder.js'
import {isSoloNitroPractice} from '../src/nitro-practice.js'
import {passes,selectPass,passIndex as selectedPass,isLocalPass} from '../src/touge-track.js'
import {skies as mountainSkies} from '../src/touge-sky.js'
import {mountainCard} from '../src/mountain-cards.js'
import {activatePass,startPass,stepPass} from '../src/touge-run.js'
import {soloNitroBoost} from '../src/physics/nitro.js'

const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
const boards=readFileSync(new URL('../src/pass-boards.js',import.meta.url),'utf8')
function code(from,to,source=main){
  const first=source.indexOf(from),last=source.indexOf(to,first+from.length)
  assert(first>=0&&last>first,'Find production transition '+from)
  return source.slice(first,last)
}
function localBoards(){
  return runInNewContext(`
    let run,owner,watchRequest,pending,active,prior,generation=0
    const leaders={clear(){}},shareRuns=()=>false,finish=()=>{}
    ${code('  function attach(g){','  function hide(){',boards)}
    ({get run(){return run},tick,warm(){}})
  `,{saved:{},ghostFinishSource:()=>undefined,PassRun,PassRecorder,passEnabled,isSoloNitroPractice,mountainRoute,passIndexFromPose,get passIndex(){return selectedPass}})
}

// Real launch/return handlers plus simulation, fixed-step clock and storage
// guards. Stand in only for rendering, DOM, persistence and input hardware.
function fixture(t){
  const previous=selectedPass
  t.after(()=>selectPass(previous))
  const noop=()=>{},frames=new Map(),buttons=new Map(),ack=[],attached=[]
  let frame=0,chooser,warm=true
  const caption={textContent:'Chertogi Goroda'},cityButton={querySelector:()=>caption,disabled:false}
  const notices={hidden:false},roots={city:cityButton,startNitroPractice:{},notice:notices}
  const directions=[1,-1].map(side=>({dataset:{side},setAttribute:noop}))
  class Dialog {
    picks=[]
    classList={toggle:noop}
    querySelectorAll(){return directions}
    querySelector(tag){return tag==='div'?{append:button=>this.picks.push(button)}:{}}
    showModal(){this.open=true}
    close(){this.open=false;this.onclose?.()}
    remove(){this.open=false}
  }
  const clock=new TickClock(),saved={quickMode:'solo',variant:0,handling:'sport',weather:'clear'}
  const standings=localBoards(),localLaunch=createHandoffOwner()
  const ui={City,Drift,Race,courseLength,tougeLength,saved,cityParkingPose,cityDescentBlock,cityStandaloneDescent,orbitEntryBlock,orbitalDescentIndex,createCityParkingSave,cityParkMatchesLayout,eventById,zones,handlingFor,
    setWeather,soloNitroBoost,startPass,passes,mountainSkies,mountainCard,mountainRoute,selectPass,isLocalPass,recordStore,clock,
    get passIndex(){return selectedPass},
    race:new Race(),phase:'menu',lost:false,pair:null,split:null,navigator:{onLine:false},
    world:{warmCity:()=>warm},cityAssetsAvailable:()=>true,
    document:{hidden:false,body:{append:node=>{chooser=node}},createElement:tag=>tag==='dialog'?new Dialog():{dataset:{}}},
    localLaunch,localRidePreparation:createRidePreparation(cb=>{frames.set(++frame,cb);return frame},id=>frames.delete(id),localLaunch),
    el:id=>roots[id],click:(id,callback)=>buttons.set(id,callback),
    standings,mountain:{free:noop},cityMap:{attach:g=>attached.push(g)},
    radio:{unlock:noop,chord:noop},input:{recenter:noop},restoreMotion:noop,
    linkedSpot:()=>null,linkedMountain:()=>null,underwater:()=>false,showAssist:noop,notify:noop,hud:noop,
    crypto:{getRandomValues:array=>{array[0]=27;return array}},
    save:()=>{ack.push(saved.cityPark);return true},
    screenChange:next=>{ui.phase=next}
  }
  runInNewContext([
    code('function chooseSummit(','const saveCityParking='),
    code('const saveCityParking=','function recoverCity(){'),
    code('function afterCityTravel(','function canRetry(){'),
    code('function goSpot(','function pause('),
    code('function home(){','function toRoom(){'),
  ].join('\n'),ui)
  return {ui,clock,standings,ack,attached,cityButton,caption,clickCity:()=>buttons.get('city')(),
    pick(i,side){
      assert.deepEqual(chooser.picks.map(button=>button.dataset.routeId),mountainRoutes.map(route=>route.id),
        'Each real picker card uses its ordinary, stable mountain identity, in order')
      directions.find(b=>b.dataset.side===side).onclick()
      chooser.picks.find(button=>button.dataset.routeId===mountainRoute(i).id).onclick()
    },
    setWarm:value=>warm=value,
    next(){
      const [id,cb]=frames.entries().next().value
      frames.delete(id)
      cb()
    },
    pending:()=>[...frames.values()][0]}
}

test('connected City pass preserves its world and clock while resetting only frame accumulation',t=>{
  const {ui,clock,standings,attached,clickCity}=fixture(t)
  clickCity()
  const city=ui.race,gate=climbs[9]
  const step={throttle:.4}
  for(let i=clock.add(1/4);i>0;i--)city.step(stepSeconds,step)
  const time=city.time,streets=city.streets
  assert(time>0)
  assert.equal(clock.ticks,30)
  assert(ui.enterPass(gate,1))
  assert.equal(ui.race,city)
  assert.equal(city.streets,streets)
  assert.equal(city.player.ridge,gate.pose)
  assert.equal(city.time,time)
  assert.equal(clock.ticks,0)
  const run=standings.run
  assert.equal(run.owner,city)
  assert.equal(run.index,gate.index)
  for(let i=clock.add(1/4);i>0;i--)city.step(stepSeconds,step)
  const after=city.time
  assert(after>time)
  ui.goSpot('glass')
  standings.tick(city)
  assert.equal(ui.race,city)
  assert.equal(city.player.ridge,0)
  assert.equal(city.time,after)
  assert.equal(city.streets,streets)
  assert.equal(clock.ticks,0)
  assert.equal(run.index,-1)
  assert.deepEqual(attached,[city])
})

test('Downhill uses a separate owner and returning restores City parking, not stale warm-up or pass time',t=>{
  const f=fixture(t),{ui,clock,standings,ack,attached}=f
  f.clickCity()
  const city=ui.race
  assert(ui.enterPass(climbs[9],1))
  for(let n=0;n<6;n++)city.step(stepSeconds,{})
  const cityTime=city.time,parking=cityParkingPose(city),cityRun=standings.run
  ui.home()
  assert.deepEqual(ack,[parking])
  f.setWarm(false)
  f.clickCity()
  const late=f.pending()
  assert.equal(typeof late,'function')
  assert.equal(f.cityButton.disabled,true)

  ui.chooseSummit()
  assert.equal(f.cityButton.disabled,false)
  assert.equal(f.pending(),undefined)
  f.pick(2,-1)
  const downhill=ui.race
  assert.notEqual(downhill,city)
  assert.equal(downhill.course.index,2)
  assert.equal(downhill.course.direction,-1)
  assert.equal(clock.ticks,0)
  const command={throttle:.4}
  assert(activatePass(downhill,command))
  for(let i=clock.add(1/4);i>0;i--){
    downhill.step(stepSeconds,command)
    standings.tick(downhill)
    stepPass(downhill)
  }
  assert.equal(downhill.pass.ticks,30)
  assert.notEqual(standings.run,cityRun)
  assert.equal(standings.run.owner,downhill)
  assert.equal(cityRun.owner,city)
  const downhillRun=standings.run
  assert.equal(city.time,cityTime)
  assert.equal(ui.saved.cityPark,ack[0])

  ui.home()
  f.clickCity()
  const current=f.pending()
  assert.equal(typeof current,'function')
  f.setWarm(true)
  late() // Same menu phase, but a different preparation owns it now.
  assert.equal(ui.phase,'menu')
  assert.equal(f.pending(),current)
  assert.equal(f.cityButton.disabled,true)
  assert.deepEqual(attached,[city])
  f.next()
  const returned=ui.race
  assert.equal(ui.phase,'drive')
  assert.equal(f.cityButton.disabled,false)
  assert.equal(f.caption.textContent,'Chertogi Goroda')
  assert.notEqual(returned,city)
  assert.notEqual(returned,downhill)
  assert.deepEqual(cityParkingPose(returned),parking)
  assert.equal(returned.time,0)
  standings.tick(returned)
  assert.notEqual(standings.run,downhillRun)
  assert.equal(standings.run.owner,returned)
  assert.equal(standings.run.elapsed,0)
  assert.equal(clock.ticks,0)
  assert.equal(ui.saved.cityPark,ack[0])
  assert.deepEqual(attached,[city,returned])
})

test('City standalone descents use regular Solo course identities and restore the exact outbound park',t=>{
  const f=fixture(t),{ui}=f
  assert.deepEqual(cityStandaloneDescents.map(route=>route.name),['Sunline FM','Lantern Rest','Black Sun','Orbital Descent','Eclipse Cathedral','Bassline Highway'])
  for(const route of cityStandaloneDescents){
    assert.equal(route.pose,route.index===16?15:route.index===14?16:route.index<=13?route.index+1:null)
    assert.equal(route.replay,route.index===16?18:route.index===14?19:route.index<=13?route.index+4:null)
    assert.equal(passes[route.index][0],route.name)
    f.clickCity()
    const city=ui.race
    const park=cityParkingPose(city)
    assert(ui.enterStandaloneDescent(route.index))
    assert.notEqual(ui.race,city)
    assert(!ui.race.city&&ui.race.course&&!ui.race.match&&!ui.race.openLAN)
    assert.equal(selectedPass,route.index)
    assert.deepEqual(ui.saved.cityPark,park)
    assert.deepEqual(ui.race.returnCity,park)
    ui.turnPass()
    assert.equal(ui.race.course.direction,-1)
    assert.deepEqual(ui.race.returnCity,park)
    ui.saved.cityPark={...park,x:park.x+120}
    ui.linkedSpot=()=>{throw new Error('an old invitation must not redirect a City return')}
    ui.phase='pause'
    assert(ui.returnFromCityDescent())
    assert.equal(ui.phase,'drive')
    assert(ui.race.city&&!ui.race.openLAN&&!ui.race.returnCity)
    assert.deepEqual(cityParkingPose(ui.race),park)
    assert.equal(selectedPass,0)
    ui.linkedSpot=()=>null
    ui.home()
  }
})

test('shared, split, active-event and stale route requests never replace the City ride or its parking',t=>{
  const f=fixture(t),{ui}=f
  f.clickCity()
  const ride=ui.race,guardedRide={...ride}
  for(const [key,value] of [['match',{}],['openLAN',{}],['splitTags',[]],['daily',{status:'running'}]]){
    const previous=ride[key]
    ride[key]=value
    assert(!ui.enterStandaloneDescent(11))
    assert(!ui.enterStandaloneDescent(14))
    ride[key]=previous
  }
  ui.pair={}
  assert(!ui.enterStandaloneDescent(11))
  ui.pair=null
  for(const index of [0,10,17,-1,'11',undefined])assert(!ui.enterStandaloneDescent(index))
  ui.document.hidden=true
  assert(!ui.enterStandaloneDescent(12))
  ui.document.hidden=false
  assert.strictEqual(ui.race,ride)
  assert.equal(ride.warps,guardedRide.warps)
  assert.deepEqual(f.ack,[])
  assert.equal(ui.saved.cityPark,undefined)
})
