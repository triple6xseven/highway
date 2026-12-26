import test from 'node:test'
import assert from 'node:assert/strict'
import {Events} from '../src/link/bridge.js'
import {inviteCode,parseInvite,scenario,command,remoteSession,labSweepStations} from '../src/remote-lab-protocol.js'
import {labCar,stepLab,stationOf,createLabDrive} from '../src/remote-lab-drive.js'

const wait=async(predicate)=>{for(let i=0;i<200;i++){if(predicate())return;await new Promise(r=>setTimeout(r,5))}throw Error('Pairing timeout')}
function network(){
  const nodes=new Map(),packets=[]
  class Link extends Events{
    open=true
    constructor(peer,key){super();this.peer=peer;this.key=key}
    send(raw){if(!this.open)throw Error('Closed');packets.push(JSON.parse(raw));queueMicrotask(()=>{if(this.open&&this.other.open)this.other.emit('data',raw)})}
    close(){if(!this.open)return;this.open=false;this.emit('close');if(this.other.open){this.other.open=false;this.other.emit('close')}}
  }
  class Peer extends Events{
    channels=[]
    constructor(scope,wire){super();this.scope=scope;this.wire=wire;nodes.set(scope.id+wire,this);queueMicrotask(()=>this.emit('open'))}
    dial(wire){
      const other=nodes.get(this.scope.id+wire);if(!other)return
      const a=new Link(wire,'0123456789abcdef01234567'),b=new Link(this.wire,a.key)
      this.channels.push(a);other.channels.push(b);a.other=b;b.other=a
      other.emit('connection',b);queueMicrotask(()=>{b.emit('open');a.emit('open')});return a
    }
    destroy(){nodes.delete(this.scope.id+this.wire);this.channels.forEach(c=>c.close())}
  }
  return {factory:(scope,wire)=>new Peer(scope,wire),nodes,packets}
}
test('pairing code is independently random; commands accept only authored modes, routes and stations',()=>{
  const a=inviteCode(),b=inviteCode()
  assert.notEqual(a,b);assert.match(a,/^[a-f0-9]{72}$/)
  assert.notEqual(parseInvite(a).scope,parseInvite(a).secret)
  assert.equal(parseInvite(a,Date.now()+301000),null)
  for(const s of ['','f'.repeat(63),'f'.repeat(65),'z'.repeat(64)])assert.equal(parseInvite(s),null)
  assert.deepEqual(scenario({mode:'city',route:4,station:1500,x:1e9}),{mode:'city',route:4,station:1500})
  assert.equal(scenario({mode:'city',route:17,station:1500}),null)
  assert.equal(command({type:'command',seq:1,action:'eval',code:'alert(1)'}),null)
  assert.deepEqual(command({type:'command',seq:1,action:'sweep',scenario:{mode:'city',route:4,station:1500,positions:[15]}}),{seq:1,action:'sweep',scenario:{mode:'city',route:4,station:220}})
  assert.equal(command({type:'command',seq:1,action:'sweep',scenario:{mode:'city',route:4,station:777}}),null)
  assert.equal(command({type:'command',seq:1,action:'run',scenario:{mode:'city',route:4,station:Infinity}}),null)
})
test('proof must precede explicit local consent; only one ordered command, receipt, revoke',async()=>{
  const n=network(),commands=[],reports=[]
  const op=remoteSession({factory:n.factory,onMessage:m=>reports.push(m)})
  const device=remoteSession({factory:n.factory,onCommand:c=>{commands.push(c);device.receipt(c.seq,'complete',{ok:true})}})
  try{
    const code=op.operator();assert.equal(n.nodes.size,1)
    assert(device.join(code));await wait(()=>device.state==='consent'&&op.state==='consent')
    assert.equal(op.issue('run',{mode:'city',route:4,station:1500}),false)
    assert.equal(commands.length,0);assert(device.allow());await wait(()=>op.active)
    assert(op.issue('run',{mode:'city',route:4,station:1500}))
    assert.equal(op.issue('prepare',{mode:'standalone',route:5,station:220}),false)
    await wait(()=>reports.length===1)
    assert.deepEqual(commands,[{seq:1,action:'run',scenario:{mode:'city',route:4,station:1500}}])
    assert.equal(reports[0].status,'complete')
    assert.equal(n.packets.some(p=>JSON.stringify(p).includes(parseInvite(code).secret)),false,'Secret never sent')
    const peer=[...n.nodes.values()].find(c=>c.wire==='r0')
    // Replay after completion must not drive the car twice.
    peer.channels[0].send(JSON.stringify({type:'command',seq:1,action:'run',scenario:{mode:'city',route:4,station:1500}}))
    await wait(()=>!op.active)
    assert.equal(commands.length,1)
    assert.equal(device.active,false)
  }finally{device.stop();op.stop()}
  assert.equal(n.nodes.size,0)
})
test('wrong secret, expired permission and local condition changes never authorize the device',async()=>{
  const n=network(),commands=[]
  let time=0,local=true
  function make(){return remoteSession({factory:n.factory,now:()=>time,ttl:1000,canAllow:()=>local,onCommand:c=>commands.push(c)})}
  let op=make(),device=make()
  try{
    const code=op.operator(),bad=code.slice(0,32)+('0'.repeat(32))+code.slice(64)
    assert(device.join(bad));await wait(()=>device.state==='closed')
    assert.equal(commands.length,0)
  }finally{device.stop();op.stop()}
  op=make();device=make()
  try{
    assert(device.join(op.operator()));await wait(()=>op.state==='consent'&&device.state==='consent')
    local=false;assert.equal(device.allow(),false)
    local=true;time=1001;assert.equal(device.allow(),false)
    assert.equal(commands.length,0)
  }finally{device.stop();op.stop()}
  assert.equal(n.nodes.size,0)
})
test('fast local Allow is ordered behind an async operator proof verification',async()=>{
  const n=network(),op=remoteSession({factory:n.factory}),device=remoteSession({factory:n.factory})
  const original=crypto.subtle.sign,decoder=new TextDecoder();let proofs=0
  crypto.subtle.sign=async function(...args){
    if(decoder.decode(args[2]).includes('|device|')&&++proofs===2)await new Promise(r=>setTimeout(r,150))
    return original.apply(this,args)
  }
  try{
    assert(device.join(op.operator()));await wait(()=>device.state==='consent')
    assert.equal(op.state,'authenticating')
    assert(device.allow());await wait(()=>op.active)
    assert(device.active);assert.equal(proofs,2)
  }finally{crypto.subtle.sign=original;device.stop();op.stop()}
})
test('different game builds refuse pairing before authority',async()=>{
  const n=network(),op=remoteSession({factory:n.factory,build:'old123'}),device=remoteSession({factory:n.factory,build:'new123'})
  try{assert(device.join(op.operator()));await wait(()=>device.state==='closed');assert.equal(op.active,false);assert.equal(device.allow(),false)}
  finally{op.stop();device.stop()}
})
test('local revoke before a queued command prevents later car movement',async()=>{
  const n=network(),commands=[]
  const op=remoteSession({factory:n.factory}),device=remoteSession({factory:n.factory,onCommand:c=>commands.push(c)})
  try{
    assert(device.join(op.operator()));await wait(()=>op.state==='consent')
    assert(device.allow());await wait(()=>op.active)
    assert(op.issue('run',{mode:'city',route:4,station:1500}))
    device.stop('Local input')
    await new Promise(r=>setTimeout(r,15))
    assert.equal(commands.length,0);assert.equal(op.active,false)
  }finally{op.stop();device.stop()}
})
test('deterministic isolated City and standalone cars; actual legal route seed and ordinary physics',()=>{
  const saved=globalThis.localStorage
  let privateReads=0,privateWrites=0
  globalThis.localStorage={getItem(){privateReads++;return null},setItem(){privateWrites++}}
  try{
    for(const mode of ['city','standalone'])for(let route=0;route<17;route++)for(const station of [220,1500,2100]){
      const cfg={mode,route,station},a=labCar(cfg),b=labCar(cfg),scratch={input:{},aim:{}}
      assert.equal(stationOf(a),station)
      let n=0
      for(;n<7200&&stationOf(a)<station+220;n++){stepLab(a);stepLab(b,scratch)}
      assert(stationOf(a)>=station+220);assert.equal(stationOf(a),stationOf(b))
      assert.equal(a.player.v,b.player.v);assert.equal(a.hits,0);assert(!a.match&&!a.openLAN)
      assert.equal(b.hits,0);assert(n<7200)
    }
    assert.equal(privateReads,0);assert.equal(privateWrites,0)
  }finally{if(saved===undefined)delete globalThis.localStorage;else globalThis.localStorage=saved}
})

