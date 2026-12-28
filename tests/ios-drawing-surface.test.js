import test from 'node:test'
import assert from 'node:assert/strict'
import {sizeDrawingSurface,coalesceSurfaceResize} from '../src/ios-drawing-surface.js'

function rotate(from,to,ios=true){
  let [w,h]=from,calls=0
  const requested=[]
  const canvas={get width(){return w},get height(){return h},
    set width(x){w=x;requested.push(w*h)},set height(y){h=y;requested.push(w*h)}}
  // Pinned Three r187 order; the live regression observes the actual setters
  // on the game's WebGL canvas and checks the resulting GL viewport/targets.
  const renderer={setSize(x,y,style){assert.equal(style,false);calls++;canvas.width=x;canvas.height=y}}
  sizeDrawingSurface(renderer,canvas,...to,ios)
  assert.deepEqual([canvas.width,canvas.height],to)
  assert.equal(calls,+!!(from[0]!==w||from[1]!==h))
  return requested
}
test('iOS view changes stay within both endpoints’ pixel envelope and reach the original exact size',()=>{
  const sizes=[[3014,1393],[1393,3015],[2102,1998],[2999,1400],[956,446],[1,1]]
  for(const a of sizes)for(const b of sizes){
    const steps=rotate(a,b)
    if(a===b)assert.deepEqual(steps,[])
    else assert(Math.max(...steps)<=Math.max(a[0]*a[1],b[0]*b[1]))
  }
  assert.equal(Math.max(...rotate(sizes[1],sizes[3],false)),9041985,'original portrait→landscape transient')
  assert.equal(Math.max(...rotate(sizes[1],sizes[3])),4198600)
})
test('overlapping mobile layout notifications read the latest extent once or cancel when disposed',()=>{
  let id=0,extent='old'
  const queue=new Map(),resized=[]
  const owner=coalesceSurfaceResize(()=>resized.push(extent),f=>{queue.set(id,f);return id++},n=>queue.delete(n))
  for(const next of ['tall','square','wide']){extent=next;owner.request()}
  assert.equal(queue.size,1)
  for(const [key,f] of queue){queue.delete(key);f()}
  assert.deepEqual(resized,['wide'])
  owner.request()
  const late=[...queue.values()][0]
  owner.close();owner.close();owner.request();late()
  assert.equal(queue.size,0)
  assert.deepEqual(resized,['wide'])
})
