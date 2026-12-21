import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {Exploration} from '../src/city/exploration.js'
import {FieldNotes,fieldSites} from '../src/city/offroad-discovery.js'
import {elevation,street} from '../src/city/atlas.js'
import {stepSeconds as dt} from '../src/physics/version.js'

const fieldKey=id=>'highway.city.field-note1.'+id
const fieldWrites=store=>store.writes.filter(k=>k.startsWith('highway.city.field-note1.'))
function store(){
  const data=new Map(),writes=[]
  return {writes,getItem:k=>data.get(k),setItem(k,v){writes.push(k);data.set(k,v)}}
}
const approaches=[
  ['drift',-480,79.6,-Math.PI/2],
  ['long',67.5,720,Math.PI],
  ['relay-yard',547,-600,0]
]
function start(game,[spot,x,z,azimuth]){
  assert(game.travel(spot,0,{x,z,azimuth,altitude:elevation(x,z)}))
}
function run(book,index){
  const game=new City(1,0,'sport')
  start(game,approaches[index])
  const p=game.player,site=fieldSites[index],warps=game.warps
  assert(street(site.x,site.z)>12,'The pull-in is beyond the road, not a drive-through gate')
  game.exploration=book.follow(game)
  const revisit=book.notes.found.has(site.id),distance=()=>Math.hypot(p.x-site.x,p.z-site.z)
  for(let n=0;n<1450&&(revisit?distance()>2.2:!book.notes.found.has(site.id));n++){
    game.step(dt,{throttle:p.v<3.1?.32:0})
    assert.equal(game.hits,0)
    assert.equal(game.streets.total,0)
  }
  assert(book.notes.found.has(site.id)&&distance()<4.5)
  assert.equal(game.warps,warps)
  assert(p.v<5.5)
  return game
}

test('drive off the public street into all three pull-ins, save and notify only once, with no races enabled',()=>{
  const storage=store(),book=new Exploration().load(storage,[])
  for(const [i,site] of fieldSites.entries()){
    const game=run(book,i)
    assert.equal(game.exploration.field.take(),site)
    assert.equal(game.exploration.field.take(),undefined)
    assert.equal(storage.getItem(fieldKey(site.id)),'1')
    assert(!game.events&&!game.daily&&!game.arena.active)
  }
  assert.deepEqual(fieldWrites(storage),fieldSites.map(s=>fieldKey(s.id)))
  const reloaded=new Exploration().load(storage,[])
  assert.deepEqual([...reloaded.notes.found],fieldSites.map(s=>s.id))
  const newRide=run(reloaded,0)
  for(let n=0;n<120;n++)newRide.step(dt,{throttle:0})
  assert.equal(newRide.exploration.field.take(),undefined)
  assert.equal(fieldWrites(storage).length,3)
})

test('warping into a pull-in or staying there from a saved pose cannot claim a field note',()=>{
  const storage=store(),game=new City(1),book=new Exploration().load(storage,[])
  game.exploration=book.follow(game)
  const {x,z}=fieldSites[0]
  start(game,approaches[0])
  game.step(dt)
  start(game,['drift',x,z,-Math.PI/2])
  for(let n=0;n<150;n++)game.step(dt)
  assert.equal(game.exploration.field.take(),undefined)
  assert.equal(fieldWrites(storage).length,0)
  const qualifying=run(book,0)
  assert.equal(qualifying.exploration.field.take(),fieldSites[0])
})

test('fast pass, interrupted dwell, air, map inspection and active runs do not claim a field note',()=>{
  const storage=store(),book=new FieldNotes().load(storage),{x,z}=fieldSites[0]
  const player={alive:true,x:x+8,z,altitude:elevation(x,z),v:0}
  const game={player,time:0,warps:0},session=book.follow(game)
  const tick=(n)=>{for(let i=0;i<n;i++){game.time+=dt;session.tick(dt)}}
  const linger=Math.ceil(.75/dt)
  tick(1)
  player.x=x
  player.v=22
  tick(linger+1)
  player.v=0
  tick(linger-1)
  player.x=x+8
  tick(1)
  player.x=x
  const states=[
    [player,'airborne',true],[player,'prototype',1],[player,'ridge',1],
    [game,'inspecting',true],[game,'arena',{active:true}],[game,'daily',{status:'running'}],
    [game,'daily',{status:'ready'}],[game,'match',{battle:{current:{}}}],
    [game,'match',{localAway:true}],[game,'match',{local:true}],
    [player,'altitude',elevation(x,z)+3]
  ]
  for(const [owner,key,value] of states){
    const was=owner[key]
    owner[key]=value
    tick(linger+1)
    assert.equal(session.take(),undefined)
    owner[key]=was
  }
  assert.deepEqual(storage.writes,[])
  tick(linger)
  assert.equal(session.take(),fieldSites[0])
})

test('stale tabs do not clobber other notes and blocked storage remains playable',()=>{
  const storage=store(),a=new Exploration().load(storage,[]),b=new Exploration().load(storage,[])
  run(a,0)
  run(b,1)
  const stale=run(b,0)
  assert.equal(stale.exploration.field.take(),undefined,'Do not notify for a previously saved field note')
  assert.deepEqual(fieldWrites(storage),fieldSites.slice(0,2).map(s=>fieldKey(s.id)))
  const blocked=new Exploration().load({
    getItem(){throw Error('Storage disabled')},setItem(){throw Error('Storage disabled')}
  },[])
  assert.equal(run(blocked,0).exploration.field.take(),fieldSites[0])
})
