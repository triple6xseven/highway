import test from 'node:test'
import assert from 'node:assert/strict'
import {playMp3} from '../src/radio-mp3.js'

function fixture(t,{failPost=false,failStart=0,failStop=0,state='running'}={}){
  const workers=[],nodes=[],listeners=new Set()
  let allocated=0
  class Worker{
    posts=[]
    terminated=0
    constructor(){workers.push(this)}
    postMessage(data,transfer=[]){
      if(failPost)throw Error('worker has gone away')
      this.posts.push(structuredClone(data,{transfer}))
    }
    terminate(){this.terminated++}
    block(n=48){
      this.onmessage?.({data:{l:new Float32Array(n).fill(.25),r:new Float32Array(n).fill(.25)}})
    }
  }
  for(const [key,value] of [['Worker',Worker],['document',{baseURI:'https://example.test/highway/'}]]){
    const previous=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>previous?Object.defineProperty(globalThis,key,previous):Reflect.deleteProperty(globalThis,key))
  }
  const context={
    sampleRate:100,currentTime:0,state,
    addEventListener(type,fn){assert.equal(type,'statechange');listeners.add(fn)},
    removeEventListener(type,fn){assert.equal(type,'statechange');listeners.delete(fn)},
    createBuffer(_channels,length){
      allocated++
      const samples=[new Float32Array(length),new Float32Array(length)]
      return {length,copyToChannel(data,ch){samples[ch].set(data)},getChannelData(ch){return samples[ch]}}
    },
    createBufferSource(){
      const number=nodes.length+1
      const node={stopped:0,disconnected:0,connect(){},
        start(time){if(number===failStart)throw Error('context interrupted');this.time=time},
        stop(){this.stopped++;if(number===failStop||this.time===undefined)throw Error('node was not started')},
        disconnect(){this.disconnected++}}
      nodes.push(node);return node
    }
  }
  const ctrl=new AbortController(),stats={until:0,underruns:0}
  let playing=0
  const play=()=>playMp3('https://example.test/radio',context,{},ctrl.signal,()=>playing++,stats)
  return {workers,context,nodes,listeners,ctrl,stats,play,playing:()=>playing,allocated:()=>allocated}
}

test('decoder pulls recycle both channels without changing already scheduled samples',async t=>{
  const f=fixture(t),pending=f.play(),worker=f.workers[0]
  // 48 frames at 100 Hz primes after two blocks. Emulate both sides of
  // a transfer so a detached buffer cannot pass this test by aliasing.
  let pair={l:new Float32Array(48),r:new Float32Array(48)}
  for(let n=1;n<=3;n++){
    pair.l.fill(n);pair.r.fill(-n)
    const received=structuredClone(pair,{transfer:[pair.l.buffer,pair.r.buffer]})
    worker.onmessage({data:received})
    assert.equal(received.l.byteLength,0)
    assert.equal(received.r.byteLength,0)
    pair=worker.posts.at(-1)
  }
  pair.l.fill(99);pair.r.fill(99)
  assert.deepEqual(f.nodes.map(n=>[n.time,n.buffer.getChannelData(0)[7],n.buffer.getChannelData(1)[7]]),
    [[.06,1,-1],[.54,2,-2],[1.02,3,-3]])
  assert.equal(f.stats.underruns,0)
  assert.equal(f.stats.until,1.5)
  f.ctrl.abort()
  await pending
})

test('if a later source cannot start, every previous and partial source is disposed and the promise rejects',async t=>{
  const f=fixture(t,{failStart:2,failStop:1}),pending=f.play()
  const check=assert.rejects(pending,/Radio stream interrupted/)
  f.workers[0].block()
  f.workers[0].block()
  await check
  assert.deepEqual(f.nodes.map(n=>[n.stopped,n.disconnected]),[[1,1],[1,1]])
  assert.equal(f.stats.until,0)
  assert.equal(f.workers[0].terminated,1)
  assert.equal(f.workers[0].onmessage,null)
  f.ctrl.abort()
  assert.equal(f.workers[0].terminated,1)
})

test('worker startup failure terminates the worker and settles only once',async t=>{
  const f=fixture(t,{failPost:true})
  await assert.rejects(f.play(),/Radio stream interrupted/)
  assert.equal(f.workers[0].terminated,1)
  assert.equal(f.workers[0].onerror,null)
  assert.equal(f.nodes.length,0)
  f.ctrl.abort()
  assert.equal(f.workers[0].terminated,1)
})

test('aborting primed playback while suspended removes its wakeup and all scheduled audio',async t=>{
  const f=fixture(t,{state:'suspended'}),done=f.play(),worker=f.workers[0]
  worker.block()
  worker.block()
  assert.equal(f.playing(),1)
  assert.equal(f.listeners.size,1)
  const [wake]=f.listeners
  const before=worker.posts.length
  f.ctrl.abort()
  await done
  assert.equal(f.listeners.size,0)
  f.context.state='running'
  wake()
  assert.equal(worker.posts.length,before)
  assert.deepEqual(f.nodes.map(n=>[n.stopped,n.disconnected]),[[1,1],[1,1]])
  assert.equal(worker.terminated,1)
  assert.equal(f.stats.until,0)
})

test('a sustained station reuses ended PCM, never queued or priming buffers',async t=>{
  const f=fixture(t),pending=f.play(),worker=f.workers[0]
  let ended=0
  for(let block=0;block<5000;block++){
    // Deliver exactly one block per pull, keeping real samples that have
    // not yet played in the queue. An ended callback can run well after
    // hardware finished with its block; timestamps alone are not ownership.
    if(block>2){
      f.context.currentTime=(block-2)*.48+.07
      const old=f.nodes[ended++]
      old.onended()
      assert.equal(old.disconnected,1)
    }
    const l=new Float32Array(48).fill(block+1),r=new Float32Array(48).fill(-block-1)
    worker.onmessage({data:{l,r}})
    for(let i=ended;i<f.nodes.length;i++){
      const b=f.nodes[i].buffer
      assert.equal(b.getChannelData(0)[7],i+1)
      assert.equal(b.getChannelData(1)[7],-i-1)
    }
  }
  assert.equal(f.stats.underruns,0)
  assert.equal(f.allocated(),3)
  f.ctrl.abort();await pending
  assert.equal(f.nodes.filter(n=>!n.disconnected).length,0)
})

test('re-prime after a delayed ended event never reuses a still-owned buffer',async t=>{
  const f=fixture(t),done=f.play(),worker=f.workers[0]
  worker.block();worker.block()
  const [a,b]=f.nodes
  f.context.currentTime+=4
  // Starvation makes a new 1.5s pre-roll. Only one old buffer has
  // delivered ended; another is still owned despite the advanced clock.
  a.onended()
  for(let i=0;i<4;i++)worker.block()
  assert.equal(f.stats.underruns,1)
  assert.equal(f.nodes.length,6)
  assert.equal(new Set(f.nodes.slice(1).map(n=>n.buffer)).size,5)
  assert.equal(f.nodes[2].buffer,a.buffer)
  assert.notEqual(f.nodes[2].buffer,b.buffer)
  f.ctrl.abort();await done
})
