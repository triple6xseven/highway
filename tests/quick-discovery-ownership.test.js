import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {EventEmitter} from 'node:events'
import {runInNewContext} from 'node:vm'
import {LanLink} from '../src/lan.js'
import {sameRide} from '../src/open-ride.js'

const source=readFileSync(new URL('../src/online.js',import.meta.url),'utf8')
function part(from,to){
  const first=source.indexOf(from),last=source.indexOf(to,first+from.length)
  assert(first>=0&&last>first,'Quick discovery test no longer matches online.js')
  return source.slice(first,last)
}

// Real Quick callbacks and LAN channel ownership, with an in-memory
// transport that can close synchronously while attempting a knock.
const create=runInNewContext(`
({LanLink,world,setTimeout,clearTimeout})=>{
  const stops=[],prompt={}
  const idle=()=>{},picker={showModal:idle,close:idle}
  const unlock=idle,update=idle,available=()=>true,stopSearch=idle,nearbyStatus=idle,live=idle
  const saved={},groupKey=()=>'group',rideCompatibility=()=>1,quickRules=(_,length)=>({length}),matchRules=value=>value
  const me=()=>({nick:'guest'}),profile=who=>who
  let quick=null,peer=null,open=null,host=true,rules=null,discovery=null
  function close(reason){stops.push(reason);finishQuick();peer?.close();peer=null}
  function advertise(){stops.push('attempted to host')}
  ${part('  function makeLink(','  function hideLobby(')}
  ${part('  function finishQuick()','  picker.querySelector(\'button\')')}
  ${part('  function scanQuick(job)','  function rideCompatibility(')}
  return {start:()=>findRide(-1),close,state:()=>({quick,peer,open,host,prompt:prompt.textContent,stops})}
}`,{sameRide})

function setup(t,world=true){
  t.mock.timers.enable({apis:['setTimeout']})
  const scans=[]
  class FixtureLink extends LanLink{
    start(host){
      this.host=host
      this.peer={bridge:{rooms:new Set(['r0'])},destroy(){}}
      scans.push(this)
      this.events.ready()
    }
  }
  const game=create({LanLink:FixtureLink,world:()=>world,setTimeout,clearTimeout})
  game.start()
  t.after(()=>game.close())
  function offer(scan,id,{fail=false}={}){
    const c=Object.assign(new EventEmitter(),{
      peer:'r0',open:true,packets:[],
      close(){if(this.open){this.open=false;this.emit('close')}},
      send(raw){this.packets.push(JSON.parse(raw));if(fail)this.close()}
    })
    scan.watch(c)
    c.emit('open')
    c.emit('data',JSON.stringify({type:'preview',
      data:{rules:{length:-1},driver:{nick:'host'},rideId:id,openRide:1}}))
    return c
  }
  return {...game,scans,offer}
}

for(const world of [true,false])test((world?'Global':'LAN')+' retries a join whose channel dies synchronously on knock',t=>{
  const game=setup(t,world)
  const [first]=game.scans,job=game.state().quick
  assert.deepEqual(game.offer(first,23,{fail:true}).packets.map(p=>p.type),['knock'])
  assert.equal(first.closed,true)
  assert.equal(game.state().quick,job)
  assert.equal(game.state().peer,null)
  assert.equal(game.scans.length,2)
  const replacement=game.scans[1]
  first.events.ready()
  first.events.rooms([{info:{rules:{length:-1},openRide:1,rideId:23},join(){assert.fail('stale room reused')}}])
  const next=game.offer(replacement,24)
  assert.deepEqual(next.packets.map(p=>p.type),['knock'])
  assert.equal(game.state().peer,replacement)
  assert.equal(game.state().open.id,24)
  assert.equal(game.state().host,false)
  t.mock.timers.tick(world?9000:3400)
  assert.equal(game.state().stops.length,0)
})

test('the original quick deadline and one-failed-join limit survive scan replacement',t=>{
  const game=setup(t)
  const [first]=game.scans
  t.mock.timers.tick(8500)
  game.offer(first,23,{fail:true})
  const second=game.scans[1]
  assert.ok(second)
  game.offer(second,24,{fail:true})
  assert.equal(game.scans.length,2)
  assert.equal(game.state().quick,null)
  assert.equal(game.state().stops.length,1)
  t.mock.timers.tick(20000)
  assert.equal(game.state().stops.length,1)
})

test('a live replacement still uses the original twenty-second quick deadline',t=>{
  const game=setup(t)
  t.mock.timers.tick(8500)
  game.offer(game.scans[0],23,{fail:true})
  const replacement=game.scans[1]
  game.offer(replacement,24)
  t.mock.timers.tick(11499)
  assert.equal(game.state().peer,replacement)
  t.mock.timers.tick(1)
  assert.equal(game.state().peer,null)
  assert.equal(game.state().quick,null)
  assert.equal(game.state().stops.at(-1),'Connection timed out')
})

test('a catalog callback nested inside a pending knock cannot start a second join',t=>{
  const game=setup(t)
  const [scan]=game.scans
  const info=id=>({rules:{length:-1},driver:{nick:'host'},rideId:id,openRide:1})
  let duplicate=0
  scan.events.rooms([{info:info(23),join(){
    scan.events.rooms([{info:info(24),join(){duplicate++;return true}}])
    return true
  }}])
  assert.equal(duplicate,0)
  assert.equal(game.state().open.id,23)
  assert.equal(game.state().peer,scan)
})

test('cancelled quick searches cannot start hosting or join a later job',t=>{
  const game=setup(t)
  const [first]=game.scans
  game.close()
  game.start()
  first.events.ready()
  first.events.rooms([])
  first.events.rooms([{info:{rules:{length:-1},openRide:1,rideId:23},join(){assert.fail('cancelled scan joined')}}])
  assert.equal(game.scans.length,2)
  assert.equal(game.state().stops.length,1)
  assert.equal(game.state().peer,null)
  assert.equal(game.state().prompt,'Finding a driver…')
})
