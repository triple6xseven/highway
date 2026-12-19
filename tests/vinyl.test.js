import test from 'node:test'
import assert from 'node:assert/strict'
import {liveries,collections,cleanLayer,words} from '../src/vinyl.js'
import {PrintCache,printWire,fromWire,maxPrintBytes} from '../src/vinyl-book.js'
import {PrintLink} from '../src/vinyl-wire.js'

test('all looks round-trip as data, unsafe labels and oversized or incomplete prints do not',()=>{
  assert.equal(liveries.length,6*collections.length)
  assert.equal(new Set(liveries.map(look=>look.name)).size,liveries.length)
  for(const look of liveries)assert.equal(fromWire(printWire(look.layers)),true)
  const type=[16,0,500,500,15,0,0,'NIGHT ★']
  assert.ok(cleanLayer(type))
  assert.equal(words('\u{1f319}\u202e★\u0001\ud800'),'\u{1f319}★')
  assert.ok(!fromWire(JSON.stringify([[...type.slice(0,7),'a\u202eb']])))
  assert.ok(!fromWire(JSON.stringify([[0,0,1001,500,15,0,0]])))
  assert.ok(!fromWire('A'.repeat(maxPrintBytes+1)))
  const data=btoa('\xff\x00\x00'.repeat(64))
  assert.ok(fromWire('2'+data))
  assert.ok(!fromWire('2'+data.slice(4)))
})

test('only the current sender and expected slice can complete a design',t=>{
  const id='aa55aa55aa55aa55',cache=new PrintCache(),out=[]
  const link=new PrintLink((seat,packet)=>out.push({seat,...packet}),cache)
  t.after(()=>link.clear())
  const data=printWire(Array.from({length:9},()=>liveries[0].layers).flat())
  const sender=new PrintLink((_,packet)=>out.push(packet),new PrintCache())
  sender.local({ink:id,variant:1})
  sender.self.raw=data
  link.driver(2,{ink:id},0)
  const pull=now=>{
    clearTimeout(link.timer)
    link.tick()
    const req=out.shift()
    assert.equal(req.seat,0)
    sender.receive(req,1,true,now)
    return out.shift()
  }
  const first=pull(100)
  assert.ok(first.data.length<data.length)
  link.receive(first,2,false)
  assert.equal(link.pulls.get(id).text,'')
  link.receive(first,0,false)
  link.receive(first,0,false)
  assert.equal(link.pulls.get(id).text,first.data)
  const last=pull(200)
  link.receive({...last,size:last.size+1},0,false)
  assert.equal(cache.records.size,0)
  link.receive(last,0,false)
  assert.equal(cache.records.get(id),data)
  assert.equal(link.pulls.size,0)
})
