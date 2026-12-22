import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {City} from '../src/city/drive.js'
import {DailyAttempt,dailyBook,dailyRide} from '../src/city/daily.js'
import {driveLabel,driveOptions,freeHandling} from '../src/duel.js'
import {selectHandling} from '../src/drive-profile.js'
import {chooseDrive} from '../src/physics/session.js'
import {presetName,hasDriverSport} from '../src/physics/version.js'
import {isSoloNitroPractice} from '../src/nitro-practice.js'

const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
const online=readFileSync(new URL('../src/online.js',import.meta.url),'utf8')
function code(source,from,to){
  const first=source.indexOf(from),last=source.indexOf(to,first+1)
  assert(first>=0&&last>first,'Find production handling '+from)
  return source.slice(first,last)
}

// Real pause settings callback, shared room send/receive gates, City
// vehicle, and Daily judge. Only the screen/storage and transport are fake.
const mount=runInNewContext(`({race,saved,send})=>{
  const no=()=>{},away={flushLocalPause:()=>true},phase='pause'
  const [open,match]=[race.openLAN,race.match],host=!!match?.host
  const friend={},friendCaps={handles:true},peer={},compatibleDrive=()=>true
  const save=no,spread=send,close=no,notify=no,sync=no,showAssist=no,storeRun=no
  let rules=match?.rules,revision=0
  const cityMap={attach:no},input={clear:no}
  const menus={handlingMode:{children:driveOptions(-5).filter(p=>p!=='personal').map(value=>({dataset:{value}}))},cityPreset:{children:[]},driveSetup:{}}
  const el=id=>menus[id]
  ${code(main,'function activeRules(){','function cameraControls(){')}
  const onPhysics=applyPhysics
  ${code(online,'  function setHandling(preset){','  function clearInvite(')}
  const room={switchHandling}
  ${code(main,'function selectCitySetup(value){','for(const button of el(\'wheelSide\').children)')}
  function receive(m){
    ${code(online,"      if(m.type==='handling'){","      if(m.type==='passBoard')")}
  }
  return {race,saved,receive,choose:p=>menus.handlingMode.children.find(b=>b.dataset.value===p).onclick()}
}`,{driveLabel,driveOptions,freeHandling,selectHandling,presetName,hasDriverSport,chooseDrive,isSoloNitroPractice})

function driver(role,physics='personal',send=()=>true){
  const match=role==='solo'?null:{id:3,host:role==='host',localAway:true,away:true,rules:{length:-5,physics}}
  const city=new City(3,0,'sport',null,{},match)
  const book=dailyBook(),route=dailyRide(22000*86400000),submitted=[]
  const create=()=>city.daily=new DailyAttempt(route,city,book,(ms,day)=>submitted.push([ms,day]))
  create()
  return {...mount({race:city,saved:{handling:'sport',variant:0},send}),route,book,submitted,create,
    gate(i,time=1+i*3){
      const target=route.gates[i],{player}=city
      city.time=time
      Object.assign(player,{z:target.z-1,x:target.x,v:24,airY:0})
      city.daily.tick(city,target.x,target.z+1,.1)
    },
    finish(){for(let i=1;i<route.gates.length;i++)this.gate(i)}
  }
}

function notRecorded(d){
  d.finish()
  assert.equal(d.race.daily.status,'failed','a mixed-preset City Daily may not reach the record writer')
  assert.equal(d.race.daily.reason,'Handling changed')
  assert.deepEqual(d.submitted,[])
  assert.equal(d.book.best(d.route.day),null)
}

for(const role of ['solo','guest'])test(role+' may switch own preset, but cannot carry a started Daily Sprint across it',()=>{
  const d=driver(role),vehicle=d.race.player.dynamics,world=d.race.streets
  d.gate(0)
  assert.equal(d.race.daily.status,'running')
  const s=d.race.player.x,z=d.race.player.z
  d.choose('pro')
  assert.equal(d.race.handling,'pro')
  assert.equal(d.race.player.x,s)
  assert.equal(d.race.player.z,z)
  assert.equal(d.race.player.dynamics,vehicle)
  assert.equal(d.race.streets,world)
  // Reverting in the same pause cannot re-arm a ranked attempt.
  d.choose('sport')
  notRecorded(d)
  d.choose('pro')
  d.create()
  d.gate(0)
  d.finish()
  assert.equal(d.race.daily.status,'done','a new Daily can use the selected preset')
  assert.equal(d.submitted.length,1)
  d.choose('sport')
  assert.equal(d.race.daily.status,'done','a real result stays earned after changing preset')
})

test('fixed room policy locks the guest button; the accepted host revision retires both Daily attempts',()=>{
  const wire=[]
  const h=driver('host','sport',packet=>{wire.push(packet);return true})
  const g=driver('guest','sport')
  for(const d of [h,g])d.gate(0)
  g.choose('pro')
  assert.equal(g.race.handling,'sport')
  assert.equal(g.race.daily.status,'running')
  h.choose('pro')
  assert.equal(wire.length,1)
  g.receive(wire[0])
  assert.equal(g.race.handling,'pro')
  for(const d of [h,g]){
    assert.equal(d.saved.handling,'sport','room rules must not become a personal profile')
    assert.equal(d.race.match.rules.physics,'pro')
    notRecorded(d)
  }
})
