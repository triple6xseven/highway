import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {lightCue} from '../src/city/light-cue.js'
import {cityCareer,followCareer} from '../src/city/career.js'
import {LightHeat,fieldSize} from '../src/city/light-heat.js'
import {describe,readHeat} from '../src/city/light-wire.js'
import {street,elevation} from '../src/city/atlas.js'
import {insideSolid} from '../src/city/blocks.js'
import {allowsRewind} from '../src/drive-rewind.js'

test('career credits one finish per grid, including a duel decided on the last tick',()=>{
  const game={arena:{}},saved={}
  followCareer(game,saved,()=>{})
  const tick=game.arena.onProgress
  tick(1,{wins:0,place:0},false)
  tick(1,{wins:1,place:0},false)
  for(let i=0;i<4;i++)tick(1,{wins:2,place:1,out:''},false)
  tick(2,{wins:0,place:1,out:'storm'},false)
  tick(3,{wins:0,place:1,out:''},true)
  game.onStreetResult(true)
  game.onStreetResult(false)
  assert.deepEqual(cityCareer(JSON.parse(JSON.stringify(saved))),{starts:2,won:1,knockouts:2,street:2,streetWon:1,storms:1})
})

const seeded=s=>()=>((s=Math.imul(s,1664525)+1013904223)>>>0)/4294967296

test('The race call distinguishes the initiator from an incoming horn, then shows the split',()=>{
  for(const incoming of [false,true]){
    const g=new City(1,1,'sport'),a=g.arena
    a.random=seeded(10)
    a.enter(g)
    for(let i=0;i<8;i++)g.step(1/120,{})
    const cue=()=>lightCue(g,a.navigation(g.player))
    assert.equal(cue().kind,'challenge')
    assert.ok(a.field.challenge(incoming?4:0))
    const opening=cue()
    assert.equal(opening.incoming,incoming)
    assert.equal(opening.opponent,4)
    assert.match(opening.stage,incoming?/Incoming duel/:/Duel started/)
    assert.match(opening.title,/Juno/)
    for(let i=0;i<120*4.2;i++)g.step(1/120,{})
    assert.match(cue().info,/ahead|behind|Side by side/)
  }
})

test('Last Light takes actual city steering and throttle, suppresses warps and ends the round',()=>{
  const g=new City(1,1,'sport'),a=g.arena
  a.random=seeded(10)
  assert.ok(a.enter(g))
  assert.equal(allowsRewind(g),false)
  for(let i=0;i<120*8;i++)g.step(1/120,{throttle:1,nitro:true})
  assert.ok(a.mine.pickups>=1)
  assert.ok(g.surface.overdrive>0)
  g.travel('glass')
  for(let i=0;i<8;i++)g.step(1/120,{})
  assert.equal(a.result.out,'left')
  a.leave(g)
  g.step(1/120,{})
  assert.equal(g.surface.overdrive,0)
  assert.equal(allowsRewind(g),true)
})

test('Ten entrants resolve duels on city streets and leave a single Last Light winner',()=>{
  const h=new LightHeat(1,seeded(2))
  const observe=p=>{p.born=true;return true}
  h.advance(1/30,observe)
  assert.ok(h.challenge(0))
  assert.equal(h.challenge(0),false)
  let final=false,cuts=0
  for(let i=0;i<230*30&&h.phase!=='done';i++){
    h.advance(1/30,observe)
    if(i%10===0)for(const p of h.cars)if(p.id>=4&&!p.place){
      const offset=street(p.x,p.z)
      if(p.cut&&offset>=10.5){
        assert.ok(offset<14.3)
        assert.ok(!insideSolid(p.x,elevation(p.x,p.z)+.7,p.z,1.7))
        cuts++
      }else assert.ok(offset<10.5)
    }
    final||=h.phase==='dash'
  }
  assert.ok(cuts>0)
  assert.ok(final)
  assert.equal(h.phase,'done')
  assert.equal(h.alive,1)
  assert.equal(h.cars.filter(p=>p.place===1).length,1)
  assert.equal(new Set(h.cars.map(p=>p.place)).size,fieldSize)
})

test('Bots off respects seats and a solo grid requires three charges and a sprint',()=>{
  const g={match:{seat:1,drivers:[]},player:{x:0,z:0}}
  const pair=new LightHeat(3,seeded(10),false)
  assert.deepEqual(pair.cars.map(c=>c.id),[0,1])
  assert.equal(readHeat(3,'run',describe(pair),g,false).alive,2)
  assert.equal(readHeat(3,'run',describe(pair),g,true),undefined)
  const lone=new LightHeat(2,seeded(7),false)
  const visit=point=>lone.advance(1/30,p=>{p.x=point.x;p.z=point.z;p.born=true;return true})
  visit(lone.cars[0])
  for(let i=0;i<3;i++){
    assert.equal(lone.phase,'run')
    visit(lone.cells[0])
  }
  assert.equal(lone.phase,'dash')
  visit(lone.finish)
  assert.equal(lone.phase,'done')
  assert.equal(lone.cars[0].place,1)
  assert.equal(lone.cars[0].out,'')
})

test('Reject duplicate entrants, invalid vertices and impossible driver states in a four-seat heat',()=>{
  const g={match:{seat:2,drivers:[]},player:{x:1,z:2}}
  const h=new LightHeat(15,seeded(3))
  h.advance(1/30,p=>p.born=true)
  assert.ok(h.challenge(0))
  const read=d=>readHeat(15,h.phase,d,g)
  const clean=describe(h)
  assert.equal(read(clean).pairs[0].target,h.pairs[0].target)
  assert.ok(JSON.stringify(clean).length<730)
  for(const corrupt of [d=>d.c.push([]),d=>d.c[1][0]=0,d=>d.c[5][8]=1e8,d=>d.b[0][2]=-8,
    d=>d.b.push(d.b[0]),d=>d.d[0]=NaN,d=>d.r[1]=null,d=>d.c[0][3]=75,d=>d.f=0]){
    const data=structuredClone(clean)
    corrupt(data)
    assert.equal(read(data),undefined)
  }
})
