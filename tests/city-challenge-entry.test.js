import test from 'node:test'
import assert from 'node:assert/strict'
import {eventById} from '../src/city/atlas.js'
import {CityChallenges} from '../src/city/challenges.js'
import {dailyBook,dailyRide,DailyAttempt} from '../src/city/daily.js'
import {localBook} from '../src/city/records.js'
import {dailyBlock,dailyEntry,dailyStatus,gateProgress,gateReady,timedStreetLimits} from '../src/city/challenge-entry.js'

for(const id of ['pulse','slalom'])test(id+' explains qualifying, next gate, reset and completion without changing the judge',()=>{
  const game={time:2,hits:0,ground:{},player:{v:15,x:-10,z:-10,airY:0,tank:0,landings:0}}
  const book=localBook(),judge=new CityChallenges(book,'Mira',true,()=>{})
  const spot=eventById[id],gates=spot.gates
  game.lastStop=id;judge.reset(game)
  assert.equal(judge.status,gateReady)
  assert.equal(judge.focus(),gates[0])
  const cross=(n,dir=1)=>judge.cross(game,gates[n],dir,judge.now=game.time+=2,0)
  cross(0,-1)
  assert.match(judge.status,/Wrong direction/)
  game.player.v=.2;cross(0);assert.match(judge.status,/Too slow/)
  assert.equal(judge[id],0)
  game.player.v=15;cross(0)
  assert.equal(judge.focus(),gates[1])
  assert.equal(gateProgress(spot,judge[id],.5),'Gate 2/'+gates.length+' · 0.50 s')
  game.hits++;judge.tick(game,-10,-10,.01)
  assert.equal(judge.focus(),gates[0]);assert.match(judge.status,/Contact.*gate 1/)
  cross(0);game.time+=timedStreetLimits[id]+.1;judge.tick(game,-10,-10,.01)
  assert.equal(judge[id],0);assert.match(judge.status,/Time expired.*gate 1/)
  for(let i=0;i<gates.length;i++)cross(i)
  assert.equal(judge[id],0);assert.equal(judge.goal,'')
  assert.match(judge.status,/finished · /)
  assert.deepEqual(book.rank(id).map(v=>v.value),[(gates.length-1)*2000])
})

test('daily copy follows actual start, each next gate, failure, finish and a new day',()=>{
  const route=dailyRide(22001*86400000),game={time:0,hits:0,warps:0,player:{airY:0,v:24}}
  const book=dailyBook(null)
  const run=new DailyAttempt(route,game,book)
  assert.match(dailyEntry(route,null,null),/^Go to start/)
  assert.equal(dailyStatus(run),gateReady)
  assert.match(dailyEntry(route,run,null),/^Restart/)
  for(const [i,target] of route.gates.entries()){
    game.time=1+i*3;Object.assign(game.player,{x:target.x,z:target.z-1})
    run.tick(game,target.x,target.z+1,.1)
    if(i<route.gates.length-1)assert.match(dailyStatus(run),new RegExp('^Gate '+(i+2)+'/'+route.gates.length))
  }
  assert.match(dailyStatus(run),/^Finished · New best/)
  assert.match(dailyEntry(route,run,book.best(route.day)),/^Race again · Best/)
  const retry=new DailyAttempt(route,game,book)
  game.hits++;retry.tick(game,0,0,.1)
  assert.match(dailyStatus(retry),/^Contact · Retry from Map$/)
  assert.match(dailyEntry(route,retry,null),/^Retry/)
  assert.match(dailyEntry({...route,day:route.day+1},run,null),/^Go to start/)
})

test('daily blockers match the actual session and point to a way back',()=>{
  assert.equal(dailyBlock({arena:{active:false},player:{prototype:0}},true,false),'')
  assert.match(dailyBlock({player:{prototype:2}},true,false),/Return to car/)
  assert.match(dailyBlock({arena:{active:true}},true,false),/Last Light/)
  assert.match(dailyBlock({},false,false),/Challenges on/)
  assert.match(dailyBlock({},false,true),/Nitro practice/)
})
