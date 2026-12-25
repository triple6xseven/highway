// Independent 1D footprint proof. X and Y are separable for all five
// bilinear taps, so Cartesian products cover impulses anywhere in 2D.
import test from 'node:test'
import assert from 'node:assert/strict'
import {makeLens} from '../src/lens.js'

test('a dark two-texel block cannot hide an adjacent bright impulse, even at the last partial tile',()=>{
  for(const size of [...Array.from({length:110},(_,i)=>64+i),261,279,603,1200,1393,1920,3014,4093]){
    const b=Math.ceil(size/5),limit=i=>Math.max(0,Math.min(b-1,i))
    for(let i=0;i<size;i++){
      const uv=(i+.5)/size,block=Math.floor(uv*b/2)
      const seen=new Set()
      for(let j=0;j<3;j++){
        const pairCenter=2*block-1+2*j
        seen.add(limit(pairCenter-1));seen.add(limit(pairCenter))
      }
      for(const offset of [-6,0,6]){
        const left=Math.floor((uv+offset/size)*b-.5)
        for(const tap of [left,left+1])assert(seen.has(limit(tap)),JSON.stringify({size,i,block,tap}))
      }
    }
  }
})

test('fixed native surface, requested AA and bright extraction survive classification; non-bloom tiers incur no pass',()=>{
  let target=null,pass=[]
  const renderer={getContext:()=>({invalidateFramebuffer(){}}),capabilities:{maxSamples:4},
    info:{reset(){}},setRenderTarget(value){target=value},render(){pass.push(target)}}
  const lens=makeLens(renderer)
  for(const [w,h,quality,aa,samples,count] of [[3014,1393,'ultra','fxaa',0,4],
    [1920,1080,'high','auto',4,4],[33,27,'high','none',0,3],
    [3014,1393,'auto','fxaa',0,2],[1024,512,'eco','none',0,2]]){
    pass=[];lens.resize(w,h,quality,aa);lens.draw(null,null)
    assert.equal(pass.length,count)
    assert.deepEqual([pass[0].width,pass[0].height,pass[0].samples],[w,h,samples])
    assert.equal(pass.at(-1),null)
    if(count>=3)assert.deepEqual([pass[1].width,pass[1].height],[Math.ceil(w/5),Math.ceil(h/5)])
    if(count===4)assert.deepEqual([pass[2].width,pass[2].height],[Math.ceil(w/10),Math.ceil(h/10)])
  }
  lens.shrink();lens.releaseGPU()
})
