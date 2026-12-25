import test from 'node:test'
import assert from 'node:assert/strict'
import {ReplayTape} from '../src/replay/tape.js'
import {Race} from '../src/race.js'
import {City} from '../src/city/drive.js'
import {CoDrive} from '../src/co-drive.js'
import {prints} from '../src/vinyl-book.js'
import {replayInk,recordedPrintWire} from '../src/replay/print.js'
import {printMaterial} from '../src/print-material.js'

const variant=0,inkA='0123456789abcdef',inkB='abcdef0123456789'
const friend=(n,nick)=>({variant:n,nick,paint:0,rim:2,stripe:false,coat:0x102030,plate:'TAXI',kit:0x1110,ink:inkA,nitroLook:{color:0xaf30cc,effect:'stars'}})
const peer=(base,id,nick)=>({friend:friend(id,nick),remote:{...base,nitro:0},previous:true,lastReceived:Infinity})
const sample=(t,g)=>{for(let n=0;n<6;n++)t.tick(g,{nitro:false})}
const frame=(t,at)=>{
  const g=t.read(at,true)
  return [g.replayFinish,g.player.nitro,(g.match??g.ghost)?.drivers.map(({friend,remote})=>[friend,remote.nitro,remote.s])??[]]
}

test('rewound and paused appearances follow sampled finishes, not a mutable live garage or peer',()=>{
  let me={...friend(variant,'P1'),rimColor:0x414358}
  const t=new ReplayTape(()=>me),g=new Race(41),d=peer(g.player,2,'P2')
  g.match=d
  sample(t,g)
  const [before,,[[remote]]]=frame(t,0)
  assert.equal(before.ink,inkA)
  assert.equal(before.rimColor,0x414358)
  assert.deepEqual(remote.nitroLook,{color:0xaf30cc,effect:'stars'})
  assert.notEqual(remote.nitroLook,d.friend.nitroLook)
  assert.ok(Object.isFrozen(before)&&Object.isFrozen(remote.nitroLook))
  Object.assign(me,{kit:0x2000,coat:0xf800f1,rimColor:0xffffff,ink:inkB,stripe:true})
  Object.assign(d.friend,{kit:0x2000,coat:0xf800f1,rim:3,ink:inkB,stripe:true})
  d.friend.nitroLook.effect=me.nitroLook.effect='hearts'
  g.player.nitro=.5;d.remote.nitro=.75;d.remote.s=4;g.player.s=4
  sample(t,g)
  const between=t.read(.025)
  assert.equal(between.player.nitro,0,'no future local ignition')
  assert.equal(between.match.remote.nitro,0,'no future remote ignition')
  assert.equal(between.player.s,2)
  assert.equal(between.match.remote.s,2,'a paint update must not freeze a moving car')
  assert.equal(between.match.friend.ink,inkA,'hold older finish until the new sample')
  const now=frame(t,.05)
  assert.equal(now[0].kit,0x2000)
  assert.equal(now[0].ink,inkB)
  assert.deepEqual(now[0].nitroLook,{color:0xaf30cc,effect:'hearts'})
  assert.equal(now[1],.5)
  assert.equal(now[2][0][1],.75)
  assert.equal(now[2][0][0].kit,0x2000)
  assert.equal(now[2][0][0].rim,3)
  assert.equal(now[2][0][0].ink,inkB)
  assert.equal(now[2][0][0].coat,0xf800f1)
  assert.equal(now[2][0][0].stripe,true)
  assert.deepEqual(now[2][0][0].nitroLook,{color:0xaf30cc,effect:'hearts'})
  g.player.nitro=d.remote.nitro=0
  me=null;delete d.friend.nitroLook
  sample(t,g)
  for(const at of [.05,0,.05,.05,0]){
    const [look,fire,[[other,otherFire]]]=frame(t,at)
    assert.equal(look,at?now[0]:before)
    assert.equal(look.ink,at?inkB:inkA)
    assert.equal(look.nitroLook.effect,at?'hearts':'stars')
    assert.equal(other.nitroLook.effect,at?'hearts':'stars')
    assert.equal(fire,at?.5:0);assert.equal(otherFire,at?.75:0)
  }
  const last=frame(t,.1)
  assert.equal(last[0],null,'no garage finish substituted')
  assert.equal(last[2][0][0].nitroLook,undefined,'old-style driver stays stock')
  assert.equal(last[2][0][1],0,'no nitro from player input or charge')
})

test('co-drive records both local and online seats in screen order and removes departed seat',()=>{
  const g=new City(41),profiles=[friend(0,'P1'),friend(1,'P2')],t=new ReplayTape()
  const saved={tunes:[],handling:'sport'},driver=peer(g.player,3,'LAN')
  const pair=new CoDrive(g,'city',profiles,saved)
  const two=pair.games[1].player
  two.nitro=.875
  sample(t,g)
  g.match={...driver,host:true,seat:0,drivers:[driver],rules:{length:0}}
  pair.sync(performance.now())
  sample(t,g)
  pair.disconnect()
  sample(t,g)
  const ids=at=>frame(t,at)[2].map(([d,n])=>[d.nick,d.variant,n,d.ink])
  assert.deepEqual(ids(0),[['P2',1,.875,inkA]])
  assert.deepEqual(ids(.05),[['P2',1,.875,inkA],['LAN',3,0,inkA]])
  assert.deepEqual(ids(.1),[['LAN',3,0,inkA]])
  assert.deepEqual(ids(.05),[['P2',1,.875,inkA],['LAN',3,0,inkA]])
  const next=new Race(43)
  sample(t,next)
  assert.deepEqual(ids(0),[])
  assert.equal(t.drivers.length,0)
})

