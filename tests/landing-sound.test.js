import test from 'node:test'
import assert from 'node:assert/strict'
import {makeLandingSound} from '../src/landing-sound.js'
const p=touchSpeed=>({variant:1,dynamics:{touchSpeed}})
const param=()=>({value:0,cancelScheduledValues(){},setValueAtTime(){},exponentialRampToValueAtTime(){}})
function rig(){
  let nodes=0
  const buffers=[],sources=[],gains=[]
  const ctx={
    createBuffer(ch,length,rate){
      const samples=new Float32Array(length),buffer={getChannelData:()=>samples,rate}
      buffers.push(buffer);return buffer
    },
    createBufferSource(){
      nodes++
      const source={playbackRate:param(),connect(){},disconnect(){nodes--},start(){},stop(){}}
      sources.push(source);return source
    },
    createGain(){
      nodes++
      const gain={gain:param(),connect(){},disconnect(){nodes--}}
      gains.push(gain);return gain
    }
  }
  const voice=()=>makeLandingSound(ctx,{}, {volume:param(),pitch:param()},()=>{})
  return {voice,ctx,buffers,sources,gains,nodes:()=>nodes}
}
test('landing transient is shared by split seats, ends naturally, and owns no idle DSP nodes',()=>{
  const rigged=rig(),{voice,buffers,sources,nodes}=rigged
  const left=voice(),right=voice()
  assert.equal(nodes(),0)
  assert.equal(buffers.length,1)
  assert.equal(buffers[0].getChannelData(0).byteLength,19200)
  assert.equal(left.play(1,p(0)),false)
  assert.equal(left.play(1.05,p(7)),true)
  assert.equal(right.play(1.05,p(4)),true)
  assert.equal(left.play(1.10,p(12)),false,'crests/rebounds must not fire two impacts')
  assert.equal(nodes(),4)
  left.stop();assert.equal(nodes(),2)
  assert.equal(sources[0].onended,null)
  sources[1].onended();assert.equal(nodes(),0)
  assert.equal(right.play(1.48,p(8)),true)
  right.stop();right.stop();assert.equal(nodes(),0)
})
test('actual closing speed controls strength; car mass and loose ground colour the response',()=>{
  const {voice,sources,gains}=rig(),sound=voice()
  for(const [i,car] of [p(2),p(13),{...p(13),variant:3},{...p(13),loose:1},{}].entries())sound.play(i,car)
  assert.ok(gains[0].gain.value<gains[1].gain.value/4)
  assert.ok(gains[2].gain.value>gains[1].gain.value)
  assert.ok(sources[2].playbackRate.value<sources[1].playbackRate.value)
  assert.ok(gains[3].gain.value<gains[1].gain.value)
  assert.ok(sources[3].playbackRate.value<sources[1].playbackRate.value)
  assert.ok(gains[4].gain.value<.15,'legacy contact without a velocity must not default to a huge impact')
})
