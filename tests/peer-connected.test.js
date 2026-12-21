import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {Peer} from '../src/peer.js'
import {QuickLink} from '../src/quick-link.js'
import {LanLink} from '../src/lan.js'

function dataChannel(readyState='connecting',label='highway-v1'){
  return {label,readyState,bufferedAmount:0,close(){
    this.readyState='closed'
    this.onclose?.()
  }}
}

test('Hotspot QR reports only the current admitted, open data channel',()=>{
  const peer=new Peer({onOpen:()=>assert.equal(peer.connected,true)})
  assert.equal(peer.connected,false)
  const pc=peer.pc={close(){}}
  const foreign=dataChannel('open'),wrong=dataChannel('open','unrelated')
  peer.attach({},foreign)
  peer.attach(pc,wrong)
  assert.equal(foreign.readyState,'closed')
  assert.equal(wrong.readyState,'closed')
  assert.equal(peer.connected,false)

  const channel=dataChannel(),premature=dataChannel('open')
  peer.attach(pc,channel)
  peer.attach(pc,premature)
  assert.equal(premature.readyState,'closed')
  assert.equal(peer.connected,false)
  channel.readyState='open'
  channel.onopen()
  assert.equal(peer.connected,true)
  channel.readyState='closing'
  assert.equal(peer.connected,false)
  peer.close()
  assert.equal(peer.connected,false)
})

test('Hotspot QR reports closed before notifying and ignores old native events after replacement',()=>{
  let failures=0,opens=0
  const peer=new Peer({onOpen:()=>opens++,onClose:()=>{
    assert.equal(peer.connected,false)
    failures++
  }})
  const channel=dataChannel('open')
  peer.attach(peer.pc={close(){}},channel)
  channel.onopen()
  assert.equal(peer.connected,true)
  channel.onerror()
  assert.equal(peer.connected,false)
  assert.equal(failures,1)
  peer.attach(peer.pc={close(){}},dataChannel())
  channel.onopen()
  channel.onclose()
  channel.onerror()
  assert.equal(peer.connected,false)
  assert.equal(opens,1)
  assert.equal(failures,1)
  peer.close()
})

function localLink(){
  const link=new EventEmitter()
  link.peer='fixture'
  link.open=false
  link.send=()=>{}
  link.close=()=>{
    if(!link.open)return
    link.open=false
    link.emit('close')
  }
  return link
}

test('short-code adapter signals connected on open and clears it on a channel error',t=>{
  let failures=0,opens=0
  const link=new QuickLink({onOpen:()=>opens++,onClose:()=>failures++})
  link.peer={disconnect(){},destroy(){}}
  const channel=localLink()
  t.after(()=>link.close())
  link.attach(channel)
  assert.equal(!!link.connected,false)
  channel.open=true
  channel.emit('open')
  assert.equal(link.connected,true)
  assert.equal(opens,1)
  channel.emit('error',new Error('fixture'))
  assert.equal(link.connected,false)
  assert.equal(failures,1)
})

test('LAN adapter signals connected only after admission even if its native channel is open',t=>{
  let failures=0,opens=0
  const link=new LanLink({onOpen:()=>opens++,onClose:()=>failures++,request(){},
    preview:()=>({driver:{nick:'Host'}})})
  link.host=true
  link.peer={disconnect(){},destroy(){}}
  const channel=localLink()
  t.after(()=>link.close())
  link.watch(channel)
  channel.open=true
  channel.emit('open')
  channel.emit('data',JSON.stringify({type:'knock',data:{nick:'Guest'}}))
  assert.equal(!!link.connected,false)
  assert.equal(opens,0)
  link.accept()
  assert.equal(link.connected,true)
  assert.equal(opens,1)
  channel.close()
  assert.equal(link.connected,false)
  assert.equal(failures,1)
})
