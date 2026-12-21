import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {awayDelivery,receiveAway,setAway} from '../src/online-pause.js'
import {LanParty} from '../src/party.js'
import {driveOptions,freeHandling} from '../src/duel.js'

// Exercise the actual host switch and guest acceptance gates with the real
// party queues, without sockets, browsers or a wall-clock retry race.
const source=readFileSync(new URL('../src/online.js',import.meta.url),'utf8')
function slice(start,end){
  const a=source.indexOf(start),b=source.indexOf(end,a+1)
  assert(a>=0&&b>a)
  return source.slice(a,b)
}
const room=runInNewContext(`({host,match,away,spread,close,notify})=>{
  const friend={},friendCaps={handles:true},open=null,compatibleDrive=()=>true
  let rules={length:-2,physics:'classic'},revision=0
  const setHandling=value=>{rules={...rules,physics:value}}
  ${slice('  function canSwitch(value)','  function clearInvite')}
  function receive(m){
    ${slice("      if(m.type==='handling'){","      if(m.type==='passBoard')")}
  }
  return {receive,switchHandling,get revision(){return revision},get physics(){return rules.physics}}
}`,{driveOptions,freeHandling})

for(const stillBusy of [false,true])test('crew handling follows pause when third link '+
  (stillBusy?'stays busy on first switch':'drains before the switch'),t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const party=new LanParty(),match={id:71,host:true},guests=[],wire=[[],[],[]],notices=[]
  const away=awayDelivery(()=>match,()=>party.seats.map(s=>m=>party.sendTo(s,m)))
  t.after(away.cancel)
  const host=room({host:true,match,away,spread:m=>party.broadcast(m),
    close:()=>assert.fail('queue pressure must not close the ride'),notify:text=>notices.push(text)})
  for(let i=0;i<3;i++){
    const remote={id:71,host:false},guest=room({host:false,match:remote})
    guests.push(guest)
    party.links.set(i+1,{open:true,bufferSize:i===2?17:0,send(raw){
      const m=JSON.parse(raw)
      wire[i].push(m.type)
      if(m.type==='away')receiveAway(remote,m,0,()=>assert.fail('unexpected relay'),0)
      else guest.receive(m)
    }})
  }

  setAway(match,{player:{}},true,away.send,0)
  if(stillBusy){
    host.switchHandling('sport')
    assert.equal(host.revision,0)
    assert(guests.every(g=>g.revision===0&&g.physics==='classic'))
    assert.deepEqual(wire,[['away'],['away'],[]])
    assert.equal(notices.length,1,'tell the host the requested change has not applied')
  }

  party.links.get(3).bufferSize=0
  host.switchHandling('sport') // Queue drained before the scheduled 250 ms retry.
  assert.equal(host.revision,1)
  assert(guests.every(g=>g.revision===1&&g.physics==='sport'))
  assert.deepEqual(wire,[['away','handling'],['away','handling'],['away','handling']])
  host.switchHandling('pro')
  t.mock.timers.tick(1000)
  assert(guests.every(g=>g.revision===2&&g.physics==='pro'))
  assert(wire.every(log=>log.join(',')==='away,handling,handling'))
})
