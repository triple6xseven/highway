import test from 'node:test'
import assert from 'node:assert/strict'
import {StreetDuel,crossing,junction} from '../src/city/sprint.js'
import {elevation} from '../src/city/atlas.js'

const car=(x=0,z=0)=>({x,z,altitude:elevation(x,z),airY:0,ridge:0})
function setup(){
  const packets=[]
  const peer=(id,x)=>({friend:{nick:'Test '+id},remoteSeat:id,previous:{car:car(x),warp:0},lastReceived:40})
  const m={host:true,protocol:'test',id:3,seat:0,drivers:[peer(1,16),peer(2,7),peer(3,29)],
    send:()=>true,direct:(n,msg)=>packets.push([n,msg])}
  let axis=false
  const battle=new StreetDuel(m,()=>{},()=> (axis=!axis)?4.1/17:8.1/17)
  const g={match:m,city:true,time:0,warps:0,player:car()}
  return {g,battle,m,packets}
}
test('only the nearest live driver receives a horn invite and both cars need to opt in',()=>{
  const {g,m,battle,packets}=setup()
  const awards=[]
  g.onStreetResult=won=>awards.push(won)
  battle.honk(g,40)
  assert.equal(battle.current.b,2)
  assert.deepEqual(packets.map(p=>p[0]),[2])
  const key=battle.current.key
  const request=battle.packet('honk',{seq:1,key})
  battle.receive(g,request,m.drivers[0],60)
  assert.equal(battle.current.phase,'invite')
  battle.receive(g,request,m.drivers[1],80)
  assert.equal(battle.running,true)
  const {x,z}=battle.current
  assert.deepEqual([x,z],[-480,0])
  battle.receive(g,request,m.drivers[1],140)
  assert.equal(battle.pairs.length,1)
  for(let n=1;n<87;n++){
    g.time=n*.1
    m.drivers[1].lastReceived=n*100
    g.player=car(-n*6,0)
    battle.tick(g,n*100)
  }
  assert.equal(battle.current.phase,'won')
  assert.equal(battle.current.winner,0)
  assert.deepEqual(awards,[true])
  const guest=new StreetDuel({...m,seat:2,host:false})
  const result=battle.current
  guest.receive(g,result,{remoteSeat:0},8700)
  guest.receive(g,{...result,rev:result.rev+1},{remoteSeat:0},8800)
  assert.deepEqual(awards,[true,false])
  assert.ok(Math.abs(battle.current.elapsed-(480-11)/60)<.01)
})
test('warps, paused drivers and stale guest or host packets cannot win a duel',()=>{
  const {g,m,battle,packets}=setup()
  m.drivers[1].away=true
  battle.honk(g,40)
  assert.equal(battle.current.b,1)
  const invite=packets[0][1]
  const guest=new StreetDuel({...m,seat:1,host:false})
  const link={remoteSeat:0}
  const rx=(message)=>guest.receive(g,message,link,65)
  rx({...invite,b:12})
  rx({...invite,via:1})
  rx({...invite,x:Infinity})
  assert.equal(guest.current,null)
  rx(invite)
  assert.equal(guest.incoming,true)
  battle.reply(g,1,invite.key,true,60)
  rx(packets.at(-1)[1])
  rx(invite)
  assert.ok(guest.running)
  g.player=car(-480,0)
  g.warps++
  battle.tick(g,90)
  assert.equal(battle.current.phase,'void')
  assert.equal(battle.current.winner,undefined)
  assert.equal(crossing(car(1077),car(-1073),car(-1079),2),.2)
  assert.ok(junction(car()))
})
