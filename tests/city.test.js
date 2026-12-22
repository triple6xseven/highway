import test from 'node:test'
import assert from 'node:assert/strict'
import {sites,contactsAt} from '../src/city/street-plan.js'
import {StreetReplay,StreetState} from '../src/city/street.js'
import {City} from '../src/city/drive.js'
import {handlingFor} from '../src/drive-profile.js'
import {chooseDrive,configureDrive} from '../src/physics/session.js'
import {tuneRuleset} from '../src/physics/version.js'
import {CityChallenges} from '../src/city/challenges.js'
import {localBook} from '../src/city/records.js'
import {biomes,influence} from '../src/city/biomes.js'
import {districtName,wrap,size,eventById,roofs,oceanDepth} from '../src/city/atlas.js'

test('Downhill is a personal city power map, independent of the standalone preference',()=>{
  const saved={handling:'pro',cityDownhill:true}
  assert.equal(handlingFor(saved,-4),'pro')
  const g=new City(101,1,handlingFor(saved,-5)),street=new City(101,1,'sport')
  const input={throttle:1,nitro:true}
  for(let i=0;i<180;i++)for(const r of [g,street])r.step(1/120,input)
  assert.equal(g.surface.preset,'downhill')
  assert(g.surface.free&&g.surface.practice&&!g.surface.citySport)
  assert(g.player.v>0&&g.player.v<street.player.v)
  const here=g.player.x
  assert(chooseDrive(g,'sport',null,{},true))
  assert.equal(g.player.x,here)
  g.step(1/120,input)
  assert(!g.surface.practice)
})

test('All four musical avenues are drivable and their lighting repeats across world seams',()=>{
  for(const area of biomes){
    const game=new City(1,0,'sport'),book=localBook(null),notes=[]
    game.events=new CityChallenges(book,'Taro',true,n=>notes.push(n[0]))
    game.travel(area.id)
    game.player.tank=0
    assert.equal(districtName(area.x,area.z),area.title)
    for(let i=0;i<2000&&game.player.z>=area.z-148;i++)game.step(1/120,{throttle:.6})
    assert.equal(game.hits,0)
    assert.deepEqual(notes.slice(0,3),area.notes)
    assert.ok(book.found.has(area.id)&&game.player.tank>.88)
    const blend=(x,z)=>influence(x,z,area.x,area.z)
    for(let j=40;j<268;j+=59)
      assert.ok(Math.abs(blend(area.x+j,area.z+41)-blend(area.x+j+size,area.z+41-size))<1e-10)
  }
})

test('Street impacts are local, validated, shared once and rewind independently',()=>{
  const game=new City(1,1,'adrenaline')
  const road=new StreetReplay(),remote=new StreetState(),peer={}
  game.travel('orbital',0,{x:13.5,z:127,azimuth:0})
  while(game.time<2&&!game.streets.total)game.step(1/120,{throttle:1})
  assert.equal(game.streets.total,1)
  assert.equal(game.hits,0)
  const packet=game.streets.outgoing(game.time)
  const t=game.time
  assert.equal(remote.receive(packet,{...game.player,x:99},t,peer),undefined)
  assert.equal(remote.receive([[packet[0][0],0,NaN]],game.player,t,peer),undefined)
  assert.deepEqual(remote.receive(packet,game.player,t,peer),packet)
  assert.equal(remote.receive(packet,game.player,t+.02,peer),undefined)
  assert.equal(remote.total,0)
  const late=new StreetState()
  late.join(remote.snapshot(t+.3),t+.3)
  assert.equal(late.active.size,1)
  road.record(game.streets,t)
  road.seek(t-.1)
  assert.equal(road.active.size,0)
  road.seek(t+.01)
  assert.equal(road.audio.sound,'glass')
  road.seek(t+17)
  assert.equal(road.active.size,0)
  road.seek(t+.25,true)
  assert.equal(road.active.size,1)
  assert.equal(road.audio,null)
  assert.equal(game.streets.active.size,1)
})

