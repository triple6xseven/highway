import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {RoomProbes} from '../src/room-latency.js'
import {sameRide} from '../src/open-ride.js'

const source=readFileSync(new URL('../src/online.js',import.meta.url),'utf8')
function section(from,to){
  const first=source.indexOf(from),last=source.indexOf(to,first+from.length)
  assert(first>=0&&last>first,'Reconnect test no longer matches online.js')
  return source.slice(first,last)
}

// Use the real City reconnect, quick start and foreground transitions.
// A fake transport stops at discovery; no DOM, network, or wall clock.
const create=runInNewContext(`
({clock,navigator,document,window})=>{
  const idle=()=>{}, inert=new Proxy({}, {get:()=>idle})
  const preparation=inert,ruleDelivery=inert,ghost=inert,friends=inert,crew=inert,records=inert,
    vinyl=inert,away=inert,badge={},probes=new RoomProbes(),performance={now:()=>clock.now}
  const preferences=()=>({length:-5}),quickRules=(saved,length)=>({length}),matchRules=value=>value
  const stopSearch=idle,standDown=idle,teardown=idle,clearInvite=idle,extraRequest=idle,paired=idle,statsOpen=idle,draw=idle,
    notify=idle,nearbyStatus=idle,status=idle,unlock=idle,update=idle,rideOffline=idle,
    driveOffline=idle,rideCompatibility=()=>1,picker={close:idle}
  const setTimeout=clock.setTimeout,clearTimeout=clock.clearTimeout,clearInterval=idle
  const saved={quickMode:'solo',globalGroup:'TEST'}
  const world=()=>saved.quickMode==='global',groupKey=()=>world()?'globalGroup':'lanGroup'
  const available=()=>!document.hidden
  let race={city:true,openLAN:null,time:17,player:{x:13,z:21}}
  let open=null,quick=null,peer=null,inside=false,match=null,friend=null,ready=false,host=true,friendCaps={}
  const discovery=null,clean=null,invited=null
  let method='lan',timer,revision=0,rulesReceived=false,nextLag=0,rules,lastRx=0
  const scans=[]
  let discoveries=0,liveCalls=0,stops=0,hosts=0,searches=0
  const search=()=>{if(inside)searches++}
  const random=()=>81 // Keep the wire ride ID the same so identity is required.
  const activeRace=()=>race
  const stop=()=>stops++
  const endOpen=()=>{open=null}
  const live=descriptor=>{
    liveCalls++
    if(!race.openLAN)race={city:true,openLAN:descriptor,time:0,player:{x:0,z:0}}
  }
  class LanLink {
    constructor(events){this.events=events;this.peer={bridge:{rooms:new Set(['r0'])}}}
    start(){discoveries++;scans.push(this);this.events.ready()}
    close(){this.closed=true}
  }
  const prompt={},me=()=>({nick:'Driver'}),profile=who=>who
  const makeLink=(Link,events)=>new Link(events)
  const advertise=()=>hosts++
  ${section('  let retryCity','  function leave()')}
  ${section('  function finishQuick()','  picker.querySelector(\'button\')')}
  ${section('  function scanQuick(job)','  function rideCompatibility(')}
  ${section("  document.addEventListener('visibilitychange'","  return {\n    dispose,standDown")}
  return {
    start(){saved.quickMode='global';findRide(-5)},
    close,dispose,state:()=>({race,open,quick,discoveries,liveCalls,stops,scans,hosts,searches}),
    admit(){finishQuick();match=race.match={id:81};peer={close:idle}},
    replaceRace(value){race=value},
    enter(){inside=true}
  }
}`,{RoomProbes,sameRide})

