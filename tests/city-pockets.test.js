import test from 'node:test'
import assert from 'node:assert/strict'
import {biomes} from '../src/city/biomes.js'
import {cityPockets,localPocket,pocketEntry,pocketWeight,pocketShader} from '../src/city/pockets.js'
import {activities,eventById,districtName,elevation,gates,mapDistrict,angle,clamp,wrap,size,street} from '../src/city/atlas.js'
import {insideSolid} from '../src/city/blocks.js'
import {City} from '../src/city/drive.js'
import {CityChallenges} from '../src/city/challenges.js'
import {Exploration} from '../src/city/exploration.js'

test('three scenic biomes are separate from all published City events, gates and map names',()=>{
  assert.equal(biomes.length,4)
  assert.equal(activities.filter(a=>!a.climb).length,37,'pass expansion must not add or remove non-mountain events')
  assert.equal(gates.length,66)
  assert.equal(cityPockets.length,3)
  assert.equal(new Set(cityPockets.map(b=>b.title)).size,3)
  for(const a of cityPockets){
    assert.equal(localPocket(a.x,a.z),a)
    assert.equal(pocketWeight(a.x,a.z,a),1)
    assert.equal(pocketWeight(a.x+size,a.z-size,a),1)
    assert.equal(pocketWeight(a.x+a.rx,a.z,a),0)
    assert(pocketWeight(a.x+a.rx-.05,a.z,a)<.00001)
    assert(!Object.hasOwn(eventById,a.id))
    assert(Object.hasOwn(eventById,a.anchor))
    assert.notEqual(districtName(a.x,a.z),a.title)
    assert.equal(mapDistrict(a.entry.x,a.entry.z),a.zone)
    assert(Math.abs(a.x)+a.rx<=size/2&&Math.abs(a.z)+a.rz<=size/2,
      'The ground mask stays within its authored periodic bounds')
    for(const b of cityPockets)if(b!==a)assert.equal(pocketWeight(a.x,a.z,b),0)
  }
  assert(!pocketShader.includes('texture'), 'Scenic mask uses no new texture samples')
})

test('scenic fade is smooth across terrain tiles and dies at arbitrary ellipse edges',()=>{
  for(const pocket of cityPockets)for(let angle=0;angle<Math.PI*2;angle+=Math.PI/13){
    const sample=t=>pocketWeight(pocket.x+pocket.rx*t*Math.cos(angle),
      pocket.z+pocket.rz*t*Math.sin(angle),pocket)
    let prev=sample(0)
    for(let i=1;i<=200;i++){
      const weight=sample(i/200)
      assert(weight<=prev+1e-12)
      assert(prev-weight<.02,'Uniform .5% steps must not produce a harsh color jump')
      prev=weight
    }
    assert(prev<1e-12)
    assert.equal(sample(1.02),0)
  }
})

test('vista arrival fits existing City streets and every entry drives normally',()=>{
  for(const a of cityPockets){
    const {x,z,azimuth}=a.entry,y=elevation(x,z)
    assert(street(x,z)<8)
    assert.equal(insideSolid(x,y+.7,z,1.3),false)
    const game=new City(605,0,'sport')
    assert(game.travel(a.anchor,0,{x,z,altitude:y,azimuth}))
    assert.equal(localPocket(x,z),a)
    const p=game.player,s=Math.sin(azimuth),c=Math.cos(azimuth)
    let advance=0
    for(let i=0;i<1580&&advance<64;i++){
      const lateral=wrap(p.x-x)*c+wrap(p.z-z)*s
      const steer=clamp(angle(azimuth-p.azimuth)*.8-lateral*.025,-.18,.18)
      game.step(1/120,{throttle:.65,steer})
      advance=wrap(p.x-x)*s-wrap(p.z-z)*c
      assert.equal(game.hits,0,a.id+' blocked before 64 metres')
      assert.equal(game.streets.total,0,a.id+' hits a prop')
    }
    assert(advance>=64,a.id+' has no clear run out')
  }
})

test('four vista arrival slots remain on the pavement and separated',()=>{
  for(const a of cityPockets){
    const rows=[0,1,2,3].map(n=>pocketEntry(a,n))
    for(const [i,p] of rows.entries()){
      assert(street(p.x,p.z)<8)
      assert(!insideSolid(p.x,elevation(p.x,p.z)+.7,p.z,1.3))
      for(const q of rows.slice(0,i))assert(Math.hypot(wrap(p.x-q.x),wrap(p.z-q.z))>=6.9)
    }
  }
})

test('Pocket discovery extends saved exploration without inventing challenge completions',()=>{
  const past={getItem:()=> 'Night Basilica|ridge1',setItem(){}}
  const explorer=new Exploration().load(past,[])
  assert(explorer.places.has('Night Basilica'))
  assert(explorer.passes.has('ridge1'))
  const routes=explorer.routes
  for(const b of cityPockets){
    explorer.visit({player:{x:b.x,z:b.z}})
    assert(explorer.places.has(b.title))
  }
  assert.equal(explorer.routes,routes)
  assert(explorer.places.has('Night Basilica'))
})


test('scenic parking and challenge reset do not arm an unrelated legacy objective',()=>{
  for(const a of cityPockets){
    const pos=pocketEntry(a)
    const game=new City(605,0,'sport')
    game.events=new CityChallenges({},'QA',true,()=>{})
    game.travel(a.anchor,0)
    assert.equal(game.events.goal,a.anchor,'Existing stops keep their own guide')
    game.travel(a.anchor,0,{...pos,vista:a.id})
    assert.equal(game.lastVista,a.id)
    assert.equal(game.events.goal,'')
    game.events.toggle(game,false)
    game.events.toggle(game,true)
    assert.equal(game.events.goal,'')
    const restored=new City(605,0,'sport')
    restored.events=new CityChallenges({},'QA',true,()=>{})
    restored.travel(game.lastStop,0,{...pos,vista:game.lastVista})
    assert.equal(restored.events.goal,'')
    restored.travel(a.anchor,0,{...pos,vista:'other'})
    assert.equal(restored.lastVista,'')
    assert.equal(restored.events.goal,a.anchor)
  }
})
