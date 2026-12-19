import test from 'node:test'
import assert from 'node:assert/strict'
import {boardKey,records} from '../bridge/leaderboard.js'
import {PassRecorder,StreetRecorder} from '../src/leader-recorder.js'
import {readTape,ghostMax} from '../src/world-ghost.js'
import {PassRun} from '../src/pass-run.js'

function finish(velocity){
  const g={time:0,hits:0,handling:'sport',player:{s:0,x:1,v:velocity,yaw:.1,variant:1,slip:0},resetChain(){}}
  let tape,card
  const run=new PassRun((r,b)=>{card=r;tape=b},new PassRecorder())
  run.bind(g,3)
  for(let i=0;i<50000&&!card;i++){
    g.time+=1/120
    g.player.s+=velocity/120
    run.tick(g)
  }
  assert(card.valid&&tape.length<=ghostMax)
  return {tape,entry:{...card,weather:'clear',name:'Sample'}}
}

test('Long downhill traces decimate in place, keep both lines and reject a different course',()=>{
  const {tape,entry}=finish(8)
  const trace=readTape(tape.buffer,'descent1',3,entry)
  assert.equal(trace.sample(0,{}).a,0)
  assert.equal(trace.sample(trace.duration,{}).a,2400)
  assert(Math.abs(trace.sample(135875,{}).a-1087)<.1)
  assert.equal(readTape(tape.buffer,'ascent1',3,entry),null)
  assert.equal(readTape(tape.buffer,'descent1',2,entry),null)
  const g={player:{variant:1,v:25,altitude:8,z:0},time:0,handling:'sport'}
  const history=new StreetRecorder()
  for(let i=0;i<=100;i++){
    g.time=i*.05
    g.player.x=i<100?980+i:-1080
    g.player.azimuth=i<100?3.13:-3.13
    history.tick(g)
  }
  const bytes=history.finish(g,'slalom',5000)
  const mid=readTape(bytes.buffer,'slalom',null,{...entry,value:5000}).sample(4975,{})
  assert.equal(mid.a,1079.5)
  assert(Math.abs(mid.yaw)>3.13)
})

test('Only a current world leader can finish an upload, with no replay stored per rank',async()=>{
  const data=new Map([['overall',{time:[],drift:[]}]])
  const db={
    get:key=>structuredClone(Array.isArray(key)?new Map(key.map(x=>[x,data.get(x)])):data.get(key)),
    put:(k,v)=>data.set(k,structuredClone(v)),delete:k=>data.delete(k),transaction:f=>f(db)
  }
  const link='https://test.invalid/records-v1/descent1/clear/standard/3?'
  const call=(query,body,grant)=>{
    const req=new Request(link+query,body?{method:'POST',body,headers:grant?{'X-Run':grant}:{}}:{})
    return records(db,req,'descent1',boardKey(new URL(link)))
  }
  const post=async entry=>(await call('scope=all&capture=1',JSON.stringify(entry))).json()
  const {tape,entry}=finish(24)
  const {grant}=await post(entry)
  assert(grant)
  assert.equal((await call('ghost=put',tape.slice(0,888),grant)).status,400)
  const {ghosts}=await (await call('ghost=put',tape,grant)).json()
  assert(ghosts.time)
  assert.equal((await call('ghost=put',tape,grant)).status,409)
  assert.deepEqual(new Uint8Array(await (await call('ghost=time&id='+ghosts.time)).arrayBuffer()),tape)
  assert.equal((await post({...entry,time:120000,name:'Second'})).grant,undefined)
  const better=await post({...entry,time:89000,name:'First'})
  assert(better.grant)
  assert.equal((await call('ghost=time&id='+ghosts.time)).status,404)
  assert(!data.has('film:'+ghosts.time))
  await call('',JSON.stringify({...entry,time:87000,name:'Last'}))
  assert.equal((await call('ghost=put',tape,better.grant)).status,409)
})
