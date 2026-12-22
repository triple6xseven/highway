import vm from 'node:vm'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'

const worker=readFileSync(new URL('../src/radio-worker.js',import.meta.url),'utf8')

// Exercise the real frame/phase/pull loop with a deterministic decoder. The
// first packet is a header without PCM; later packets cross input refill,
// output-block and mono/stereo boundaries. Do not retain transferred outputs.
test('resident MP3 frames need no asynchronous turn or new full-frame channel views',async()=>{
  let subviews=0,waits=0,reads=0,refills=0,frames=0,channels,total=0
  let nextSample=0,pool,reply
  class Float extends Float32Array {
    subarray(a,b){subviews++;return super.subarray(a,b)}
  }
  const memory=new WebAssembly.Memory({initial:1})
  const pcm=new Float32Array(memory.buffer,32768,2304)
  const mp3={memory,input:()=>0,output:()=>32768,rate:()=>44100,
    channels:()=>channels,samples:()=>total,
    decode(){
      total=frames===0?0:frames%3===0?576:1152
      channels=frames%5===0?1:2
      frames++
      for(let j=0;j<total;j++,nextSample++){
        const a=nextSample%4093,b=channels===2?-(nextSample%991):a
        pcm[j*channels]=a
        pcm[j*channels+channels-1]=b
      }
      return 311
    }}
  const c=vm.createContext({Float32Array:Float,
    WebAssembly:{instantiate:async()=>({instance:{exports:mp3}})},
    fetch:async url=>url==='wasm'?{arrayBuffer:async()=>new ArrayBuffer(0)}:
      {ok:true,body:{getReader:()=>({read:async()=>(reads++,{done:false,value:new Uint8Array(32768)})})}},
    self:{postMessage:v=>{reply=v}},asyncFrame:()=>{waits++},onRefill:()=>{refills++}})
  vm.runInContext(worker+`
    const fill=refill;refill=()=>{onRefill();return fill()}
    const unpack=nextFrame
    nextFrame=()=>{const result=unpack();if(result)asyncFrame();return result}
  `,c)
  const blocks=24
  let n=0,expectedFrame=1,frameEnd=1152
  for(let i=0;i<blocks;i++){
    await c.self.onmessage({data:pool??{url:'local',decoder:'wasm',rate:44100}})
    assert.ok(reply)
    for(let j=0;j<16384;j++,n++){
      const i=n-2
      if(i===frameEnd){expectedFrame++;frameEnd+=expectedFrame%3===0?576:1152}
      const a=i<0?0:i%4093
      assert.equal(reply.l[j],a)
      assert.equal(reply.r[j],(i<0||expectedFrame%5===0)?a:-(i%991))
    }
    pool=reply
  }
  assert.ok(frames>350,'enough full frames were actually decoded')
  assert.ok(reads>1&&waits===refills,`decoder yielded ${waits} times for ${refills} refills`)
  assert.ok(subviews<=4+blocks*4,`${subviews} channel views for ${blocks} blocks`)
})
