import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {introduction,cityAdmission} from '../src/city/session.js'
import {bike,heli,plane} from '../src/city/test-rides.js'

test('Hangar changes preserve the parked car and city admission rejects malformed flight poses',()=>{
  const game=new City(1,1,'sport'),p=game.player
  const parked=[p.x,p.z,p.azimuth]
  const advance=(seconds,command)=>{for(let i=0;i<seconds*120;i++)game.step(1/120,command)}
  assert.equal(game.testRide(13),false)
  for(const id of [bike,heli,plane]){
    assert.ok(game.testRide(id))
    advance(5,{throttle:1})
    assert.ok(p.v>20)
    if(id===bike){
      advance(.42,{steer:1})
      assert.ok(p.roll<-.2)
    }else{
      assert.ok(p.airY>5)
      if(id===heli){
        advance(3,{})
        assert.ok(p.v<3&&p.airY>4)
      }else{
        advance(2.4,{handbrake:1})
        assert.equal(p.stunts,1)
      }
    }
    const message=introduction(7,game)
    assert.ok(cityAdmission(message,7))
    message.car[message.car.length-2]=100
    assert.equal(cityAdmission(message,7),false)
  }
  assert.ok(game.testRide(0))
  assert.equal(p.prototype,0)
  assert.deepEqual([p.x,p.z,p.azimuth],parked)
})
