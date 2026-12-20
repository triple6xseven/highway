import test from 'node:test'
import assert from 'node:assert/strict'
import {specifiedBytes,streamSummary} from './descent-stream-probe.js'
import {City} from '../src/city/drive.js'
import {climbs,crest} from '../src/city/climbs.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {stepSeconds} from '../src/physics/version.js'

test('scene upload bytes respect the WebGL2 offset/length overload and sliced views',()=>{
 const view=new Uint16Array(new ArrayBuffer(40),4,9)
 assert.deepEqual([specifiedBytes(view),specifiedBytes(view,2),specifiedBytes(view,2,4),specifiedBytes(new Uint8Array(4).buffer),specifiedBytes(null)],[18,14,8,4,0])
})
test('submit groups associate the following draw gap with its preceding workload',()=>{
 const row={s:1500,start:0,ms:2,built:0,resident:5,geometry:82,uploads:2,bytes:19,storage:128}
 const s=streamSummary([row,{...row,s:1600,start:18,ms:7,built:1,resident:6,geometry:85},{...row,s:1720,start:100,uploads:0,bytes:0}])
 assert.equal(s.groups['complete+upload'].peakNextDrawStartGapMs,82)
 assert.equal(s.groups['no-complete+upload'].peakNextDrawStartGapMs,18)
 assert.equal(s.groups['no-complete+no-upload'].peakNextDrawStartGapMs,null)
 assert.equal(s.groups['no-complete+no-upload'].allocationOnlyBytes,128)
 assert.equal(s.crossed120mBoundaries,2)
 assert.equal(s.buildFrames[0].frame,2)
})
test('Violet Fang has an uninterrupted 220 m Gas-only segment plus overshoot',()=>{
 const city=new City(23,29,'sport'),route=climbs[4],start=1500,lane=ridgePoint(route,crest-start,0)
 assert.equal(route.name,'Violet Fang');lane.azimuth+=Math.PI
 assert(city.travel(route.id,0,lane))
 const hits=city.hits,warps=city.warps
 for(let i=0;i<2400&&crest-city.player.climb-start<250;i++)city.step(stepSeconds,{steer:0,throttle:1})
 assert(crest-city.player.climb-start>=250)
 assert.equal(city.hits,hits);assert.equal(city.warps,warps)
})
