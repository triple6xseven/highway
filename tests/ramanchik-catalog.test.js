import test from 'node:test'
import assert from 'node:assert/strict'
import {collection,familyOf,ramanchikId} from '../src/collection.js'
import {incompatibleMountainFleet} from '../src/fleet-compat.js'
import {MountainMatch} from '../src/tandem.js'
import {Arcade,builds} from '../src/arcade.js'
import {Race} from '../src/race.js'
import {Drift} from '../src/drift.js'
import {checkpoint,restoreCheckpoint} from '../src/checkpoint.js'
import {models} from '../src/garage.js'
import {paints} from '../src/paint.js'
import {profile} from '../src/duel.js'
import {profiles} from '../src/physics/profiles.js'
import {createGame} from '../src/split-game.js'
import {carAt} from '../src/city/records.js'
import {PassRun} from '../src/pass-run.js'
import {PassRecorder} from '../src/leader-recorder.js'
import {readTape} from '../src/world-ghost.js'
import {records,boardKey} from '../bridge/leaderboard.js'
import {followRoad} from './pilot.js'

const oldFleet=[
  'Veloce','Kaido','Riot','Orbit','Vesper','Aurelia','Ione','Solstice',
  'Mistral','Nocturne','Xiphos','Sable','Koi','Caldera','Alcyon','Cassette',
  'Seraph','Vela','Kestrel','Carmine','Parallax','Mist','Tsubaki','Dune',
  'Nacre','Prism','Requiem','Sundial','Bingo','Nightclaw','Emberjack','ZXC mobile'
]

test('RAMANCHIK appends at ID 32 with no moves in the saved and network fleet',()=>{
  assert.equal(ramanchikId,32)
  assert.deepEqual(profiles.slice(0,32).map(p=>p.name),oldFleet)
  assert.deepEqual(models.slice(0,32).map(m=>m[0]),oldFleet)
  assert.equal(builds.length,models.length)
  assert.deepEqual(collection[ramanchikId-7],{
    name:'RAMANCHIK',description:'Four-door fleet taxi',family:1,mass:1640,torque:327,grip:1.075,finalDrive:3.73,
    paint:1,rim:1,belt:.91,height:1.45,a:-.55,b:1.17,c:1.83,accent:0xffd76d
  })
  assert.equal(familyOf(ramanchikId),1)
  assert.equal(paints[models[ramanchikId][2]][1],0xffb521)
  for(const [variant,name] of [...oldFleet,'RAMANCHIK'].entries()){
    assert.equal(carAt(variant),variant===28?'Skyfin':name)
    assert.equal(profile({variant}).variant,variant)
  }
  for(const variant of [-1,33,255,'32',32.01,Infinity])assert.equal(profile({variant}).variant,0)
})

test('old and taxi checkpoints round-trip, and local split preserves the selected taxi independently',()=>{
  for(const Game of [Arcade,Race,Drift])for(const id of [0,31,ramanchikId]){
    const source=new Game(74,id)
    for(let i=0;i<90;i++)source.step(1/120,{boost:true})
    const data=checkpoint(source,{world:'isles'})
    assert(data)
    const result=restoreCheckpoint(data)
    assert.equal(result.race.player.variant,id)
    assert.deepEqual(result.race,source)
  }
  for(const mode of ['highway','city','downhill','drift']){
    const g=createGame(mode,74,ramanchikId,{handling:'sport',weather:'clear',analog:{}},1)
    assert.equal(g.player.variant,ramanchikId,mode)
    assert.equal(carAt(g.player.variant),'RAMANCHIK',mode)
  }
})

