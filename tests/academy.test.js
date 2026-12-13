import test from 'node:test'
import assert from 'node:assert/strict'
import { Drift } from '../src/drift.js'
import { configureDrive } from '../src/physics/session.js'
import { startLesson,judgeLesson,activateLesson,lessonCue,lessonMask } from '../src/academy.js'
import { curvatureAt,courseLength } from '../src/drift-track.js'
import { checkpoint } from '../src/checkpoint.js'
import { followRoad } from './pilot.js'

function school(index,id=0,preset='sport'){
  const race=new Drift(668,id)
  configureDrive(race,preset)
  assert(startLesson(race,index))
  assert.equal(activateLesson(race,{}),false)
  assert.equal(activateLesson(race,{steer:.6}),true)
  return race
}
const tick=(race,input)=>{
  race.step(1/120,input)
  judgeLesson(race,1/120,input)
}

test('All seven short drills are reachable with real controls in each stock Sport car',()=>{
  for(const index of [0,1,2,3,4,5,7])for(let car=0;car<5;car++){
    const race=school(index,car)
    for(let i=0;i<270 && !race.lesson.complete;i++){
      const flip=(index===3||index===4)&&i>=100
      const sign=flip?-1:1, frame=flip?i-100:i
      tick(race,frame<50?{steer:.6*sign,handbrake:1}:{steer:-.33*sign,throttle:.4})
    }
    assert(race.lesson.complete,'Missing lesson '+index+' on car '+car)
    assert.equal(race.lesson.progress,1)
    assert.equal(race.hits,0)
    assert.equal(checkpoint(race),'')
    assert.equal(lessonCue(race),'Clean run')
    if(index===7){
      assert(race.ghost.remote.s>race.player.s+4.5)
      assert(race.lesson.pace.drifting)
    }
  }
})

test('All ten handling and vehicle combinations complete a clean Switchback lap using only driver input',()=>{
  for(const preset of ['sport','pro'])for(let car=0;car<5;car++){
    const race=school(6,car,preset)
    for(let i=0;i<13500 && !race.lesson.complete;i++)tick(race,followRoad(race,curvatureAt))
    assert.equal(race.hits,0)
    assert(race.player.s>=courseLength && race.player.s<courseLength+1)
    assert(race.time>103 && race.time<107)
    assert(race.lesson.complete)
  }
})
test('Straight braking cannot pass a drift drill or the pace run, rail contact requires retry',()=>{
  for(let i=0;i<8;i++){
    const race=school(i)
    for(let t=0;t<270;t++)tick(race,{brake:1})
    assert.equal(race.lesson.complete,false)
    if(i===7)assert(race.lesson.failed)
    race.player.x=9
    tick(race,{})
    assert(race.lesson.failed)
  }
})
test('Practice is solo only and progress masks reject invalid or oversized saves',()=>{
  assert.equal(startLesson(new Drift(),0),false)
  const race=school(0)
  assert.equal(startLesson(race,8),false)
  assert.equal(startLesson(race,-1),false)
  race.match={}
  assert.equal(startLesson(race,1),false)
  for(const academy of [null,-1,256,'11',2.2,Infinity])assert.equal(lessonMask({academy}),0)
  assert.equal(lessonMask({academy:255}),255)
})