const deck=roofs.find(r=>r.stage===3)
const roofFinish=deck.z-deck.d*.5
test('Adrenaline keeps its historic three-to-one launch baseline and clears every roof in the faster modern fleet',()=>{
  function time(car,style,legacy=false){
    const game=new City(101,car,style)
    if(legacy){
      // Restore the archived chassis through the production ruleset selector,
      // then select the City power map exactly as a driver does in that run.
      assert(configureDrive(game,'sport',null,{},tuneRuleset))
      game.surface.free=true
      assert(chooseDrive(game,style))
    }
    for(let i=1;i<=1200;i++){
      game.step(1/120,{throttle:1})
      if(game.player.v>=100/3.6)return i
    }
    assert.fail('Could not reach 100 km/h')
  }
  for(let i=0;i<5;i++){
    const oldSport=time(i,'sport',true),oldHot=time(i,'adrenaline',true)
    const sport=time(i,'sport'),hot=time(i,'adrenaline')
    assert.deepEqual([oldSport,oldHot],[[456,102],[564,113],[646,113],[348,116],[439,102]][i])
    assert(3*oldHot<=oldSport,'Tune2 speed ratio')
    // Orbit already sat exactly on 3:1. Sport now accelerates faster on
    // purpose; preserve Adrenaline's absolute sub-second sprint, rather
    // than buffing the fantasy motor to chase a moving denominator.
    assert(hot<=oldHot&&hot<120&&sport<oldSport,'street gains must not slow the Adrenaline launch')
    const game=new City(101,i,'adrenaline')
    game.events=new CityChallenges(localBook(undefined,()=>{},'clear',true),'Nori',true,()=>{})
    game.travel('roofs')
    for(let n=0;n<1500&&game.player.z>roofFinish-32;n++)game.step(1/120,{throttle:1,nitro:true})
    assert(game.events.book.found.has('roofs'))
    assert.equal(game.player.landings,3)
    assert.equal(game.hits,0)
  }
})

test('All five stock cars clear Glassline and the three rooftops at full throttle',()=>{
  for(let i=0;i<5;i++)for(const id of ['glass','roofs']){
    const race=new City(101,i)
    race.events=new CityChallenges(localBook(),'Nori',true,()=>{})
    race.travel(id)
    assert.equal(race.handling,'sport')
    const p=race.player
    for(let n=0;n<2400&&p.z>roofFinish;n++)race.step(1/120,{throttle:1})
    assert(p.z<=roofFinish&&p.hits===0)
    if(id==='roofs')assert.equal(p.landings,3)
    assert(race.events.book.found.has(id))
    assert(Math.abs(wrap(p.z+size)-p.z)<1e-8)
  }
})

test('City scores replace a nickname, survive reload and respect local opt-out and teleport',()=>{
  let raw
  const store={setItem:(_,s)=>raw=s,getItem:()=>raw}
  const book=localBook(store)
  const race=new City(101)
  const events=race.events=new CityChallenges(book,'Nori',true,()=>{})
  const go={throttle:1}
  race.travel('orbital')
  for(let i=0;i<1800&&race.player.z> -210;i++)race.step(1/120,go)
  assert(book.rank('radar')[0].value>1500)
  book.put('radar','nori',1035)
  assert.deepEqual(localBook(store).rank('radar'),[{name:'nori',value:1035}])
  race.travel('slalom')
  for(let i=0;i<900&&race.player.z>eventById.slalom.targetZ-9;i++)race.step(1/120,go)
  assert.equal(events.slalom,1)
  race.travel('long')
  assert.equal(events.slalom,0)
  for(let i=0;i<1800&&!race.player.airborne;i++)race.step(1/120,go)
  assert(race.player.airborne)
  race.travel('dawn')
  events.toggle(race,false)
  for(let i=0;i<2000&&race.player.z> -160;i++)race.step(1/120,go)
  assert(race.player.z< -148)
  assert.equal(book.flight,0)
  assert.equal(book.rank('radar')[0].value,1035)
})

test('An Adrenaline transition charges one exit and banks a clean city line',()=>{
  const game=new City(101,1,'adrenaline')
  const book=localBook(undefined,()=>{},'clear',true)
  game.events=new CityChallenges(book,'Nori',true,()=>{})
  game.travel('orbital')
  let left=0,right=0,links=0,surge=0
  for(let i=-108;i<490;i++){
    const handbrake=+(i>=0&&(i<15||i>=99&&i<109))
    const steer=i<0?0:i<98?.936:i<218?-.94:0
    const throttle=i<0?1:handbrake?0:i<216?.64:.44
    game.step(1/120,{throttle,steer,handbrake,nitro:i>=270&&i<350})
    left=Math.min(left,game.player.slip)
    right=Math.max(right,game.player.slip)
    links=Math.max(links,game.line.links)
    surge=Math.max(surge,game.player.afterglow)
  }
  assert(left<-.31&&right>.31)
  assert.equal(links,1)
  assert.equal(surge,1)
  assert.equal(game.hits,0)
  assert(game.score>300&&book.rank('flow')[0].value===game.score)
  assert(Math.abs(game.player.slip)<.06)
})

