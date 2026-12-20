import test from 'node:test'
import assert from 'node:assert/strict'
import {playMp3} from '../src/radio-mp3.js'

function fixture(t,{failPost=false,failStart=0,failStop=0,state='running'}={}){
  const workers=[],nodes=[],listeners=new Set()
  class Worker{
    posts=[]
    terminated=0
    constructor(){workers.push(this)}
    postMessage(data){
      if(failPost)throw Error('worker has gone away')
      this.posts.push(data)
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
  return {workers,context,nodes,listeners,ctrl,stats,play,playing:()=>playing}
}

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
