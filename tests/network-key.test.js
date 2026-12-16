import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { networkKey } from '../src/network-key.js'

// All candidate strings are fixtures. No WebRTC implementation or network
// service is involved in these tests.
const v4 = '57.168.9.27'
const v6 = '2a07:0BCE:0000:0000:1234:0000:0000:0001'
const ice = (address, type = 'srflx') => ({
  candidate:`candidate:1 1 UDP 1686052607 ${address} 53612 typ ${type} raddr 0.0.0.0 rport 0`
})
const unavailable = /short code.*QR/

function replace(t, key, value) {
  const original = Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{configurable:true,value})
  t.after(() => {
    if (original) Object.defineProperty(globalThis,key,original)
    else delete globalThis[key]
  })
}

function fixture(t) {
  const peers = []
  const feed = {events:[], sdp:'', end:'null'}
  class FakePeer {
    constructor(config) {
      this.config = config
      peers.push(this)
    }
    createDataChannel(label) { this.channel = label }
    async createOffer() {
      if (feed.stall) return new Promise(() => {})
      if (feed.fail) throw new Error('Rejected candidate ' + v4)
      return {type:'offer',sdp:''}
    }
    async setLocalDescription() {
      this.localDescription = {sdp:feed.sdp}
      for (const candidate of feed.events) this.onicecandidate({candidate})
      if (feed.end === 'null') this.onicecandidate({candidate:null})
      if (feed.end === 'state') {
        this.iceGatheringState = 'complete'
        this.onicegatheringstatechange()
      }
    }
    close() { this.signalingState = 'closed' }
  }
  replace(t,'RTCPeerConnection',FakePeer)
  t.after(() => {
    for (const pc of peers) {
      assert.deepEqual(pc.config,{iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun.cloudflare.com:3478'}]})
      assert.ok(pc.channel)
      assert.equal(pc.signalingState,'closed')
      assert.equal(pc.onicecandidate,null)
      assert.equal(pc.onicegatheringstatechange,null)
    }
  })
  return {peers,feed,async key(...events) {
    feed.events = events
    return networkKey()
  }}
}

test('one opaque SHA-256 token per public IPv4 regardless of event order and local addresses', async t => {
  const {key} = fixture(t)
  const expected = createHash('sha256').update('highway:nearby:v1|4/' + v4).digest('hex')
  const events = [ice(v6), ice('10.0.0.2','host'), ice('31.57.5.14','host'), ice(v4)]
  assert.equal(await key(...events),expected)
  assert.equal(await key(...events.reverse()),expected)
  assert.equal(await key({address:v4,type:'srflx'}),expected)
  assert.equal(await key(ice('::ffff:' + v4)),expected)
  assert.notEqual(await key(ice('57.168.9.28')),expected)
})

test('IPv6 representations and temporary device IDs share only their /64', async t => {
  const {key} = fixture(t)
  const expected = await key(ice(v6,'host'))
  assert.match(expected,/^[a-f0-9]{64}$/)
  assert.equal(await key(ice('2a07:bce::cafe:beef')),expected)
  assert.notEqual(await key(ice('2a07:bce:0:1::1')),expected)
})

test('SDP-only candidates and gathering-state completion work alongside trickle events', async t => {
  const {key,feed} = fixture(t)
  const expected = await key(ice(v4))
  feed.end = 'state'
  feed.sdp = 'v=0\r\na=' + ice(v4).candidate + '\r\n'
  assert.equal(await key(ice(v6)),expected)
})

test('no global fallback for private, special, malformed or relay-only candidates', async t => {
  const {key} = fixture(t)
  const invalid = [
    '0.0.0.0','10.0.0.1','100.64.0.8','100.127.255.255','127.0.0.1','169.254.1.1',
    '172.16.0.1','172.31.0.1','192.168.2.3','192.0.2.1','198.18.0.1','198.51.100.1',
    '203.0.113.1','224.1.2.3','255.255.255.255','012.1.2.3','12.3.4.256','12.3.4',
    'device.local','::','::1','::ffff:192.168.0.1','fd14::1','fe80::a','ff02::1',
    '2001:db8::1','2002::1','3fff:7::1','2a01::b::1','2a01:ab','2a01::10%eth0'
  ]
  await assert.rejects(key(...invalid.map(a => ice(a)),ice(v4,'relay'),ice(v6,'prflx'),
    {candidate:ice(v4).candidate.replace('53612','65536')},
    {candidate:ice('phone.local','host').candidate.replace('0.0.0.0',v4)}),unavailable)
  await assert.rejects(key(),unavailable)
})

test('aborting before and during a stalled offer creates no dangling peers', async t => {
  const {feed,peers} = fixture(t)
  const controller = new AbortController()
  feed.stall = true
  const pending = networkKey(controller.signal)
  controller.abort()
  await assert.rejects(pending,{name:'AbortError'})
  await assert.rejects(networkKey(controller.signal),{name:'AbortError'})
  assert.equal(peers.length,1)
})

test('a blocked gathering attempt has a deadline and returns only a usable candidate', async t => {
  const {feed,key} = fixture(t)
  const expected = await key(ice(v6))
  t.mock.timers.enable({apis:['setTimeout']})
  feed.end = 'pending'
  feed.events = [ice(v6)]
  const waiting = networkKey()
  await Promise.resolve()
  t.mock.timers.tick(4000)
  assert.equal(await waiting,expected)
  feed.stall = true
  const blocked = networkKey()
  t.mock.timers.tick(4000)
  await assert.rejects(blocked,unavailable)
})

test('offline and unsupported platforms offer alternatives, platform errors disclose no address', async t => {
  const {feed,peers} = fixture(t)
  feed.fail = true
  await assert.rejects(networkKey(), error => unavailable.test(error.message) && !error.message.includes(v4))
  replace(t,'navigator',{onLine:false})
  await assert.rejects(networkKey(),unavailable)
  assert.equal(peers.length,1)
  navigator.onLine = true
  replace(t,'crypto',undefined)
  await assert.rejects(networkKey(),unavailable)
  assert.equal(peers.length,1)
})
