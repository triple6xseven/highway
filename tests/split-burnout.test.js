import test from 'node:test'
import assert from 'node:assert/strict'
import {splitInput,splitOptions,splitKeys} from '../src/split-input.js'
import {createKeymap} from '../src/keyboard.js'
import {SplitGame,createGame} from '../src/split-game.js'
import {CoDrive} from '../src/co-drive.js'
import {burnoutContact} from '../src/burnout-control.js'
import {burnoutScrub} from '../src/physics/burnout.js'
import {resetPassCar} from '../src/ride-contact.js'
import {selectPass} from '../src/touge-track.js'

const drivers=[{variant:31,nick:'P1'},{variant:31,nick:'P2'}],dt=1/120
const idle={steer:0,throttle:0,brake:0,handbrake:0,nitro:false,rear:false}
const stop={...idle,brake:1},burn={...stop,throttle:1}
function fixture(mode='downhill',settings={}){
  const saved={handling:'sport',weather:'clear',analog:{},split:{pads:[-1,-1],...settings}}
  splitOptions(saved)
  const run=new SplitGame(mode,0,drivers,saved,123)
  const keys=createKeymap(null,splitKeys),actions=[]
  let pads=[],now=0
  const input=splitInput(saved,keys,(i,action)=>actions.push([i,action]),()=>pads)
  const key=(code,type='keydown',repeat=false)=>input.key({code,type,repeat})
  const poll=(phase='drive')=>input.poll(now+=1000*dt,run.games,phase)
  const step=()=>{const states=poll();run.advance(dt,states,now);return states}
  return {run,saved,keys,input,actions,key,poll,step,setPads:x=>pads=x}
}
const pairValues=states=>states.map(c=>[c.throttle,c.brake])

test('split keyboard shortcuts are new distinct actions, and never steal a prior custom key',()=>{
  const keys=createKeymap(null,splitKeys)
  assert.equal(keys.code('KeyE'),'KeyE')
  assert.equal(keys.code('KeyN'),'KeyN')
  const customized=createKeymap({KeyF:'KeyE',ArrowUp:'KeyN'},splitKeys)
  assert.equal(customized.code('KeyE'),'KeyF')
  assert.equal(customized.code('KeyN'),'ArrowUp')
  assert.equal(customized.code('ArrowUp'),'KeyN')
})

test('standalone split downhill: E and N own separate real driven axles, no toggle or shared contact',()=>{
  const {run,input,key,poll,step,actions}=fixture()
  const [a,b]=run.games
  poll()
  assert(burnoutContact(a.player)&&burnoutContact(b.player))
  assert(key('KeyE'))
  let spinA=0,spinB=0
  for(let n=0;n<180;n++){
    assert.deepEqual(pairValues(step()),[[1,1],[0,0]])
    spinA=Math.max(spinA,Math.abs(burnoutScrub(a.player)))
    spinB=Math.max(spinB,Math.abs(burnoutScrub(b.player)))
  }
  assert(spinA>.7&&spinB===0)
  assert(key('KeyN'));assert.deepEqual(pairValues(poll()),[[1,1],[1,1]])
  key('KeyE','keyup')
  for(let n=0;n<180;n++){
    assert.deepEqual(pairValues(step()),[[0,0],[1,1]])
    spinB=Math.max(spinB,Math.abs(burnoutScrub(b.player)))
  }
  assert(spinB>.7)
  key('KeyN','keyup')
  assert.deepEqual(pairValues(poll()),[[0,0],[0,0]])
  assert.deepEqual(actions,[],'a hold is never dispatched as an action/toggle')
  assert.equal(a.handling,'sport');assert.equal(b.handling,'sport')
  input.release();selectPass(0)
})

