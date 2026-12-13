import test from 'node:test'
import assert from 'node:assert/strict'
import { installFriends } from '../src/friends.js'
import { rideSession } from '../src/social-ride.js'

function ride(t,host) {
  let clock=0, connected=true
  const friends={mutual:false}
  const out=[],messages=[],duels=[]
  const session=rideSession({
    friends, send(m){if(connected)out.push(m);return connected},
    notify(){},changed(){},now:()=>clock,challenge:length=>duels.push(length),
    message:(text,mine)=>messages.push({text,mine})
  })
  session.show(host)
  t.after(()=>session.reset())
  return {session, friends, out, messages, duels, tick:ms=>clock+=ms, disconnect:()=>connected=false}
}

test('chat requires mutual friendship and rate limits both directions independently', t=>{
  const {session,friends,out,messages,tick}=ride(t,true)
  const receive=text=>session.receive({action:'message',text})
  receive('Hello')
  assert.equal(session.post('Hello'),false)
  friends.mutual=true
  for(const text of [null,7,{},' ','a'.repeat(121),'\0\n']){
    receive(text)
    assert.equal(session.post(text),false)
  }
  assert.deepEqual(messages,[])
  const text='a'.repeat(120)
  receive(text)
  assert(session.post('  A\nB  '))
  assert.equal(session.post('too soon'),false)
  receive('too soon')
  assert.deepEqual(messages,[{text,mine:false},{text:'A B',mine:true}])
  assert.deepEqual(out,[{action:'message',text:'A B'}])
  tick(900)
  receive('again')
  assert(session.post('again'))
  session.hide()
  tick(900)
  assert.equal(session.post('hidden'),false)
  receive('hidden')
  assert.equal(messages.length,4)
})

for (const length of [1000,3000,-1]) {
  for (const hostInvites of [true,false]) {
    test((hostInvites?'host':'guest')+' proposes '+length+' and both must agree before the host prepares the duel', t=>{
      const a=ride(t,hostInvites),b=ride(t,!hostInvites)
      a.session.offer(length)
      a.session.reply(true)
      b.session.receive(a.out[0])
      assert.equal(a.session.pending.incoming,false)
      assert.equal(b.session.pending.incoming,true)
      assert.deepEqual([...a.duels,...b.duels],[])
      a.session.receive({action:'accept',id:a.out[0].id^1})
      assert.deepEqual(a.duels,[])
      b.session.reply(true)
      a.session.receive(b.out[0])
      a.session.receive(b.out[0])
      assert.equal(a.session.pending,null)
      assert.equal(b.session.pending,null)
      assert.deepEqual(a.duels,hostInvites?[length]:[])
      assert.deepEqual(b.duels,hostInvites?[]:[length])
    })
  }
}

test('declines, unsolicited replies, invalid lengths and failed sends never switch modes', t=>{
  const {session,duels,out,tick,disconnect}=ride(t,true)
  for(const length of [null,'1000',-2,0,500,Infinity]){
    session.receive({action:'offer',id:1,length})
    session.offer(length)
  }
  assert.equal(session.pending,null)
  session.receive({action:'accept',id:1})
  session.offer(1000)
  session.receive({action:'decline',id:out[0].id})
  session.receive({action:'accept',id:out[0].id})
  assert.equal(session.pending,null)
  tick(3000)
  session.receive({action:'offer',id:42,length:-1})
  session.receive({action:'accept',id:42})
  assert.equal(session.pending.incoming,true)
  disconnect()
  session.reply(true)
  session.offer(3000)
  assert.equal(session.pending,null)
  assert.deepEqual(duels,[])
})

test('friendship requires a fresh proof from the paired driver on each connection', async t=>{
  const original=globalThis.document
  globalThis.document={getElementById:()=>null}
  t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document})
  const host='a'.repeat(32), guest='b'.repeat(32)
  function profile(driverId,id) {
    const storage={getItem:()=>JSON.stringify({id:driverId,list:[{id,secret:'f'.repeat(32),nick:'Driver'}]})}
    const friends=installFriends({driverId},{storage})
    const sent=[]
    const pair=()=>friends.pair(id,'Driver',m=>{sent.push(m);return true})
    pair()
    return {friends,sent,pair}
  }
  const a=profile(host,guest),b=profile(guest,host)
  assert(!a.friends.mutual && !b.friends.mutual)
  await b.friends.receive(a.sent[0])
  await a.friends.receive(b.sent[0])
  await a.friends.receive(b.sent[1])
  await b.friends.receive(a.sent[1])
  assert(a.friends.mutual && b.friends.mutual)
  a.friends.unpair()
  a.pair()
  await a.friends.receive(b.sent[1])
  assert(!a.friends.mutual)
  await a.friends.receive({...b.sent[1],request:a.sent[2].request})
  assert(!a.friends.mutual)
})
