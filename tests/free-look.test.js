import test from 'node:test'
import assert from 'node:assert/strict'
import {FreeLook} from '../src/free-look.js'

test('Rear seam, speed envelope, and immediate reversal at the side stop',()=>{
  for(const fps of [30,60,120]){
    const glance=new FreeLook({lookReturn:false})
    const dt=1/fps
    let sweep=0
    for(let i=0;i<fps*2;i++){
      const before=glance.yaw
      glance.stick(1,0,dt)
      glance.tick(dt,false,5)
      const delta=glance.yaw-before
      sweep+=Math.atan2(Math.sin(delta),Math.cos(delta))
    }
    assert(sweep>12&&sweep<12.65)
    for(let i=0;i<fps;i++){
      glance.stick(1,0,dt)
      glance.tick(dt,false,39)
    }
    assert(Math.abs(glance.yaw-1.465)<.0001)
    const edge=glance.yaw
    for(let i=0;i<fps/30;i++){
      glance.stick(-.32,0,dt)
      glance.tick(dt,false,39)
      assert(glance.yaw<edge)
    }
    assert(glance.yaw<1.46)
    for(let i=0;i<fps*2;i++)glance.tick(dt,false,40)
    assert(glance.yaw>1.3)
  }
})

test('A pointer owns the orbit until release, then the selected delay and return apply',()=>{
  const look=new FreeLook({lookRate:Infinity,lookDelay:.8})
  assert(look.settings.lookReturn&&look.settings.lookRate===100)
  look.begin(1,0,0,860,414)
  look.move(1,-150,0)
  for(let i=0;i<90;i++){look.stick(-1,0,1/60);look.tick(1/60)}
  const turn=look.yaw
  assert(turn>1.4)
  look.release(1)
  for(let i=0;i<44;i++)look.tick(1/60)
  assert(Math.abs(turn-look.yaw)<.001)
  for(let i=0;i<65;i++)look.tick(1/60)
  assert.equal(look.yaw,0)
})