test('paired City companion uses the same split-input owner for each seat, not primary global touch',()=>{
  const saved={handling:'sport',weather:'clear',analog:{},split:{pads:[-1,-1]}}
  splitOptions(saved)
  const primary=createGame('city',54,31,saved,0),pair=new CoDrive(primary,'city',drivers,saved)
  const input=splitInput(saved,createKeymap(null,splitKeys),()=>assert.fail('stunt toggle'),()=>[])
  let now=0,slip=0
  try{
    input.poll(now,pair.games,'drive')
    assert(burnoutContact(pair.games[1].player))
    input.key({code:'KeyN',type:'keydown'})
    for(let n=0;n<180;n++){
      now+=1000*dt
      const states=input.poll(now,pair.games,'drive')
      assert.deepEqual(pairValues(states),[[0,0],[1,1]])
      primary.step(dt,states[0]);pair.step(states[1],now)
      slip=Math.max(slip,Math.abs(burnoutScrub(pair.games[1].player)))
    }
    assert(slip>.7)
    assert.equal(burnoutScrub(primary.player),0)
    input.key({code:'KeyN',type:'keyup'})
    assert.deepEqual(pairValues(input.poll(now+1000*dt,pair.games,'drive')),[[0,0],[0,0]])
  }finally{input.release();pair.disconnect()}
})

test('pause, warp, role/preset change and exclusive controller each cut only the relevant stunt hold',()=>{
  const {run,input,key,poll,saved,setPads}=fixture()
  const [a,b]=run.games
  poll();key('KeyE');key('KeyN');assert.deepEqual(pairValues(poll()),[[1,1],[1,1]])
  resetPassCar(a,true,0)
  assert.deepEqual(pairValues(poll()),[[0,0],[1,1]])
  key('KeyE','keyup');key('KeyE');assert.deepEqual(pairValues(poll()),[[1,1],[1,1]])
  const oldHost=a.match.host;a.match.host=!oldHost
  assert.deepEqual(pairValues(poll()),[[0,0],[1,1]])
  a.match.host=oldHost;assert.deepEqual(pairValues(poll()),[[0,0],[1,1]])
  const prior=b.handling
  Object.defineProperty(b,'handling',{value:'pro',configurable:true})
  assert.deepEqual(pairValues(poll()),[[0,0],[0,0]])
  Object.defineProperty(b,'handling',{value:prior,configurable:true})
  key('KeyE','keyup');key('KeyN','keyup');key('KeyE');key('KeyN')
  assert.deepEqual(pairValues(poll()),[[1,1],[1,1]])
  poll('pause')
  assert.deepEqual(pairValues(poll()),[[0,0],[0,0]],'still-held key does not restart a stunt after focus loss')
  key('KeyE','keyup');key('KeyN','keyup');key('KeyE');key('KeyN')
  assert.deepEqual(pairValues(poll()),[[1,1],[1,1]])
  saved.split.pads[0]=0
  setPads([{index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))}])
  assert.deepEqual(pairValues(poll()),[[0,0],[1,1]],'exclusive pad ownership rejects keyboard stunt for that seat')
  setPads(null)
  assert.deepEqual(pairValues(poll()),[[0,0],[1,1]],'a keyboard fallback cannot resurrect a retired key')
  input.release()
  assert.deepEqual(pairValues(poll()),[[0,0],[0,0]])
  selectPass(0)
})

test('split press at speed cannot arm while braking down to a crawl',()=>{
  const {run,input,key,poll}=fixture('drift')
  assert(!burnoutContact(run.games[0].player))
  poll();key('KeyE')
  let now=1000
  for(let n=0;n<1000&&!burnoutContact(run.games[0].player)&&run.games[0].player.alive;n++)
    run.advance(dt,[stop,idle],now+=1000*dt)
  assert(burnoutContact(run.games[0].player))
  assert.deepEqual(pairValues(poll()),[[0,0],[0,0]])
  key('KeyE','keyup');key('KeyE');assert.deepEqual(pairValues(poll()),[[1,1],[0,0]])
  input.release();assert.deepEqual(pairValues(poll()),[[0,0],[0,0]])
})
