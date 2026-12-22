import test from 'node:test'
import assert from 'node:assert/strict'
import {PrintLink} from '../src/vinyl-wire.js'
import {PrintCache} from '../src/vinyl-book.js'
const ink='aa55aa55aa55aa55',other='aaaa5555aaaa5555'
function clock(t){
  let at=1000,uid=0,fired=0
  const queue=new Map()
  t.mock.method(globalThis,'setTimeout',(fn,delay)=>{const id=++uid;queue.set(id,{fn,at:at+delay});return id})
  t.mock.method(globalThis,'clearTimeout',id=>queue.delete(id))
  t.mock.method(performance,'now',()=>at)
  return {queue,get time(){return at},get fired(){return fired},advance(delta){
    const end=at+delta
    for(let i=0;queue.size;i++){
      assert(i<2000,'clock did not settle')
      const [id,job]=[...queue].sort((a,b)=>a[1].at-b[1].at)[0]
      if(job.at>end)break
      queue.delete(id);at=job.at;fired++;job.fn()
    }
    at=end
  }}
}
test('missing online artwork preserves the 12 capped retry slots without empty 85ms polling',t=>{
  const c=clock(t),sent=[],link=new PrintLink((seat,packet)=>sent.push([c.time,seat,packet.at]),new PrintCache())
  link.driver(1,{ink})
  c.advance(20000)
  assert.deepEqual(sent,Array.from({length:12},(_,i)=>[1085+765*i,1,0]))
  assert.equal(link.pulls.size,0)
  assert.equal(c.fired,13)
})
test('new seat or received slice wakes the next existing send slot, not the distant retry',t=>{
  const c=clock(t),sent=[],link=new PrintLink((seat,packet)=>sent.push([c.time,seat,packet.at]),new PrintCache())
  link.driver(1,{ink})
  c.advance(104)
  link.driver(2,{ink:other})
  c.advance(68)
  link.receive({id:ink,at:0,size:2305,data:'a'.repeat(2304)},1,false)
  c.advance(84)
  assert.deepEqual(sent,[[1085,1,0],[1170,2,0],[1255,1,2304]])
  link.driver(1,null);link.driver(2,null)
  assert.equal(c.queue.size,0)
})
test('park cancels even delivered callbacks, retains a partial film and resumes once; clear is terminal for the old room',t=>{
  const c=clock(t),sent=[],link=new PrintLink((seat,packet)=>sent.push([c.time,seat,packet.at]),new PrintCache())
  link.driver(1,{ink})
  c.advance(100)
  link.receive({id:ink,at:0,size:2305,data:'a'.repeat(2304)},1,false)
  const old=[...c.queue.values()].map(item=>item.fn)
  link.park(true);link.park(true)
  c.advance(10000);old.forEach(fn=>fn())
  assert.equal(c.queue.size,0);assert.equal(sent.length,1)
  link.park(false);link.park(false)
  const next=[...c.queue.values()].map(item=>item.fn)
  assert.equal(next.length,1)
  old.forEach(fn=>fn())
  c.advance(85)
  assert.deepEqual(sent,[[1085,1,0],[11185,1,2304]])
  const departed=[...c.queue.values()].map(item=>item.fn)
  link.clear()
  link.driver(3,{ink:other})
  departed.forEach(fn=>fn());next.forEach(fn=>fn())
  assert.equal(sent.length,2)
  c.advance(85)
  assert.deepEqual(sent.at(-1),[11270,3,0])
})
