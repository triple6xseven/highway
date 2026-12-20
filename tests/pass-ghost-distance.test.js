import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PassGhosts,unpackLines} from '../src/pass-ghosts.js'
import {cityPose} from '../src/leader-recorder.js'

// The range cut is longitudinal and inclusive. Accept/reject from the
// interpolated recorded station, never from the nearest knot, camera or yaw.
test('distant pass ghosts skip pose updates and re-enter at their current recorded frame',()=>{
  for(const city of [false,true]){
    const bytes=Uint8Array.from(readFileSync(new URL('../public/'+(city?'paces.hwg':'solo-paces.hwg'),import.meta.url)))
    const g={city,player:{x:1,z:0}}
    for(const direction of [1,-1])for(let index=0;index<8;index++){
      const pack=new PassGhosts(),lines=unpackLines(bytes.buffer,index,direction,city)
      pack.practice(lines,true,true)
      const run={active:true,index,direction,lap:0}
      for(const ms of [327.25,20989.5,827.75,lines.time.duration,lines.time.duration+799]){
        run.elapsed=ms
        const base=lines.time.sample(ms,{})
        for(const gap of [0,-142,142,-142.001,142.001,0]){
          run.previous=base.a-gap
          const live=pack.pace(g,run)
          const rendered=[live,live?.other].filter(Boolean)
          const expected=[]
          for(const [key,tape] of Object.entries(lines)){
            const full=city?cityPose(tape,ms,{}):tape.sample(ms,{})
            if(ms<=tape.duration+800&&Math.abs(full.a-run.previous)<=142){
              expected.push(key)
              const obj=rendered.find(p=>p.metric===key)
              assert(obj)
              for(const [k,v] of Object.entries(full))assert.equal(obj[k],v,k)
            }
          }
          assert.deepEqual(rendered.map(p=>p.metric),expected)
          // A range rejection does not publish a half-updated pose.
          const out={untouched:1}
          const actual=city?cityPose(lines.time,ms,out,run.previous,142):lines.time.sample(ms,out,run.previous,142)
          if(Math.abs(base.a-run.previous)>142){assert.equal(actual,undefined);assert.deepEqual(out,{untouched:1})}
          else assert.equal(actual,out)
        }
      }
    }
  }
})
