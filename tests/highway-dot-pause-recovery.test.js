import test from 'node:test'
import assert from 'node:assert/strict'
import {pauseVersion,protectedSelf,setAway} from '../src/online-pause.js'

test('quick Ghost Pause / Resume does not cut short City Recover contact protection',()=>{
  const recoveredAt=1000
  // City Street Recover goes through goSpot(), which grants 1500 ms.
  const match={id:9,city:true,localSafeUntil:recoveredAt+1500}
  const race={match,time:18,score:400,warps:1,player:{x:12,z:21,v:0}}
  const pose={...race.player}
  const sent=[]
  const send=message=>sent.push(message)

  setAway(match,race,true,send,recoveredAt+45)
  assert.equal(!!match.localAway,true)
  setAway(match,race,false,send,recoveredAt+110)

  assert.equal(match.localAway,false)
  assert.equal(match.localSafeUntil,recoveredAt+1500)
  assert.equal(protectedSelf(match,recoveredAt+1400),true)
  assert.equal(!!protectedSelf(match,recoveredAt+1500),false)
  assert.deepEqual(race.player,pose)
  assert.deepEqual([race.time,race.score,race.warps],[18,400,1])
  assert.deepEqual(sent,[
    {type:'away',version:pauseVersion,id:9,away:true,seq:1},
    {type:'away',version:pauseVersion,id:9,away:false,seq:2}
  ])
})

test('normal Resume still supplies one full grace window, without extending on duplicate Resume',()=>{
  const match={id:9,city:true,localSafeUntil:2500}
  const race={match}
  const sent=[]
  const send=message=>sent.push(message)
  setAway(match,race,true,send,1200)
  setAway(match,race,false,send,1800)
  setAway(match,race,false,send,2000)

  assert.equal(match.localSafeUntil,3050)
  assert.equal(protectedSelf(match,3049),true)
  assert.equal(!!protectedSelf(match,3050),false)
  assert.equal(sent.length,2)
  assert.equal(match.awaySeq,2)
})