test('benchmark executes the same number of real physics ticks at different callback cadences',()=>{
  const keys=['innerWidth','innerHeight','devicePixelRatio'],old=keys.map(k=>globalThis[k])
  Object.assign(globalThis,{innerWidth:667,innerHeight:308,devicePixelRatio:1})
  function run(mode,delta){
    const reports=[],renderer={getContext:()=>({isContextLost:()=>false}),info:{render:{frame:0}}}
    const world={renderer,target:30,adaptationVersion:0,requestCityVisuals:()=>'ready',adapt(){},draw(){renderer.info.render.frame++},
      report:()=>({resolution:[440,203],renderViewport:[667,308],quality:'eco',device:{ios:true},draws:12})}
    const runner=createLabDrive({world:()=>world,phone:true,settings:()=>({target:'30'}),receipt:(seq,status,data)=>reports.push({seq,status,data}),progress(){},status(){},build:'test'})
    runner.apply({seq:1,action:'run',scenario:{mode,route:4,station:1500}})
    for(let i=1;i<10000&&!reports.length;i++)runner.draw(1000+i*delta)
    assert.equal(reports.length,1);assert.equal(reports[0].status,'complete')
    const result=reports[0].data
    assert(result.drawIntervals>30);assert(result.callbackIntervals>=result.drawIntervals);assert(result.callbackRate>=result.fps-.2);assert.equal(result.start.deviceFamily,'iOS');assert.equal(result.hits,0)
    runner.stop();const stopped=renderer.info.render.frame;runner.draw(200000);assert.equal(renderer.info.render.frame,stopped)
    return [result.ticks,result.meters]
  }
  try{for(const mode of ['city','standalone'])assert.deepEqual(run(mode,16.7),run(mode,47.3))}
  finally{for(let i=0;i<keys.length;i++)if(old[i]===undefined)delete globalThis[keys[i]];else globalThis[keys[i]]=old[i]}
})


