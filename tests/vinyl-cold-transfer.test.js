import test from 'node:test'
import assert from 'node:assert/strict'
import {PrintCache,fromWire,prints,readDesign,readDesignRevision,localPrint,saveDesign,printWire} from '../src/vinyl-book.js'
import {PrintLink} from '../src/vinyl-wire.js'

const master=Array.from({length:121},(_,i)=>[0,0,i,500,15,0,0x331122])
const sheet=(calls,rgba=0xee)=>({width:512,height:512,getContext(){return {
  getImageData(){calls.reads++;return {data:new Uint8ClampedArray(512*512*4).fill(rgba)}}
}}})

function localStore(t,quota=false){
  const saved=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),map=new Map()
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    setItem(k,v){
      if(quota===true&&k.includes('.transfer.')||typeof quota==='function'&&quota(k,v,map))
        throw new DOMException('test quota','QuotaExceededError')
      map.set(k,v)
    },
    getItem:k=>map.get(k)??null,removeItem:k=>map.delete(k)}})
  t.after(()=>{if(saved)Object.defineProperty(globalThis,'localStorage',saved);else delete globalThis.localStorage})
  return map
}
test('a fresh multiplayer sender serves the complete saved raster without painting or reading a canvas',t=>{
  const store=localStore(t),io={reads:0},variant=2,id=saveDesign(variant,master,sheet(io))
  t.after(()=>prints.records.delete(id))
  const before=prints.records.get(id)
  assert.ok(fromWire(before))
  assert.equal(io.reads,1)
  assert.equal(store.get('highway.vinyl.transfer.v1.0'),'2:'+id+'|'+before)
  prints.records.delete(id)
  const bytes=[]
  const sender=new PrintLink((seat,frame)=>{assert.equal(seat,3);bytes.push(frame)},new PrintCache())
  sender.local({variant,ink:id})
  for(let at=0;at<before.length;at+=2304)sender.receive({id,at},3,true,100+at)
  assert.equal(bytes.map(b=>b.data).join(''),before)
  assert.deepEqual(bytes.map(b=>b.at),bytes.map((_,i)=>2304*i))
  assert.deepEqual(readDesign(variant,id),master)
  assert.equal(readDesignRevision(variant,'aa55aa55aa55aa55'),null)
  assert.equal(localPrint(readDesignRevision(variant,id),sheet(io)),before)
  assert.equal(io.reads,1)
  saveDesign(variant,[])
  assert.equal(readDesignRevision(variant,id),null)
})
test('unpacked legacy, corrupt optional raster and quota-limited revisions rebuild from the editable master',t=>{
  const store=localStore(t,true),io={reads:0},variant=3,id=saveDesign(variant,master,sheet(io))
  t.after(()=>prints.records.delete(id))
  const expected=prints.records.get(id)
  const key='highway.vinyl.v1.3',revision=JSON.parse(store.get(key))
  assert.equal(revision.wire,undefined)
  assert.deepEqual(readDesign(variant,id),master)
  assert.equal(localPrint(readDesignRevision(variant,id),sheet(io)),expected)
  store.set('highway.vinyl.transfer.v1.1','3:'+id+'|2bad raster')
  assert.equal(localPrint(readDesignRevision(variant,id),sheet(io)),expected)
  assert.equal(io.reads,3)
  const small=master.slice(0,4),next=saveDesign(variant,small,sheet(io))
  t.after(()=>prints.records.delete(next))
  assert.equal(JSON.parse(store.get(key)).wire,undefined)
  assert.equal(localPrint(readDesignRevision(variant,next)),printWire(small))
  assert.equal(readDesignRevision(variant,id),null)
})
test('many garage revisions cannot exhaust storage with optional art; conflicting cached seats keep their own masters',t=>{
  const store=localStore(t),io={reads:0},rows=[]
  for(let variant=0;variant<8;variant++){
    const id=saveDesign(variant,master,sheet(io,0x33+variant*0x11))
    rows.push({variant,id,expected:prints.records.get(id)})
  }
  t.after(()=>rows.forEach(({id})=>prints.records.delete(id)))
  const slots=[...store].filter(([k])=>k.includes('.transfer.'))
  assert.equal(slots.length,2)
  assert(slots.every(([k,v])=>k.length+v.length<=65584))
  for(const {variant,id,expected} of rows){
    const before=io.reads
    assert.deepEqual(readDesign(variant,id),master)
    assert.equal(localPrint(readDesignRevision(variant,id),sheet(io,0x33+variant*0x11)),expected)
    assert.equal(io.reads-before,variant<6?1:0)
  }
})
test('on a master quota error derived slots are evicted before retrying; edits never depend on that cache',t=>{
  const store=localStore(t,(key,_,map)=>key==='highway.vinyl.v1.2'&&[...map.keys()].some(k=>k.includes('.transfer.')))
  const io={reads:0}
  const a=saveDesign(0,master,sheet(io)),b=saveDesign(1,master,sheet(io))
  const c=saveDesign(2,master,sheet(io))
  t.after(()=>[a,b,c].forEach(id=>prints.records.delete(id)))
  for(const [i,id] of [a,b,c].entries())assert.deepEqual(readDesign(i,id),master)
  assert.equal(store.has('highway.vinyl.transfer.v1.1'),false)
  assert(store.get('highway.vinyl.transfer.v1.0').startsWith('2:'+c+'|'))
})
