import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {climbs,approach,crest,ridgeOf} from '../src/city/climbs.js'
import {ridgePoint,roadData} from '../src/city/ridge-road.js'
import {cityAdmission,cityProtocol,introduction} from '../src/city/session.js'
import {passStorageKey,mountainRoute,cityParkMatchesLayout} from '../src/mountain-contract.js'
import {passTable} from '../src/pass-standings.js'
import {Drift} from '../src/drift.js'
import {activatePass,decodePass,encodePass,passCommand,startPass,stepPass,tougeKey,verifyPass} from '../src/touge-run.js'
import {selectPass,passIndex,tougeCourse} from '../src/touge-track.js'
import {followRoad} from './pilot.js'

test('layout-only rewrite leaves all eight original record namespaces, parks, and scores in place',()=>{
  const existing=new Map()
  for(let i=0;i<11;i++)for(const city of [false,true])for(const direction of [1,-1]){
    const table=passTable(direction,city),before='highway.'+[table,'all','standard',i].join('/')
    existing.set(before,JSON.stringify({name:'old',time:163040,drift:465}))
    const current=passStorageKey(table,'all','standard',i)
    assert.equal(passStorageKey(table,'all','standard',i,true),before)
    assert.equal(current,i<8?before:before.replace(table,table+'.layout2'))
    assert.equal(existing.has(current),i<8)
    assert.equal(JSON.parse(existing.get(before)).time,163040)
  }
  for(const g of climbs){
    const fromOld={...ridgePoint(g,crest-450),spot:g.id}
    assert.equal(cityParkMatchesLayout(fromOld),g.index<8)
    assert.equal(cityParkMatchesLayout({...fromOld,layout:g.layout}),true)
    assert.equal(fromOld.spot,g.id)
    if(g.index>=8){
      const car=new City(1)
      assert(car.travel(fromOld.spot,0,cityParkMatchesLayout(fromOld)?fromOld:null))
      assert.equal(car.player.ridge,0,'old parking position returns to the same road entrance')
      assert.equal(car.lastStop,g.id)
    }
  }
  assert.equal(cityParkMatchesLayout(null),true)
  assert.equal(cityParkMatchesLayout({ridge:0}),true)
  assert.equal(cityParkMatchesLayout({ridge:55,layout:2}),false)
  assert.equal(tougeKey('attack',1,0),tougeKey('attack',1,7))
  assert.match(tougeKey('attack',1,8),/pass8\.layout2\.attack\.1$/)
  assert.notEqual(tougeKey('attack',1,8),tougeKey('attack',1,9))
})

test('old P2P clients cannot join City with new mountain geometry',()=>{
  assert.equal(cityProtocol,'cg4-a41')
  const city=new City(1)
  for(const g of climbs){
    assert(city.travel(g.id,0,ridgePoint(g,crest-300)))
    const msg=introduction(1,city)
    assert(cityAdmission(msg,1),g.name)
    for(const version of ['cg4-a25','cg4-a26','cg4-a27','cg4-a28','cg4-a34','cg4-a35','cg4-a36','cg4-a37','cg4-a38','cg4-a39','cg4-a40'])assert.equal(cityAdmission({...msg,version},1),false)
    assert.equal(ridgeOf(city.player).id,g.id)
  }
})

test('authored 2.4 km drops coincide with City contact rows and not the active menu route',()=>{
  for(const g of climbs.slice(8)){
    const course=tougeCourse(1,g.index),up=tougeCourse(-1,g.index)
    const {data}=roadData(g)
    const before=passIndex
    try{
      selectPass(0)
      for(let d=approach;d<=crest;d+=2){
        const s=crest-d
        assert.equal(data[d/2*7+5],Math.fround(-course.grade(s)))
        assert.equal(data[d/2*7+6],Math.fround(course.vertical(s)))
        assert(Math.abs(up.height(d-approach)-course.height(s))<1e-10)
        const numeric=(course.height(s+.001)-course.height(s-.001))/.002
        assert(Math.abs(numeric-course.grade(s))<1e-7)
        // Bassline's two authored pulse crests retain their measured
        // standalone envelope, rather than flattening the existing road.
        assert(course.grade(s)>(g.index===16?-.14:-.125)&&course.grade(s)<(g.index===16?.045:.125))
      }
    }finally{selectPass(before)}
  }
})

test('recorded inputs from a rebuilt road can verify only against that version and route',()=>{
  const prior=passIndex,index=8,direction=1
  try{
    selectPass(index)
    const game=new Drift(668,1)
    assert(startPass(game,'attack',direction))
    assert(activatePass(game,{throttle:.6}))
    while(game.pass.ticks<22000&&!game.pass.finished){
      const command=followRoad(game,game.course.curvature,19)
      game.step(1/120,passCommand(game,command))
      stepPass(game)
    }
    assert(game.pass.finished&&!game.pass.invalid)
    const json=encodePass(game,{paint:0,rim:0})
    assert(verifyPass(json,direction,index))
    assert.equal(decodePass(json,direction,index).game.course.layout,mountainRoute(index).layout)
    assert.equal(decodePass(json,direction,9),null)
    assert.equal(decodePass(json,direction,0),null)
    const old=JSON.parse(json)
    delete old.index;delete old.layout
    assert.equal(decodePass(JSON.stringify(old),direction,index),null)
  }finally{selectPass(prior)}
})
