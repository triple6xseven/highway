import test from 'node:test'
import assert from 'node:assert/strict'
import {GatePulses} from '../src/replay/gate-pulses.js'
import {ReplayTape} from '../src/replay/tape.js'
import {CityChallenges} from '../src/city/challenges.js'
import {City} from '../src/city/drive.js'
import {gates} from '../src/city/atlas.js'

test('City film retains exact changed gate states through wraps, backwards seeks and resets',()=>{
  const game=new City(43),film=new ReplayTape(),seen=[],n=601
  const judge=game.events=new CityChallenges(null,'Test',true,()=>{})
  const copy=new Float32Array(gates.length),off=new Float32Array(gates.length).fill(-100)
  judge.reset(game)
  const input={}
  // More than four complete ring turns. Saturate it, then let every hit
  // expire. Even a partially missing/unversioned set of pulses is legal.
  for(let i=0;i<4*n+3;i++){
    game.time=i/20
    if(i===n-5||i===2*n+12)judge.reset(game)
    game.events=i>=2*n+14&&i<2*n+18?{pulses:[-.5,null,NaN,-0,23/7]}:judge
    game.traffic=i===n+9?[{id:2,s:0,x:0}]:[]
    if(i<2*n+10){judge.now=i/20;judge.markPulse(i%gates.length)}
    seen[i%n]=game.traffic.length?off:Float32Array.from(copy,(_,k)=>game.events.pulses[k]??-100)
    for(let j=0;j<6;j++)film.tick(game,input)
    if(i===n-1||i===n+13||i===2*n+25||i===4*n+2){
      for(let j=n-1;j>=0;j--){
        assert.deepEqual(film.read(j/20,true).events.pulses,seen[(i+1+j)%n])
      }
    }
  }
  assert.ok(film.gatePulses.bytes<=4*gates.length,'only one spare may survive a burst')
  film.clear()
  assert.equal(film.bytes,0)
})

test('steady City film does not reread unchanged judge arrays; modelled half-hour at 120 Hz',()=>{
  const n=601,w=66,history=new GatePulses(n,w),values=new Float32Array(w).fill(-100)
  let reads=0
  const live=new Proxy(Array.from(values),{get:(target,key,recv)=>{
    if(/^\d+$/.test(String(key)))reads++
    return Reflect.get(target,key,recv)
  }})
  const judge={pulses:live,pulseRevision:0}
  const out=new Float32Array(w)
  for(let t=0;t<120*1800;t+=6){
    if(t===120*900){live[11]=33.25;judge.pulseRevision++}
    history.write((t/6)%n,judge)
  }
  assert.equal(reads,3*w,'two comparisons and one POJO-to-Float32 snapshot copy')
  assert.equal(history.bytes,w*4)
  history.read((120*1800/6-1)%n,out)
  assert.equal(out[11],33.25)
})