test('a busy road never stops admitting drivers after 24 revisions; old refs expire with samples',()=>{
  const t=new ReplayTape(),g=new Race(41),d=peer(g.player,0,'LAN')
  g.match=d;g.traffic=[];g.bots=[];g.ramps=[]
  const state=n=>({s:n/10,nitro:(n%4)/4})
  for(let n=0;n<1850;n++){
    d.friend=friend(n%8,'D'+n)
    Object.assign(d.remote,state(n))
    sample(t,g)
  }
  for(const i of [0,1,24,599,600,0,300]){
    const [[d,n,s]]=frame(t,i/20)[2],index=1249+i
    assert.equal(d.nick,'D'+index)
    assert.equal(d.variant,index%8)
    assert.equal(n,state(index).nitro)
    assert.ok(Math.abs(s-state(index).s)<.00001)
  }
  assert.ok(t.drivers.length<=602,'at most 601 samples + one pending replacement for one seat')
  assert.equal(t.drivers.filter(Boolean).length,601)
  assert.ok(t.bytes<2*1024*1024)
  g.match=null
  for(let n=0;n<601;n++)sample(t,g)
  assert.equal(t.drivers.filter(Boolean).length,0)
  assert.deepEqual(frame(t,30)[2],[])
})

test('late vinyl is held from receipt, survives shared-cache eviction, and decodes the captured pixels only',t=>{
  prints.records.clear()
  const t0=new ReplayTape(),g=new Race(41),d=peer(g.player,0,'LAN')
  g.match=d
  sample(t0,g)
  const ink='2'+btoa('\xff\xa3\x4f'.repeat(64)) // 128² confirmed RGBA4 a34f
  assert.ok(prints.put(d.friend.ink,ink))
  sample(t0,g)
  const before=frame(t0,0)[2][0][0],after=frame(t0,.05)[2][0][0]
  assert.equal(replayInk(before),null)
  assert.equal(recordedPrintWire(replayInk(after)),ink)
  for(let i=0;i<8;i++)assert.ok(prints.put(i.toString(16).padStart(16,'0'),ink))
  assert.equal(prints.records.has(d.friend.ink),false)
  sample(t0,g)
  assert.equal(frame(t0,.1)[2][0][0],after)
  const map={printMap:{value:null},inked:{value:0}},material=printMaterial(map,0)
  t.mock.method(globalThis,'atob',globalThis.atob)
  let pixels
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement(){
    return {getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:image=>pixels=image})}
  }}})
  t.after(()=>{material.clear();t0.clear();prints.records.clear();delete globalThis.document})
  material.set(replayInk(after))
  assert.equal(map.inked.value,1)
  assert.equal(map.printMap.value.image.width,128)
  assert.deepEqual([...pixels.data.slice(0,4)],[170,51,68,255])
  const texture=map.printMap.value,rev=texture.version,canvas=texture.image
  material.set(replayInk(after))
  assert.equal(map.printMap.value,texture)
  assert.equal(texture.version,rev,'pause does not invalidate texture')
  assert.equal(globalThis.atob.mock.callCount(),1,'one raster decode for unchanged held frame')
  assert.equal(prints.records.has(d.friend.ink),false,'watching never writes the shared cache')
  assert.equal(prints.waiting.size,0,'no live callback for film frames')
  material.set(replayInk(before))
  assert.deepEqual([canvas.width,canvas.height,map.inked.value],[0,0,0])
  t0.clear()
  assert.equal(recordedPrintWire(replayInk(after)),null,'no held token retains a closed film')
})

test('long art churn and a later full traffic/three-passenger window respect the combined film budget',()=>{
  prints.records.clear()
  const t=new ReplayTape(),g=new Race(41)
  g.traffic=[];g.bots=[];g.ramps=[]
  const recipient=peer(g.player,0,'LAN')
  g.match=recipient
  // 128² pixels, single-pixel runs: a valid maximal 65,537-character wire.
  const large='2'+btoa('\x00\x12\x3f'.repeat(128*128))
  assert.equal(large.length,65537)
  let oldest
  for(let i=0;i<12;i++){
    const id=i.toString(16).padStart(16,'0')
    assert.ok(prints.put(id,large))
    recipient.friend.ink=id
    sample(t,g)
    if(i===0)oldest=replayInk(frame(t,0)[2][0][0])
    assert.ok(t.filmPrints.bytes<=4*large.length*2)
    assert.ok(t.bytes<2*1024*1024)
  }
  assert.equal(recordedPrintWire(oldest),null,'bounded budget retires old payloads')
  g.match.extras=[peer(g.player,1,'X'),peer(g.player,2,'Y')]
  g.traffic=Array.from({length:72},(_,id)=>({id,s:id,x:0}));g.ramps=Array.from({length:9},(_,id)=>({s:id*6,x:0,length:5,height:1}))
  sample(t,g)
  assert.equal(frame(t,t.duration)[2].length,3)
  assert.ok(t.filmPrints.bytes<large.length)
  assert.ok(t.bytes<2*1024*1024)
  assert.equal(prints.records.size,8)
  t.clear();prints.records.clear()
})