test('input replay only pairs taxi physics with a peer that identifies ID 32',()=>{
  const driver=profile({variant:ramanchikId})
  const width=models.length
  for(const length of [-3,-4]){
    for(const legacy of [undefined,32,'33',33.1,257,null,Infinity]){
      assert.equal(incompatibleMountainFleet(length,false,driver.variant,legacy),true)
      for(const familiar of [0,31])assert.equal(incompatibleMountainFleet(length,false,familiar,legacy),false)
      assert.equal(incompatibleMountainFleet(length,true,driver.variant,legacy),false)
    }
    assert.equal(incompatibleMountainFleet(length,false,driver.variant,width),false)
    const rules={length,direction:1,physics:'sport',challenge:true}
    const match=new MountainMatch(74,rules,false,driver,0,()=>true,()=>{})
    const local=new Drift(74,ramanchikId)
    match.setup(local)
    assert.equal(match.peer.player.variant,ramanchikId)
    assert.equal(match.verified.player.variant,ramanchikId)
    assert.equal(local.player.variant,ramanchikId)
  }
  for(const length of [-5,-2,1000])assert.equal(incompatibleMountainFleet(length,false,driver.variant,undefined),false)
})

test('two current clients fully reconstruct the actual taxi duel from the same input packets',()=>{
  const variants=[ramanchikId,21]
  const cars=variants.map(id=>new Drift(34,id))
  const pending=[[],[]],matches=[],done=[0,0]
  const rules={length:-4,direction:1,physics:'sport',challenge:true}
  let stamp=0
  for(let i=0;i<2;i++){
    const match=new MountainMatch(34,rules,i===0,{variant:variants[1-i]},0,packet=>{
      pending[1-i].push({packet,arrival:stamp+63})
      return true
    },()=>done[i]++)
    match.setup(cars[i])
    matches.push(match)
  }
  for(let frame=0;frame<14_000&&!matches.every(m=>m.finished);frame++){
    stamp+=1000/60
    for(let i=0;i<2;i++){
      const m=matches[i],car=cars[i]
      while(pending[i][0]?.arrival<=stamp)assert(m.receive(pending[i].shift().packet))
      const ticks=i===0?(frame%2?4:0):2
      for(let n=0;n<ticks;n++)m.advance(car,followRoad(car,car.course.curvature,i?13:15))
      if(ticks)m.update(car,ticks/120,stamp)
    }
  }
  const [a,b]=matches.map(m=>m.result)
  assert.deepEqual(done,[1,1])
  assert(a.local.finished&&a.remote.finished)
  assert.deepEqual(a.local,b.remote)
  assert.deepEqual(b.local,a.remote)
  assert.equal(cars[0].player.variant,ramanchikId)
})

test('ID 32 is bounded and round-trips through the unchanged bridge/ghost wire format',async()=>{
  const game={time:0,hits:0,handling:'sport',player:{s:0,x:1,v:25,yaw:.1,variant:ramanchikId,slip:0},resetChain(){}}
  let tape,finish
  const run=new PassRun((result,data)=>{finish=result;tape=data},new PassRecorder())
  run.bind(game,3)
  for(let i=0;i<16_000&&!finish;i++){
    game.time+=1/120
    game.player.s+=25/120
    run.tick(game)
  }
  assert(finish.valid)
  const leader={...finish,weather:'clear',name:'Sample'}
  assert.equal(leader.car,'RAMANCHIK')
  assert.equal(new DataView(tape.buffer).getUint8(6),ramanchikId)
  assert.equal(readTape(tape.buffer,'descent2',3,leader).variant,ramanchikId)
  assert.equal(readTape(tape.buffer,'descent2',3,{...leader,car:'Veloce'}),null)
  const link='https://test.invalid/records-v1/descent2/clear/standard/3'
  const state=new Map()
  const db={
    get:keys=>structuredClone(Array.isArray(keys)?new Map(keys.map(key=>[key,state.get(key)])):state.get(keys)),
    put:(key,value)=>state.set(key,structuredClone(value)),delete:key=>state.delete(key),transaction:f=>f(db)
  }
  const reply=await records(db,new Request(link,{method:'POST',body:JSON.stringify(leader)}),'descent2',boardKey(new URL(link)))
  assert.equal(reply.status,200)
  const board=await reply.json()
  assert.equal(board.rows.time[0].car,'RAMANCHIK')
})