test('A natural crest releases the tyres, preserves momentum and compresses the suspension on return',()=>{
  const game=new City(101)
  game.travel('orbital',0,{x:120,z:304,azimuth:0})
  const p=game.player,d=p.dynamics
  let height=0,compression=0,free=0
  for(let n=0;n<2000&&p.z> -70;n++){
    game.step(1/120,{throttle:1,nitro:true})
    if(p.airborne&&p.flight>.04){
      assert.equal(p.launch,'Crest')
      assert.equal(d.frontLoad+d.rearLoad,0)
      assert.equal(d.gradeForce,0)
      assert(p.mz<0)
      height=Math.max(height,p.airY)
      free++
    }
    if(p.landings)compression=Math.min(compression,d.deflection)
  }
  assert(height>.5&&free>24)
  assert(p.landings>0&&compression<-.035&&d.touchSpeed>2)
  assert.equal(p.hits,0)
})

test('Rush Hour rewards close passes and lets the player break a traffic vehicle without stopping',()=>{
  function drive(x){
    const game=new City(1,1,'sport')
    game.travel('rush',0,{x,z:212,azimuth:0})
    for(let i=0;i<1500;i++){
      const p=game.player
      const steer=Math.max(-.55,Math.min(.55,(x-p.x)*.13-p.azimuth*1.1-.041*p.mx))
      game.step(1/120,{throttle:1,steer})
    }
    return game
  }
  const clean=drive(244.95),contact=drive(247)
  assert(clean.trafficFlow.serial>=2)
  assert.equal(clean.hits,0)
  assert(contact.trafficFlow.destroyed>0)
  assert.equal(contact.hits,0)
  assert(contact.player.v>15)
})
test('The extended reef wraps while Orchid Maze stays dry and the southbound jump launches',()=>{
  for(const z of [-480,-900,-1080,1079,800])assert.equal(oceanDepth(0,z),1)
  assert.equal(oceanDepth(0,740),0)
  for(const x of [-320,-240,240,320])assert.equal(oceanDepth(x,-480),1)
  for(const x of [-360,360])assert.equal(oceanDepth(x,-480),0)
  assert.equal(oceanDepth(-480,-480),0)
  const game=new City(101)
  game.travel('sunrise')
  for(let i=0;i<1800&&!game.player.airborne;i++)game.step(1/120,{throttle:1})
  assert.equal(game.player.launch,'Sunrise')
  assert.ok(game.player.mz>0&&game.player.airV>0)
})
test('Tree trunks and metal posts break from either side of a tile edge',()=>{
  const game=new City(1)
  for(const kind of ['palm','pine','post','bollard']){
    const site=sites.find(o=>o.kind===kind)
    for(const dir of [-1,1]){
      const z=site.z+1.6*dir
      assert.ok(contactsAt(site.x,z).includes(site))
      game.travel('orbital',0,{x:site.x,z,azimuth:dir>0?0:Math.PI})
      game.events={enabled:true}
      Object.assign(game.player,{v:27,mz:-27*dir,altitude:site.y})
      const street=new StreetState()
      street.tick(game,1/120)
      assert.ok(street.active.has(site.id))
      game.events=null
    }
  }
  for(const o of sites)assert.ok(contactsAt(o.x+2,o.z-2).includes(o))
})

test('All reef routes cross the seam and clear the sunken halls on throttle',()=>{
  for(const [id,level] of [['vault',0],['orrery',18],['rift',-10]]){
    const game=new City(1)
    game.travel(id)
    const p=game.player
    let reached=false
    for(let i=0;i<2400;i++){
      game.step(1/120,{throttle:1})
      if(Math.abs(p.altitude-level)<.05)reached=true
      if(p.z>0&&p.z<830)break
    }
    assert.ok(reached&&p.z>800&&p.z<830,id)
    assert.equal(game.hits,0,id)
  }
})
