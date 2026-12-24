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
({LanLink,world,setTimeout,clearTimeout,length})=>{
  const stops=[],prompt={},activeRace=()=>({city:true,openLAN:{instant:true}})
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
  return {start:()=>findRide(length),close,state:()=>({quick,peer,open,host,prompt:prompt.textContent,stops})}
}`,{sameRide})

function setup(t,world=true,length=-1){
  t.mock.timers.enable({apis:['setTimeout']})
  const scans=[]
  class FixtureLink extends LanLink{
    start(host){
      this.host=host
      this.prefix='r'
      this.peer={bridge:{rooms:new Set(['r0'])},destroy(){}}
      scans.push(this)
      this.events.ready()
    }
  }
  const game=create({LanLink:FixtureLink,world:()=>world,setTimeout,clearTimeout,length})
  game.start()
  t.after(()=>game.close())
  function offer(scan,id,{fail=false,buffer=0}={}){
    const c=Object.assign(new EventEmitter(),{
      peer:'r0',open:true,packets:[],bufferSize:buffer,
      close(){if(this.open){this.open=false;this.emit('close')}},
      send(raw){this.packets.push(JSON.parse(raw));if(fail)this.close()}
    })
    scan.watch(c)
    c.emit('open')
    c.emit('data',JSON.stringify({type:'preview',
      data:{rules:{length},driver:{nick:'host'},rideId:id,openRide:1}}))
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

for(const global of [true,false])test((global?'Global':'LAN')+' City card keeps a real pending room long enough for a late preview',t=>{
  const game=setup(t,global,-5),[scan]=game.scans
  t.mock.timers.tick(global?9700:4100)
  assert.equal(game.state().stops.length,0, 'Do not fork a new room before a known host replies')
  const chan=game.offer(scan,88)
  assert.deepEqual(chan.packets.map(p=>p.type),['knock'])
  assert.equal(game.state().open.id,88)
  t.mock.timers.tick(13000-(global?9700:4100))
  assert.equal(game.state().stops.length,0)
})
test('unanswered City room cannot keep the local driver searching indefinitely',t=>{
  const game=setup(t,true,-5)
  t.mock.timers.tick(9000)
  assert.equal(game.state().stops.length,0)
  t.mock.timers.tick(4000)
  assert.equal(game.state().stops.at(-1),'attempted to host')
})
for(const [kind,info] of [
  ['wrong map',{openRide:1,rules:{length:-2},rideId:1}],
  ['manual admission',{rules:{length:-5}}],
  ['occupied pair',{openRide:1,rules:{length:-5},rideId:1,size:2}],
  ['other version',{openRide:1,rules:{length:-5},rideId:1,compat:'older'}],
  ['empty directory',null]
])test('quick City does not wait or autojoin: '+kind,t=>{
  const game=setup(t,true,-5),[scan]=game.scans
  if(!info)scan.peer.bridge.rooms.clear()
  scan.events.rooms(info?[{info,join(){assert.fail('wrong ride')}}]:[])
  assert.equal(game.state().stops.at(-1),'attempted to host')
})
test('unanswered vacant LAN probes do not delay opening your own City',t=>{
  const game=setup(t,false,-5),[scan]=game.scans
  scan.peer.bridge.rooms.clear()
  scan.connections.set('r0',{c:{open:false,close(){}},card:null})
  t.mock.timers.tick(3400)
  assert.equal(game.state().stops.at(-1),'attempted to host')
})

test('a refused unsent City knock is retried once from the current card after pressure clears',t=>{
  const game=setup(t,true,-5),[scan]=game.scans
  t.mock.timers.tick(8950) // The retry crosses the old nine-second host-election deadline.
  const channel=game.offer(scan,52,{buffer:17})
  assert.equal(game.state().peer,null)
  assert.equal(channel.packets.length,0)
  channel.bufferSize=0
  t.mock.timers.tick(300)
  assert.equal(game.state().peer,scan)
  assert.deepEqual(channel.packets.map(p=>[p.type,p.rideId]),[['knock',52]])
  t.mock.timers.tick(9600)
  assert.equal(channel.packets.length,1)
  assert.equal(game.state().stops.length,0)
})
test('an unsent knock cannot attach after cancellation',t=>{
  const game=setup(t,true,-5),[scan]=game.scans
  const channel=game.offer(scan,55,{buffer:17})
  game.close()
  channel.bufferSize=0
  t.mock.timers.tick(301)
  assert.deepEqual(channel.packets,[])
  assert.equal(game.state().peer,null)
})

test('a withdrawn City card with a refused knock is not reused by the retry',t=>{
  const game=setup(t,true,-5),[scan]=game.scans
  const channel=game.offer(scan,56,{buffer:17})
  scan.peer.bridge.rooms.clear()
  scan.drop(channel)
  channel.bufferSize=0
  t.mock.timers.tick(1000)
  assert.deepEqual(channel.packets,[])
  assert.equal(game.state().peer,null)
  assert.equal(game.state().stops.at(-1),'attempted to host')
})