function setup(hidden=false){
  let next=0
  const queues=new Map(), browserEvents=new Map(), visibilityEvents=new Map()
  const clock={now:0,
    setTimeout(run,delay){const id=++next;queues.set(id,{run,delay});return id},
    clearTimeout(id){queues.delete(id)}}
  const document={hidden,addEventListener:(name,fn)=>visibilityEvents.set(name,fn)}
  const window={addEventListener:(name,fn)=>browserEvents.set(name,fn)}
  const navigator={onLine:true}
  const app=create({clock,navigator,document,window})
  const retry=()=>{
    const tasks=[...queues.values()].filter(task=>task.delay<20000)
    assert.equal(tasks.length,1,'This ride should own one reconnect timer')
    return tasks[0].run
  }
  return {...app,retry,navigator,claim(){return [...queues.values()].find(task=>task.delay===9000)?.run},
    setHidden(hidden){document.hidden=hidden;visibilityEvents.get('visibilitychange')()},
    pagehide(persisted=true){
      browserEvents.get('pagehide')?.({persisted})
      if(!persisted)app.dispose()
    },
    pageshow(){browserEvents.get('pageshow')?.({persisted:true})},
    online(){browserEvents.get('online')()}}
}

test('backgrounding and foregrounding instant Global City resumes discovery without resetting the drive',()=>{
  const game=setup()
  assert.equal(game.state().discoveries,0)
  game.start()
  const {race,open}=game.state()
  race.time=31
  race.player.x=155
  game.setHidden(true)
  const delayed=game.retry()
  delayed()
  game.online()
  assert.equal(game.state().discoveries,1,'Hidden City must not start another directory scan')
  game.setHidden(false)
  const after=game.state()
  assert.equal(after.discoveries,2)
  assert.equal(after.liveCalls,1)
  assert.strictEqual(after.race,race)
  assert.strictEqual(after.open,open)
  assert.equal(after.race.time,31)
  assert.equal(after.race.player.x,155)
  delayed()
  game.online()
  assert.equal(game.state().discoveries,2,'Only the current scan can own the reconnect')
})

test('an offline disconnect preserves the roaming City, and online wakes one recovery only',()=>{
  const game=setup()
  game.start()
  game.admit()
  const ride=game.state().race
  ride.time=42
  ride.player.z=208
  game.navigator.onLine=false
  game.close('Disconnected')
  const delayed=game.retry()
  delayed()
  assert.equal(game.state().discoveries,1)
  assert.equal(ride.match,null)
  game.navigator.onLine=true
  game.online()
  game.online()
  const after=game.state()
  assert.equal(after.discoveries,2)
  assert.strictEqual(after.race,ride)
  assert.equal(after.race.time,42)
  assert.equal(after.race.player.z,208)
  assert.equal(after.stops,0)
})

test('a queued City retry is not inherited by a replacement ride even when the wire ID is reused',()=>{
  const game=setup()
  game.start()
  game.admit()
  game.close('Disconnected')
  const stale=game.retry()
  const current=game.state().race
  assert.equal(current.match,null)
  game.close(null,false,true)
  const replacement={city:true,time:62,player:{x:222,z:3},openLAN:{...current.openLAN}}
  game.replaceRace(replacement)
  stale()
  assert.equal(game.state().discoveries,1,'The old callback must not scan for the replacement ride')
  assert.strictEqual(game.state().race,replacement)
  assert.equal(game.state().liveCalls,1)
})

test('the current City retry still reconnects without an extra foreground or online event',()=>{
  const game=setup()
  game.start()
  game.admit()
  game.close('Disconnected')
  const {race,open}=game.state()
  const resume=game.retry()
  resume()
  assert.equal(game.state().discoveries,2)
  assert.strictEqual(game.state().race,race)
  assert.strictEqual(game.state().open,open)
  resume()
  assert.equal(game.state().discoveries,2)
})

for(const change of ['race','open descriptor']){
  test('an unfired City timer cannot outlive its '+change,()=>{
    const game=setup()
    game.start()
    game.admit()
    game.close('Disconnected')
    const delayed=game.retry(),{race}=game.state()
    // Replace one owner without explicitly cancelling the timer. If the
    // callback checks only the generation/wire ID, it can still steal this ride.
    if(change==='race')game.replaceRace({...race})
    else race.openLAN={...race.openLAN}
    delayed()
    assert.equal(game.state().discoveries,1)
  })
}


