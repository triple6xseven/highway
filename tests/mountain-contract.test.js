import test from 'node:test'
import assert from 'node:assert/strict'
import {cityMountainRoutes,hasPreviousPassLayout,mountainRoutes,mountainRoute,routeFromPose,passIndexFromPose,tougeLength,tougeVersion,
  isSharedPass,isLocalPass,replayRouteCode,poseFromReplay,prototypeFromReplay,passStorageKey} from '../src/mountain-contract.js'
import {climbs,crest} from '../src/city/climbs.js'
import {prepareRoadData,roadData,ridgePoint} from '../src/city/ridge-road.js'
import {passes,selectPass,passIndex,routePoint,tougeHeading} from '../src/touge-track.js'
import {readPose,snapshot} from '../src/city/session.js'
import {City} from '../src/city/drive.js'
import {ReplayTape} from '../src/replay/tape.js'

test('mountain wire/save/board IDs and hangar replay slots are frozen',()=>{
  assert.equal(tougeLength,2400)
  assert.equal(tougeVersion,4)
  assert(Object.isFrozen(mountainRoutes))
  assert(climbs.every(Object.isFrozen))
  assert(passes.every(([name,bearings],i)=>name===mountainRoutes[i].name&&Object.isFrozen(bearings)))
  assert.deepEqual(cityMountainRoutes.map(({index,id,pose,replay,shared})=>[index,id,pose,replay,shared]),[
    [0,'canyon',1,1,true],[1,'ridge1',2,2,true],[2,'ridge2',3,3,true],[3,'ridge3',4,4,true],
    [4,'ridge4',5,5,true],[5,'ridge5',6,6,true],[6,'ridge6',7,7,true],[7,'ridge7',8,8,true],
    [8,'ridge8',9,12,false],[9,'ridge9',10,13,false],[10,'ridge10',11,14,false],
    [11,'ridge11',12,15,false],[12,'ridge12',13,16,false],[13,'ridge13',14,17,false],[14,'ridge14',16,19,false],[16,'ridge16',15,18,false],[15,'ridge15',17,20,false]
  ])
  for(const route of cityMountainRoutes){
    assert(Object.isFrozen(route))
    const {index,pose,replay,shared}=route
    assert.equal(mountainRoute(index),route)
    assert.equal(routeFromPose(pose),route)
    assert.equal(passIndexFromPose(pose),index)
    assert.equal(isSharedPass(index),shared)
    assert.equal(isLocalPass(index),!shared)
    assert.equal(replayRouteCode(pose,0),replay)
    assert.equal(poseFromReplay(replay),pose)
    assert.equal(prototypeFromReplay(replay),0)
  }
  assert.deepEqual(mountainRoutes.slice(11).map(({index,id,pose,replay,shared,number})=>[index,id,pose,replay,shared,number]),[
    [11,'ridge11',12,15,false,'12'],[12,'ridge12',13,16,false,'13'],[13,'ridge13',14,17,false,'14'],
    [14,'ridge14',16,19,false,'15'],[15,'ridge15',17,20,false,'16'],[16,'ridge16',15,18,false,'17']
  ])
  assert.deepEqual(mountainRoutes.filter(r=>hasPreviousPassLayout(r.index)).map(r=>r.index),[8,9,10,14,15])
  assert.equal(routeFromPose(12)?.id,'ridge11')
  assert.equal(routeFromPose(13)?.id,'ridge12')
  for(const ride of [1,2,3]){
    assert.equal(replayRouteCode(0,ride),8+ride)
    assert.equal(poseFromReplay(8+ride),0)
    assert.equal(prototypeFromReplay(8+ride),ride)
  }
  for(const bad of [null,NaN,Infinity,-1,17,0.5,'1','length','__proto__']){
    assert.equal(mountainRoute(bad),undefined)
    assert.equal(isSharedPass(bad),false)
    assert.equal(isLocalPass(bad),false)
  }
  assert.equal(passIndexFromPose(0),-1)
  assert.equal(poseFromReplay(15),12)
  assert.equal(prototypeFromReplay(15),0)
})

test('interleaved City cache generation is independent of the standalone selection',()=>{
  const prior=passIndex
  try{
    // Do not seed these road tables with a drive first. Resume both
    // generators across selection changes, including while building each
    // 0.5m route table and while generating its 2m City table.
    const roads=[climbs[2],climbs[10]]
    const pending=roads.map(g=>prepareRoadData(g))
    const result=[]
    for(let i=0;i<100&&result.filter(Boolean).length!==2;i++){
      for(const [j,steps] of pending.entries())if(!result[j]){
        selectPass((i*3+j)%climbs.length)
        const display=passIndex
        const part=steps.next()
        assert.equal(passIndex,display,'built geometry must not select a different stand-alone course')
        if(part.done)result[j]=part.value
      }
    }
    for(const [j,g] of roads.entries()){
      assert(result[j])
      assert.equal(roadData(g),result[j])
      selectPass(g.index)
      const origin=routePoint(tougeLength,0,{})
      const {data,X,Z}=result[j]
      for(let d=128;d<=crest;d+=2){
        const s=crest-d,q=routePoint(s,0,{}),a=tougeHeading(s),i=d/2*7
        assert.equal(data[i],Math.fround(X+g.dir*q.x))
        assert.equal(data[i+2],Math.fround(Z+g.dir*q.z))
        assert.equal(data[i+3],Math.fround(-g.dir*Math.sin(a)))
        assert.equal(data[i+4],Math.fround(g.dir*Math.cos(a)))
      }
      assert.equal(X,g.x-g.dir*origin.x)
    }
  }finally{selectPass(prior)}
})

test('real City pose packets and replay samples distinguish all roads and prototypes',()=>{
  const game=new City(1),tape=new ReplayTape()
  for(const gate of climbs){
    assert(game.travel(gate.id,0,ridgePoint(gate,410)))
    const msg=snapshot(game.player)
    assert.deepEqual(msg.slice(-2),[gate.pose,410000])
    const accepted=readPose(msg)
    assert.equal(accepted.ridge,gate.pose)
    assert.equal(accepted.climb,410)
    tape.begin(game)
    tape.tick(game,{})
    const frame=tape.read(0).player
    assert.equal(frame.ridge,gate.pose)
    assert.equal(frame.prototype,0)
    assert.equal(frame.climb,410)
  }
  game.travel('glass')
  for(const prototype of [1,2,3]){
    game.player.prototype=prototype
    tape.begin(game)
    tape.tick(game,{})
    const frame=tape.read(0).player
    assert.equal(frame.ridge,0)
    assert.equal(frame.prototype,prototype)
  }
})

test('Orbital revision keeps the previous local board without sharing a current record bucket',()=>{
  const keys=(index,previous)=>passStorageKey('downhill','all','sport',index,previous)
  assert.equal(keys(14,true),'highway.downhill/all/sport/14')
  assert.equal(keys(14,false),'highway.downhill.layout2/all/sport/14')
  assert.equal(keys(13,false),'highway.downhill.layout2/all/sport/13')
  assert.equal(keys(15,true),'highway.downhill.layout2/all/sport/15')
  assert.equal(keys(15,false),'highway.downhill.layout3/all/sport/15')
  assert.equal(mountainRoute(15).previousLayout,2)
  assert.equal(keys(7,false),'highway.downhill/all/sport/7')
  assert.equal(routeFromPose(15)?.id,'ridge16')
})
