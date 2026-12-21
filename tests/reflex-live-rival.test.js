import test from 'node:test'
import assert from 'node:assert/strict'
import {createReflexDrive} from '../src/reflex-rival-physics.js'
import {ReflexRival} from '../src/reflex-rival.js'
import {mountainRoutes} from '../src/mountain-contract.js'
import {Worker} from 'node:worker_threads'
import {once} from 'node:events'

test('real tyres, drifts and timing lines on both kinds of pass, without a ghost pack',()=>{
  const models=new Set()
  for(const [city,index,direction] of [[false,14,1],[false,8,-1],[true,8,1],[true,10,-1]]){
    const drive=createReflexDrive({city,index,direction})
    assert.equal(drive.pose().station,0)
    let driftAngle=false
    for(let n=0;n<24000&&!drive.finished;n++){
      drive.step()
      if(n%4===0&&Math.abs(drive.pose().slip)>.145)driftAngle=true
    }
    const p=drive.pose()
    assert.equal(p.finished,true)
    assert.equal(p.valid,true)
    assert.ok(p.elapsed>14500&&p.station>=2400&&p.station<2401)
    assert.ok(driftAngle&&p.drift>0)
    assert.equal(p.hits,0)
    assert.ok(p.rack.frontSpin>3000&&p.rack.rearSpin>3000)
    if(city)assert.ok(Number.isFinite(p.azimuth)&&p.ridge===mountainRoutes[index].pose)
    models.add(p.variant)
    drive.step()
    assert.deepEqual(drive.pose(),p)
  }
  assert.ok(models.size>=3)
  for(const {index} of mountainRoutes)for(const direction of [-1,1]){
    const p=createReflexDrive({index,direction}).pose()
    models.add(p.variant)
  }
  assert.equal(models.size,5)
  assert.throws(()=>createReflexDrive({city:true,index:14,direction:1}))
})

test('AI reads the nearby driver on a straight: different lines from identical chassis, no position edits',()=>{
  const a=createReflexDrive({index:8,direction:1})
  const b=createReflexDrive({index:8,direction:1})
  let lastA=a.pose(),lastB=b.pose()
  for(let i=0;i<400;i++){
    a.step({station:lastA.station,lane:-2})
    b.step({station:lastB.station,lane:2})
    const pa=a.pose(),pb=b.pose()
    assert.ok(Math.abs(pa.x-lastA.x)<.1&&Math.abs(pb.x-lastB.x)<.1)
    lastA=pa;lastB=pb
  }
  assert.ok(Math.abs(lastA.x-lastB.x)>1)
})

function fake(){
  const workers=[]
  const rival=new ReflexRival(()=>{
    const w={jobs:[],postMessage(m){this.jobs.push(m)},terminate(){this.closed=true},
      answer(ticks,station=ticks/4){
        this.onmessage?.({data:{ticks,pose:{name:'ReflexCore',s:station,station,x:-2.45,
          yaw:0,rack:{angle:0,frontSpin:ticks,rearSpin:ticks}}}})
      }}
    workers.push(w);return w
  })
  const g={seed:2,pass:{event:'practice'},course:{index:0},time:0,player:{x:1,v:0}}
  const r={owner:g,index:0,direction:1,active:true,waiting:true,armed:true,valid:false,lap:0,warp:0,previous:0,elapsed:0}
  const tick=n=>{r.started=0;r.waiting=false;r.valid=true;r.elapsed=1000*n/120;rival.tick(g,r)}
  return {rival,g,r,tick,workers}
}

test('one bounded worker job, no paused wall time or stale results across restarts',()=>{
  const {rival,g,r,tick,workers}=fake()
  rival.tick(g,r)
  const w=workers[0]
  assert.equal(w.jobs[0].target,0)
  for(let n=1;n<80;n++)tick(n)
  assert.equal(w.jobs.length,1)
  w.answer(0)
  tick(80)
  assert.equal(w.jobs[1].target,32)
  assert.equal(w.jobs[1].launch.clock,r.started)
  w.answer(32)
  tick(81)
  assert.equal(w.jobs[2].target,64)
  assert.equal(w.jobs[2].launch,null)
  const old=w.onmessage
  r.warp++;r.elapsed=0;r.waiting=true;rival.tick(g,r)
  assert.ok(w.closed)
  assert.equal(workers.length,2)
  old({data:{ticks:999,pose:{}}})
  assert.equal(rival.pose(g,r),undefined)
  workers[1].answer(0)
  const original=structuredClone(g.player)
  assert.equal(rival.pose(g,r).gap,0)
  assert.deepEqual(g.player,original)
  for(let i=0;i<30;i++)rival.tick(g,r)
  assert.equal(workers[1].jobs.length,1)
  tick(900)
  assert.ok(workers[1].closed)
  assert.equal(rival.pose(g,r),undefined)
})

test('no midcourse teleport, duplicate rider in shared sessions, or worker when disabled',()=>{
  const {g,r,tick,rival,workers}=fake()
  tick(450)
  assert.equal(workers.length,0)
  for(const flag of ['match','openLAN','splitTags','trial']){
    rival.clear();g[flag]={};tick(0)
    assert.equal(workers.length,0)
    delete g[flag]
  }
  rival.clear();tick(0)
  assert.equal(workers.length,1)
  r.valid=false;rival.tick(g,r)
  assert.ok(workers[0].closed)
})

test('a lone Global/LAN host can race; a real guest immediately takes precedence',()=>{
  const {g,r,tick,rival,workers}=fake()
  g.openLAN={host:true,instant:true}
  tick(0)
  assert.equal(workers.length,1)
  workers[0].answer(0)
  assert.equal(rival.pose(g,r).name,'ReflexCore')
  g.match={openLAN:true,drivers:[{}]}
  tick(1)
  assert.ok(workers[0].closed)
  assert.equal(rival.pose(g,r),undefined)
  g.match=null
  tick(1000)
  assert.equal(workers.length,1,'no spawn in the middle after guest leaves')
})

// Run the browser worker's actual message handler in a separate JS realm, not
// a local pilot disguised as a worker. No servers, storage or shared globals.
test('dedicated worker advances only its requested physics steps',async()=>{
  const url=new URL('../src/reflex-rival-worker.js',import.meta.url).href
  const wrapper=`const {parentPort}=require('node:worker_threads');globalThis.self={postMessage:v=>parentPort.postMessage(v)};
  import(${JSON.stringify(url)}).then(()=>parentPort.on('message',data=>self.onmessage({data}))).catch(e=>{throw e})`
  const w=new Worker(wrapper,{eval:true})
  const send=async data=>{const response=once(w,'message');w.postMessage(data);return (await response)[0]}
  try{
    const first=await send({init:{index:0,direction:1},target:0})
    const second=await send({target:100000})
    assert.equal(first.ticks,0);assert.equal(second.ticks,32)
    assert.ok(second.pose.station>first.pose.station&&second.pose.station<2)
  }finally{await w.terminate()}
})
