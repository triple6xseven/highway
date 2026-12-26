import test from 'node:test'
import assert from 'node:assert/strict'
import {playMp3} from '../src/radio-mp3.js'

function fixture(t,state='running'){
  const listeners=new Set(),workers=[],nodes=[],timers=new Map(),seen=[]
  let sequence=0,wall=0
  class Worker{
    posts=[]
    terminated=0
    constructor(){workers.push(this)}
    postMessage(data,transfer=[]){this.posts.push(structuredClone(data,{transfer}))}
    terminate(){this.terminated++}
    block(changes=[]){
      this.onmessage?.({data:{l:new Float32Array(500).fill(.25),r:new Float32Array(500).fill(.25),changes}})
    }
  }
  for(const [key,value] of [
    ['Worker',Worker],['document',{baseURI:'https://example.test/highway/'}],
    ['setTimeout',(fn,wait)=>{const id=++sequence;timers.set(id,{fn,at:wall+wait});return id}],
    ['clearTimeout',id=>timers.delete(id)]
  ]){
    const previous=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>previous?Object.defineProperty(globalThis,key,previous):Reflect.deleteProperty(globalThis,key))
  }
  const context={
    sampleRate:1000,currentTime:0,state,
    addEventListener(type,fn){assert.equal(type,'statechange');listeners.add(fn)},
    removeEventListener(type,fn){assert.equal(type,'statechange');listeners.delete(fn)},
    createBuffer(_channels,length){
      const samples=[new Float32Array(length),new Float32Array(length)]
      return {length,copyToChannel(data,ch){samples[ch].set(data)},getChannelData(ch){return samples[ch]}}
    },
    createBufferSource(){
      const node={stopped:0,disconnected:0,connect(){},
        start(time){this.time=time},
        stop(){this.stopped++},
        disconnect(){this.disconnected++}}
      nodes.push(node);return node
    }
  }
  function advance(ms){
    // Deliver due callbacks in deadline order. A suspended AudioContext
    // freezes its time even while browser timers/wall time still advance.
    const end=wall+ms
    while(true){
      const [id,entry]=[...timers].filter(([,v])=>v.at<=end).sort((a,b)=>a[1].at-b[1].at)[0]??[]
      if(!entry)break
      if(context.state==='running')context.currentTime+=(entry.at-wall)/1000
      wall=entry.at;timers.delete(id);entry.fn()
    }
    if(context.state==='running')context.currentTime+=(end-wall)/1000
    wall=end
  }
  const ctrl=new AbortController(),stats={until:0,underruns:0},urls=['https://example.test/a.mp3','https://example.test/b.mp3']
  const play=()=>playMp3(urls,context,{},ctrl.signal,()=>{},stats,(index,url)=>seen.push({index,url,time:context.currentTime}))
  function changeState(next){
    context.state=next
    for(const listener of [...listeners])listener()
  }
  return {workers,context,nodes,listeners,timers,seen,ctrl,stats,urls,play,advance,changeState}
}

test('archive track cues follow audible scheduling, including suspended time, with one worker and queue',async t=>{
  const f=fixture(t),pending=f.play(),w=f.workers[0]
  assert.deepEqual(w.posts[0].urls,f.urls)
  w.block([{index:0,offset:0}])
  w.block([{index:1,offset:200}])
  w.block([{index:0,offset:400}])
  assert.equal(f.stats.until,1.56)
  assert.equal(f.seen.length,0,'decoded track labels must not lead the actual audio')
  f.advance(60)
  assert.deepEqual(f.seen.map(x=>x.index),[0])
  f.advance(200)
  f.changeState('suspended')
  f.advance(4500)
  assert.equal(f.seen.length,1)
  f.changeState('running')
  f.advance(490)
  assert.equal(f.seen.length,1)
  f.advance(12)
  assert.deepEqual(f.seen.map(x=>x.index),[0,1])
  assert.equal(f.seen[1].url,f.urls[1])
  assert(f.seen[1].time>=.76&&f.seen[1].time<.765)
  f.advance(700)
  assert.deepEqual(f.seen.map(x=>x.index),[0,1,0])
  assert.equal(f.workers.length,1)
  assert.equal(f.stats.underruns,0)
  const late=w.onmessage,lateCues=[...f.listeners]
  f.ctrl.abort()
  await pending
  assert.equal(f.stats.until,0)
  assert.equal(w.terminated,1)
  assert.equal(f.listeners.size,0)
  assert.equal(f.timers.size,0)
  assert.deepEqual(f.nodes.map(n=>[n.stopped,n.disconnected]),[[1,1],[1,1],[1,1]])
  late({data:{l:new Float32Array(500),r:new Float32Array(500),changes:[{index:1,offset:0}]}})
  for(const cue of lateCues)cue()
  f.advance(10000)
  assert.equal(f.seen.length,3,'aborted track cues are not delivered after the next station starts')
})

test('aborting inside a pending network/decoder setup releases worker and never publishes a track',async t=>{
  const f=fixture(t,'suspended'),pending=f.play(),w=f.workers[0],deliver=w.onmessage
  assert.equal(w.posts.length,1)
  f.ctrl.abort()
  await pending
  deliver({data:{l:new Float32Array(500),r:new Float32Array(500),changes:[{index:0,offset:0}]}})
  f.changeState('running')
  f.advance(100000)
  assert.equal(w.terminated,1)
  assert.equal(w.posts.length,1)
  assert.equal(f.listeners.size,0)
  assert.equal(f.nodes.length,0)
  assert.equal(f.seen.length,0)
})

test('a finite station still rejects a real worker error and cannot keep a stale cue alive',async t=>{
  const f=fixture(t),pending=f.play(),w=f.workers[0]
  w.block([{index:0,offset:0}]);w.block([{index:1,offset:200}])
  w.onmessage({data:null})
  await assert.rejects(pending,/Radio stream interrupted/)
  f.advance(2000)
  assert.equal(f.seen.length,0)
  assert.equal(f.stats.until,0)
  assert.equal(f.listeners.size,0)
  assert.equal(f.timers.size,0)
  assert.equal(w.terminated,1)
})

test('invalid finite archives never open a worker or fall through to the live URL path',async t=>{
  const f=fixture(t)
  for(const urls of [[],[''],new Array(1),[null],['https://example.test/a.mp3',undefined]])
    await assert.rejects(playMp3(urls,f.context,{},f.ctrl.signal,()=>{},f.stats),/Radio playlist unavailable/)
  assert.equal(f.workers.length,0)
})
