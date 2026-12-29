import test from 'node:test'
import assert from 'node:assert/strict'
import {ReplayTape} from '../src/replay/tape.js'
import {Race} from '../src/race.js'

test('Parking a local replay retains one bounded recorded film without the simulation or peer owners',()=>{
  const game=new Race(41),tape=new ReplayTape()
  const friend={variant:2,nick:'P2',paint:0,rim:2,stripe:false,coat:0x102030}
  game.match={friend,remote:{...game.player}}
  for(let n=0;n<72;n++)tape.tick(game,{})
  const bytes=tape.bytes,seconds=tape.duration,data=tape.data,frame=tape.read(0)
  assert(seconds>=.4&&bytes>0&&bytes<2*1024*1024)
  assert.equal(tape.owner,game)
  assert(tape.lastSource.includes(friend))
  const pose=structuredClone(frame.player)
  tape.park()
  assert.equal(tape.owner,null)
  assert.equal(tape.result,null)
  assert.deepEqual(tape.lastSource,[null,null,null,null])
  assert.equal(tape.bytes,bytes);assert.equal(tape.data,data);assert.equal(tape.duration,seconds)
  game.player.x=90;friend.nick='changed'
  assert.deepEqual(tape.read(0).player,pose)
  assert.equal(tape.read(0).match.friend.nick,'P2')
  const next=new Race(42);tape.tick(next,{})
  assert.equal(tape.owner,next);assert.notEqual(tape.data,data);assert.equal(tape.duration,0)
  tape.clear();assert.equal(tape.bytes,0);assert.equal(tape.read(0),null)
})
