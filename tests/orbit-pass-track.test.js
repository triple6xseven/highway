import test from 'node:test'
import assert from 'node:assert/strict'
import {orbitTrack as t} from '../src/orbit-pass/track.js'

test('Orbit Pass builds five readable committed jumps with longer later gaps',()=>{
  assert.equal(t.platforms[0].from,0)
  assert(t.finish>=500&&t.finish<=800)
  assert(t.finish<t.platforms.at(-1).to)
  assert.equal(t.ramps.length,t.platforms.length-1)
  for(const [i,p] of t.platforms.slice(0,-1).entries()){
    const r=t.ramps[i],next=t.platforms[i+1]
    assert(r.from>p.from&&r.to===p.to&&r.rise>0)
    assert(next.from>p.to)
    assert(next.y<p.y+r.rise)
  }
  assert.deepEqual(t.platforms.slice(1).map((p,i)=>p.from-t.platforms[i].to),[12,18,22,23,26])
})

test('orbit checkpoints and sweep envelopes leave a genuinely usable route',()=>{
  assert.equal(t.checkpoints.length,2)
  for(const c of t.checkpoints){
    const deck=t.platforms.find(p=>p.from<c.s&&p.to>c.s)
    assert(c.s-deck.from>=24)
    assert(deck.to-c.s>=40)
    assert(!t.obstacles.some(o=>Math.abs(o.s-c.s)<20))
  }
  for(const o of t.obstacles){
    const deck=t.platforms.find(p=>p.from<o.s&&p.to>o.s)
    assert(deck)
    assert(o.s-deck.from>=24,'always land before the hazard')
    assert(!t.ramps.some(r=>o.s>=r.from&&o.s<=r.to))
    assert(Math.abs(o.x)+(o.amplitude??0)+o.width/2<=t.width/2)
    if(o.axis)assert(o.axis==='x'&&o.period>=3&&o.width<t.width/3)
  }
})
