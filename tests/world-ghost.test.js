import test from 'node:test'
import assert from 'node:assert/strict'
import {boardKey,records} from '../bridge/leaderboard.js'
import {PassRecorder,StreetRecorder} from '../src/leader-recorder.js'
import {readTape,ghostMax} from '../src/world-ghost.js'
import {readFileSync} from 'node:fs'
import {PassGhosts,unpackLines} from '../src/pass-ghosts.js'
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

test('Both unranked lines are clean, distinct recordings for the requested direction',()=>{
  for(const city of [true,false]){
    const data=Uint8Array.from(readFileSync(new URL(city?'../public/paces.hwg':'../public/solo-paces.hwg',import.meta.url)))
    for(const direction of [1,-1])for(let i=0;i<8;i++){
      const lines=unpackLines(data.buffer,i,direction,city)
      assert.equal(unpackLines(data.buffer,i,direction,!city).time,undefined)
      assert.equal(lines.time.direction,direction)
      assert.equal(lines.drift.direction,direction)
      assert.equal(lines.time.index,i)
      assert.equal(lines.drift.index,i)
      assert(lines.time.duration<lines.drift.duration)
      assert(lines.drift.points>0)
      assert(lines.time.reference&&lines.drift.reference)
    }
  }
})

test('A dual title uses one path, then samples two when a different run wins drift',async()=>{
  const files=[finish(25),finish(22)]
  let calls=0
  const p=new PassGhosts(async(board,key,id,leader)=>{
    calls++
    return {...readTape(files[id].tape.buffer,'descent2',3,leader),key,id}
  })
  const b={index:3,direction:1,ghosts:{time:'0',drift:'0'},world:{time:[files[0].entry],drift:[files[0].entry]}}
  const run={index:3,direction:1,active:true,elapsed:1000,lap:0,previous:15}
  const g={player:{x:1}}
  // Match a delayed response while this pass is already in motion.
  const data=Uint8Array.from(readFileSync(new URL('../public/solo-paces.hwg',import.meta.url)))
  const lines=unpackLines(data.buffer,3,1)
  p.practice(lines,true,true)
  const early=p.pace(g,run)
  assert.equal(early.tape,lines.time)
  assert.equal(early.other.tape,lines.drift)
  p.time=await p.read(b,'time')
  p.practice(lines,true,true)
  assert.equal(p.pace(g,run).tape,p.time)
  assert.equal(p.pace(g,run).other.tape,lines.drift)
  p.drift=await p.read(b,'drift')
  p.practice(lines,true,true)
  assert.equal(p.pace(g,run).other.tape,lines.drift)
  p.practice(null,true,true)
  assert.equal(calls,1)
  assert.equal(p.pace(g,run).metric,'both')
  assert.equal(p.pace(g,run).other,null)
  b.ghosts.drift='1'
  b.world.drift[0]=files[1].entry
  p.prune(b)
  assert.equal(p.pace(g,run).metric,'time')
  p.drift=await p.read(b,'drift')
  const pose=p.pace(g,run)
  assert.equal(calls,2)
  assert.equal(pose.other.metric,'drift')
  assert(Math.abs(pose.s-pose.other.s-3)<.03)
  assert.equal(p.pace(g,{...run,direction:-1}),undefined)
  const rear=p.pace({...g,lookBack:true},{...run,previous:44})
  assert.equal(rear.metric,'time')
  assert.equal(rear.other.metric,'drift')
  assert.ok(rear.gap<0&&rear.other.gap<0)
})

test('Long downhill traces decimate in place, keep both lines and reject a different course',()=>{
  const {tape,entry}=finish(8)
  const trace=readTape(tape.buffer,'descent2',3,entry)
  assert.equal(trace.sample(0,{}).a,0)
  assert.equal(trace.sample(trace.duration,{}).a,2400)
  assert(Math.abs(trace.sample(135875,{}).a-1087)<.1)
  assert.equal(readTape(tape.buffer,'ridgeDown2',3,entry),null)
  assert.equal(readTape(tape.buffer,'ascent2',3,entry),null)
  assert.equal(readTape(tape.buffer,'descent2',2,entry),null)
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
  const link='https://test.invalid/records-v1/descent2/clear/standard/3?'
  const call=(query,body,grant)=>{
    const req=new Request(link+query,body?{method:'POST',body,headers:grant?{'X-Run':grant}:{}}:{})
    return records(db,req,'descent2',boardKey(new URL(link)))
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

test('Long downhill traces retain recovery cuts on discarded odd knots and at compaction boundary',()=>{
  const capture=new PassRecorder()
  const g={warps:0,player:{s:0,x:0,v:8}}
  const run={index:3,city:false,direction:1,who:1,mode:'clear',preset:'sport',score:0,elapsed:0,distance:p=>p.s}
  capture.start(g,run)
  for(let i=1;i<6000;i++){
    if(i===101||i===3999){g.warps++;g.player.x+=3}
    run.elapsed=i*50
    g.player.s=run.elapsed*.008
    capture.tick(g,run)
  }
  run.elapsed=300000
  const bytes=capture.stop(g,run)
  const trace=readTape(bytes.buffer,'descent2',3,{weather:'clear',handling:'sport',car:'Kaido',time:300000,drift:0})
  assert.equal(trace.step,100)
  assert.equal(trace.cutAt(51),true)
  assert.equal(trace.cutAt(2000),true)
  assert.equal(trace.sample(5075,{}).b,0)
  assert.equal(trace.sample(5100,{}).b,3)
  assert.equal(trace.sample(199975,{}).b,3)
  assert.equal(trace.sample(200000,{}).b,6)
})
