import test from 'node:test'
import assert from 'node:assert/strict'
import {Pacer} from '../src/graphics.js'

function replay(cycle,{guard='saver',jitter=0,frames=1920}={}){
  const pacer=new Pacer(),times=[]
  let now=1000
  for(let i=0;i<frames;i++){
    now+=cycle[i%cycle.length]*1000/60
    const at=now+Math.sin(i*.72)*jitter
    if(pacer.due(at,30,guard)&&i>=320)times.push(at)
  }
  const gaps=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
  return {hz:(times.length-1)*1000/(times.at(-1)-times[0]),p95:gaps[Math.ceil(.95*gaps.length)-1],
    max:gaps.at(-1)}
}

test('phone Saver fills omitted draws on sustained uneven arrivals without raising its 30 Hz ceiling',()=>{
  // Synthetic 60 Hz refresh slots, not a reconstruction of an iPhone log.
  // The explicitly locked 30 Hz control continues to use its original deadline.
  for(const [cycle,min,original] of [[[1,2,1,3],25,17.2],[[1,1,1,3],29.8,20.1],
    [[1,3,3,1,2,2,1,2],27.8,20.1]]){
    const fixed=replay(cycle,{guard:false})
    assert(fixed.hz<original)
    for(const jitter of [0,1.3,2.1]){
      const saver=replay(cycle,{jitter})
      assert(saver.hz>=min&&saver.hz<30.1)
      assert(saver.max<=67+2*jitter)
      if(cycle.length===8)assert(saver.p95<=50.01+2*jitter)
    }
  }
})

test('Saver discards unused slots across pauses and switches and does not burst on regular glass',()=>{
  const p=new Pacer()
  let now=1000
  for(let i=0;i<200;i++)p.due(now+=[1,3,3,1,2,2,1,2][i%8]*1000/60,30,'saver')
  const resumed=guard=>{
    assert(p.due(now+=800,30,guard))
    assert(!p.due(now,30,guard),'a duplicate callback cannot present the same timestamp twice')
    let draws=0
    for(let i=0;i<1200;i++)draws+=Number(p.due(now+=1000/120,30,guard))
    assert(draws>=299&&draws<=301,'no accumulated 30 Hz debt after resume or setting change')
  }
  for(const guard of ['saver',false,'wide','saver'])resumed(guard)
  for(const hz of [32,34,40,48,59.94,60,90,120]){
    const s=replay([60/hz],{frames:2000})
    assert(Math.abs(s.hz-30)<.12)
  }
})
