import test from 'node:test'
import assert from 'node:assert/strict'
import {printWire} from '../src/vinyl-book.js'

// The alternating pixel colours force all three encoder sizes while keeping
// the test independent of a device's native canvas budget and GC timing.
function fixture(t,fail=''){
  const canvases=[]
  function canvas(){
    const c={width:512,height:512,getContext(){return {
      clearRect(){if(fail==='paint')throw Error('paint')},drawImage(src){assert(src.width>0);if(fail==='draw')throw Error('draw')},
      getImageData(){
        if(fail==='read'&&c.width===256)throw Error('read')
        const data=new Uint8ClampedArray(c.width*c.height*4)
        for(let i=0;i<data.length;i+=4){data[i]=i&4?240:32;data[i+3]=255}
        return {data}
      }
    }}}
    return c
  }
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement(){
    const c=canvas();canvases.push(c);return c
  }}})
  t.after(()=>old?Object.defineProperty(globalThis,'document',old):delete globalThis.document)
  return {canvases,canvas}
}
const layers=Array(97).fill([0,0,500,500,10,0,0xffffff])
for(const fail of ['', 'read', 'draw'])test('temporary raster stores release; borrowed editor stays intact: '+(fail||'success'),t=>{
  const {canvases,canvas}=fixture(t,fail),borrowed=canvas()
  if(fail)assert.throws(()=>printWire(layers,borrowed),new RegExp(fail))
  else assert.match(printWire(layers,borrowed),/^2/)
  assert(canvases.length>0)
  assert(canvases.every(c=>c.width===0&&c.height===0))
  assert.equal(borrowed.width,512);assert.equal(borrowed.height,512)
})
test('an encoder-owned original is released even when painting fails',t=>{
  const {canvases}=fixture(t,'paint')
  assert.throws(()=>printWire(layers),/paint/)
  assert.equal(canvases.length,1);assert.equal(canvases[0].width,0);assert.equal(canvases[0].height,0)
})