test('a bfcached pending Global search cannot admit after pagehide; pageshow restarts the same ride once',()=>{
  const game=setup()
  game.start()
  const {race,open,scans:[first]}=game.state(),claim=game.claim()
  race.time=73
  race.player.x=241
  game.pagehide() // In a mobile navigation this can precede visibilitychange.
  assert.equal(game.state().quick,null,'pagehide must retire the scan, not just pause the car')
  assert.equal(first.closed,true)
  const stale=game.retry()
  game.online()
  stale()
  assert.equal(game.state().discoveries,1,'even an online edge cannot restart while the page is suspended')
  game.pageshow()
  const after=game.state()
  assert.equal(after.discoveries,2)
  assert.equal(after.liveCalls,1)
  assert.strictEqual(after.race,race)
  assert.strictEqual(after.open,open)
  assert.equal(after.race.time,73)
  assert.equal(after.race.player.x,241)
  stale()
  first.events.ready()
  first.events.rooms([{info:{openRide:1,rideId:81,rules:{length:-5}},join(){
    assert.fail('an old listing must not accept a replacement by wire ID')
  }}])
  claim()
  game.pageshow()
  game.online()
  assert.equal(game.state().hosts,0,'The retired timer cannot reopen the ride')
  assert.equal(game.state().discoveries,2)
})

for(const first of ['pageshow','visible'])test('a disconnected City waits for both BFCache and visibility to resume: '+first+' first',()=>{
  const game=setup()
  game.start()
  game.admit()
  const {race,open}=game.state()
  race.player.z=-310
  game.pagehide()
  game.close('Disconnected')
  const stale=game.retry()
  stale()
  game.setHidden(true)
  game.online()
  assert.equal(game.state().discoveries,1,'Game has not returned from BFCache')
  if(first==='pageshow')game.pageshow()
  else game.setHidden(false)
  assert.equal(game.state().discoveries,1,'The other suspension source is still active')
  if(first==='pageshow')game.setHidden(false)
  else game.pageshow()
  assert.equal(game.state().discoveries,2,'Only the second wake event can start the scan')
  assert.strictEqual(game.state().race,race)
  assert.strictEqual(game.state().open,open)
  assert.equal(race.player.z,-310)
  assert.equal(race.match,null)
  stale()
  game.online()
  assert.equal(game.state().discoveries,2)
})

test('pagehide and visibility notifications do not cancel an admitted healthy room',()=>{
  const game=setup()
  game.start()
  game.admit()
  const {race,open}=game.state(),{match}=race
  game.pagehide()
  game.setHidden(true)
  game.online()
  game.pageshow()
  game.setHidden(false)
  const after=game.state()
  assert.equal(after.discoveries,1)
  assert.equal(after.stops,0)
  assert.strictEqual(after.race,race)
  assert.strictEqual(after.open,open)
  assert.strictEqual(after.race.match,match)
})


test('a document that starts hidden still opens its room directory on first foreground',()=>{
  const game=setup(true)
  game.enter()
  game.setHidden(false)
  assert.equal(game.state().searches,1)
  game.pageshow()
  game.setHidden(false)
  assert.equal(game.state().searches,1,'ordinary pageshow is not a second wake')
})

test('terminal departure cancels the pending search without entering an offline ride or reviving later',()=>{
  const game=setup()
  game.start()
  const {race,scans:[scan]}=game.state(),claim=game.claim()
  game.pagehide(false)
  game.pagehide(false)
  game.pageshow()
  game.online()
  claim()
  const state=game.state()
  assert.equal(scan.closed,true)
  assert.equal(state.quick,null)
  assert.equal(state.hosts,0)
  assert.equal(state.discoveries,1)
  assert.equal(state.liveCalls,1)
  assert.strictEqual(state.race,race)
})
