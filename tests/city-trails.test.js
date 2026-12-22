import test from 'node:test'
import assert from 'node:assert/strict'
import {angle,clamp} from '../src/city/atlas.js'
import {lineX,trails} from '../src/city/trails.js'
import {City} from '../src/city/drive.js'
import {CityChallenges} from '../src/city/challenges.js'
import {localBook} from '../src/city/records.js'

test('Sport can link all trail crests from rest with real tyres, flight and touchdown',()=>{
  const game=new City(1,28,'sport'),p=game.player
  const book=localBook(null)
  game.events=new CityChallenges(book,'Test',true,()=>{})
  for(const trail of trails){
    game.travel(trail.id)
    p.tank=.9
    let peak=0,kick=0
    const start=p.s
    for(let i=0;i<120*34&&p.s-start<trail.length-12;i++){
      const ahead=clamp(p.v*.83,18,37)
      const target=Math.atan2(trail.x+(lineX(trail,p.z-ahead)-trail.x)*.5-p.x,ahead)
      const steer=clamp((angle(target-p.azimuth)+.22*p.slip)*.985,-.46,.46)
      game.step(1/120,{throttle:p.v<(trail.id==='orchid'?27:31)?1:.05,steer,nitro:p.v<19,brake:p.v>34?.33:0})
      peak=Math.max(peak,p.airY)
      kick=Math.max(kick,p.dynamics.touchSpeed)
    }
    assert.ok(book.found.has(trail.id),trail.id+' flags')
    assert.ok(peak>.45&&kick>1,trail.id+' jump')
    assert.equal(game.hits,0)
  }
})

test('City Sport catches a brief brake flick without suppressing the entry or forcing a heading',()=>{
  const game=new City(1,1,'sport'),p=game.player
  game.travel('orbital',0,{x:0,z:30,azimuth:0})
  p.mz=-14;p.v=14
  let peak=0
  for(let i=0;i<324;i++){
    game.step(1/120,{throttle:1,steer:i<65?1:i<115?-.12:0,handbrake:i>30&&i<59?1:0})
    peak=Math.max(peak,Math.abs(p.slip))
  }
  assert.ok(peak>.36&&peak<.95)
  assert.ok(p.azimuth>.52&&Math.abs(p.slip)<.08&&p.v>14)
})

test('Street Sport launch reserves grip and leaves throttle choice to Pro',()=>{
  const speed=[]
  for(const preset of ['sport','pro']){
    const g=new City(1,30,preset)
    g.travel('orbital',0,{x:0,z:200,azimuth:0})
    for(let i=0;i<300;i++)g.step(1/120,{throttle:1})
    speed.push(g.player.v)
    assert.equal(g.surface.streetClutch,preset==='sport')
  }
  assert.ok(speed[0]>60/3.6&&speed[0]>speed[1])
})
