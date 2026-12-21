import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {lightCue,lightEntry} from '../src/city/light-cue.js'
import {soloNitroBoost} from '../src/physics/nitro.js'

test('Last Light lists the actual entry action and the thing blocking it',()=>{
  const g=new City(1,1,'sport'),entry=(bots=true)=>lightEntry(g,bots)
  assert.equal(entry().label,'Start Last Light')
  assert.equal(entry(false).label,'Start Storm Run')
  g.daily={status:'running'}
  assert.equal(entry().detail,'Ends daily sprint')
  g.daily=null
  for(const [object,key,value,reason] of [[g,'nitroRule',soloNitroBoost,'Off in test drives'],
    [g.player,'ridge',1,'Return to city streets'],[g.player,'prototype',3,'Use a garage car'],
    [g,'match',{battle:{current:true}},'Finish the street duel'],[g,'match',{localAway:true},'Return to the city']]){
    const prev=object[key];object[key]=value
    assert.deepEqual(entry(),{label:'Last Light',detail:reason,disabled:true})
    object[key]=prev
  }
  g.match={host:true,drivers:[{previous:{},away:true}]}
  assert.equal(entry(false).label,'Start Storm Run')
  g.match.drivers[0].away=false
  assert.equal(entry(false).detail,'No AI drivers')
  g.match.host=false
  assert.equal(entry(false).label,'Request to join')
  g.match.finished=true
  assert.equal(entry(false).label,'Start Storm Run')
  g.match=null
  assert.ok(g.arena.enter(g))
  g.match={localAway:true}
  assert.equal(entry().label,'Retire from round')
  assert.ok(!entry().disabled)
})

test('invitation, waiting for host, held grid and late join have different outcomes',()=>{
  const g=new City(1,1,'sport'),a=g.arena
  g.time=10
  g.match={id:'local',host:false,seat:1,drivers:[],send:()=>true}
  const link={remoteSeat:0}
  const grid=(seq,mask)=>a.receive(g,{op:'state',seq,phase:'grid',bots:false,mask,left:80},link,0)
  grid(1,1)
  assert.equal(a.entered,false)
  assert.equal(lightCue(g).unit,'To join')
  assert.equal(lightCue(g).info,'Keep driving to skip')
  assert.equal(lightEntry(g,false).label,'Join Last Light')
  assert.ok(a.enter(g,false,false))
  assert.equal(a.active,false,'sending a request never places the driver on the grid')
  assert.equal(lightCue(g).title,'Waiting for host')
  assert.equal(lightEntry(g,false).disabled,true)
  grid(2,3)
  assert.ok(a.hold&&a.active)
  const cue=lightCue(g)
  assert.equal(cue.unit,'To start')
  assert.equal(cue.title,'2 drivers ready')
  assert.equal(cue.info,'Starts automatically')
  a.leave(g)
  a.phase='run'
  assert.equal(lightEntry(g,false).detail,'Round already started')
})

test('results explain both the elimination and the automatic return to free drive',()=>{
  const g=new City(1,1,'sport'),a=g.arena
  assert.ok(a.enter(g))
  for(const [reason,title] of [['duel','Lost the duel'],['storm','Storm drained your charge'],
    ['left','Left the course'],['finish','Another driver won'],['timeout','Time ran out']]){
    a.result={place:3,out:reason,until:g.time+3.1,time:40,wins:1}
    const cue=lightCue(g)
    assert.equal(cue.title,title)
    assert.equal(cue.stage,'Free drive in 4 s')
    assert.match(cue.info,/1 duel won/)
    assert.equal(lightEntry(g,true).label,'Return to free drive')
  }
})