test('residency sweep visits every fixed position with five real submissions, all routes and both modes',()=>{
  const keys=['innerWidth','innerHeight','devicePixelRatio'],old=keys.map(k=>globalThis[k])
  Object.assign(globalThis,{innerWidth:667,innerHeight:308,devicePixelRatio:1})
  try{for(const mode of ['city','standalone'])for(let route=0;route<17;route++){
    const reports=[],drawn=[],progress=[],renderer={getContext:()=>({isContextLost:()=>false}),info:{render:{frame:0}}}
    let lastRace
    const world={renderer,target:30,adaptationVersion:0,requestCityVisuals:()=>'ready',adapt(){},draw(r){
      assert(!lastRace||lastRace===r,'Sweep must retain the same disposable car and view');lastRace=r
      drawn.push(stationOf(r));renderer.info.render.frame++
    },report:()=>({resolution:[440,203],renderViewport:[667,308],quality:'eco',device:{ios:true},passStream:{resident:8,built:12,retired:4,reopened:2}})}
    const runner=createLabDrive({world:()=>world,phone:true,settings:()=>({target:'30'}),receipt:(seq,status,data)=>reports.push({seq,status,data}),progress:(seq,data)=>progress.push(data),status(){},build:'test'})
    runner.apply(command({type:'command',seq:1,action:'sweep',scenario:{mode,route,station:1500}}))
    for(let i=1;i<2000&&!reports.length;i++)runner.draw(1000+i*34)
    assert.equal(reports.length,1);const result=reports[0].data
    assert.equal(reports[0].status,'complete');assert.equal(result.kind,'residency-sweep');assert.equal(result.rows.length,15)
    assert.deepEqual(drawn,labSweepStations.flatMap(s=>Array(5).fill(s)))
    assert.equal(progress.length,15);assert.equal(result.revisitBuildDelta,0);assert.equal(result.adaptationChanged,false)
    runner.stop()
  }}finally{for(let i=0;i<keys.length;i++)if(old[i]===undefined)delete globalThis[keys[i]];else globalThis[keys[i]]=old[i]}
})
