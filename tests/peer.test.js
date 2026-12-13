import test from 'node:test'
import assert from 'node:assert/strict'
import {packSignal,unpackSignal,Peer} from '../src/peer.js'

const key='0011223344556677'
const candidate='candidate:1 1 udp 2122260223 de78f1c1-8c8a-48ba-8e98-1efec1d6528d.local 59551 typ host generation 0'
const ip6='candidate:22 1 UDP 2122252543 2001:db8::6 59221 typ host'
const reflexive='candidate:33 1 udp 1677729535 192.0.2.3 34568 typ srflx raddr 0.0.0.0 rport 0'
const tcp='candidate:44 1 tcp 1518280447 192.0.2.1 9 typ host tcptype active generation 0'
const fingerprint=Array.from({length:32},(_,i)=>(i*7).toString(16).toUpperCase().padStart(2,'0')).join(':')

function description(type='offer',candidates=[candidate]){
  return {type,sdp:[
    'v=0','o=- 1234 2 IN IP4 127.0.0.1','s=-','t=0 0','a=group:BUNDLE 0',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel','c=IN IP4 0.0.0.0',
    ...candidates.map(c=>'a='+c),
    'a=ice-ufrag:a/+3','a=ice-pwd:ZZZ55z4Z1Wrr/e+7dsABCD',
    'a=fingerprint:sha-256 '+fingerprint,'a=setup:'+(type==='offer'?'actpass':'active'),
    'a=mid:0','a=sctp-port:5000','a=max-message-size:262144',''
  ].join('\r\n')}
}

test('QR transport preserves DTLS, ICE and SCTP fields in both directions',()=>{
  for(const type of ['offer','answer']){
    const code=packSignal(description(type),key)
    assert.ok(code.length<200)
    assert.doesNotMatch(code,/[\s+/]/)
    const result=unpackSignal(code,type,key)
    assert.equal(result.key,key)
    assert.equal(result.description.type,type)
    assert.match(result.description.sdp,/^m=application 9 UDP\/DTLS\/SCTP webrtc-datachannel$/m)
    for(const line of description(type).sdp.split('\r\n')){
      if(line.startsWith('a=') && !line.startsWith('a=candidate:'))assert.ok(result.description.sdp.includes(line+'\r\n'),line)
    }
  }
})

test('late candidates survive, duplicate host candidates collapse and TCP stays last',()=>{
  const code=packSignal(description('offer',[tcp,candidate]),key,[candidate,ip6,reflexive,ip6])
  const {description:{sdp}}=unpackSignal(code,'offer')
  const candidates=sdp.split('\r\n').filter(l=>l.startsWith('a=candidate:'))
  assert.equal(candidates.length,4)
  assert.match(candidates[0],/\.local 59551 typ host/)
  assert.match(candidates[1],/2001:db8::6 59221 typ host/)
  assert.match(candidates[2],/192\.0\.2\.3 34568 typ srflx/)
  assert.match(candidates[3],/ tcp .* 9 typ host tcptype active/)
  assert.throws(()=>packSignal(description('offer',[]),key),/No network address/)
})

test('invalid codes, mixed rooms and arbitrary SDP cannot reach the peer connection',()=>{
  const offer=packSignal(description(),key)
  const answer=packSignal(description('answer'),key)
  assert.throws(()=>unpackSignal(offer,'answer'),/reply code/)
  assert.throws(()=>unpackSignal(answer,'offer'),/room code/)
  assert.throws(()=>unpackSignal(answer,'answer','0123456789abcdef'),/different room/)
  for(const code of [null,{},'https://example.org','HW1O.',offer.repeat(10),offer+'\r\nm=video',
    offer.replace('59551','65536'),offer.replace('59551','0'),offer.replace('.local','.example.org'),
    offer.replace('actpass','active'),offer.replace('~0~','~1\r\na=video~'),offer.replace('~5000~','~-1~')]){
    assert.throws(()=>unpackSignal(code,'offer'))
  }
})

test('pasting wrapped, doubled and markdown-escaped separators preserves the session',()=>{
  for(const kind of ['offer','answer']){
    const code=packSignal(description(kind,[candidate,reflexive]),key)
    const copy=code.replaceAll('~','~~').replace('~~s,u','\\~s,u').replace('.local','.\nlocal')
    assert.deepEqual(unpackSignal(' '+copy+'\u200B',kind,key),unpackSignal(code,kind,key))
    assert.throws(()=>unpackSignal(copy.replace('~~5000~~','~~66000~~'),kind,key))
  }
})

test('channel handles bounded messages and cleans up once on disconnect',()=>{
  const received=[],closed=[],sent=[]
  const peer=new Peer({onMessage:obj=>received.push(obj),onClose:e=>closed.push(e)})
  const pc=peer.pc={close(){}}
  const channel={label:'highway-v1',readyState:'open',bufferedAmount:0,send:s=>sent.push(s),close(){}}
  assert.equal(peer.send({}),false)
  peer.attach(pc,channel)
  assert.equal(peer.send({name:'Драйвер'}),true)
  channel.onmessage({data:sent[0]})
  assert.deepEqual(received,[{name:'Драйвер'}])
  assert.equal(peer.send({text:'x'.repeat(9000)}),false)
  channel.bufferedAmount=100000
  assert.equal(peer.send({}),false)
  channel.onmessage({data:'{'})
  channel.onclose()
  assert.equal(closed.length,1)
  assert.equal(peer.send({}),false)
})
